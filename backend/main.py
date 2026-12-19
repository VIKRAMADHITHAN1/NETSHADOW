import asyncio
import collections
import datetime
import logging
import os
import platform
import time
import uuid
from typing import List, Optional
import re
import secrets
import ipaddress

import uvicorn
from fastapi import FastAPI, Header, HTTPException, WebSocket, WebSocketDisconnect, status, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv

from models import (
    DashboardResponse,
    IsolateRequest,
    BlockIpRequest,
    RollbackRequest,
    EndpointAgentCommandRequest,
    EndpointAgentResultRequest,
    NormalizedTelemetryEvent,
    TelemetryIngestResponse,
    SensorHeartbeatModel,
    SystemStatusResponse,
    RegisterRequest,
    LoginRequest,
    ProfileUpdateRequest,
    UpdateUserStatusRequest,
    UpdateUserRoleRequest,
)
import auth_db
from auth_db import verify_password
from auth_service import (
    create_access_token,
    sanitize_user,
    get_current_user,
    get_current_admin,
    decode_token,
)
from state import state
import supabase_client
from real_monitor import real_monitor
from real_healing import real_healing

load_dotenv(
    os.path.join(
        os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
        ".env"
    )
)

# ─── Environment & Logging Configuration ─────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(name)s] %(levelname)s: %(message)s"
)
logger = logging.getLogger("netshadow.api")

ENVIRONMENT = os.getenv("ENVIRONMENT", "development").lower()
DEMO_MODE = os.getenv("DEMO_MODE", "false").lower() == "true"

SENSOR_AUTH_TOKEN = os.getenv("SENSOR_AUTH_TOKEN", "")

ENDPOINT_AGENT_ID = os.getenv("ENDPOINT_AGENT_ID", "")
ENDPOINT_AGENT_TOKEN = os.getenv("ENDPOINT_AGENT_TOKEN", "")

LINUX_ENDPOINT_AGENT_ID = os.getenv("LINUX_ENDPOINT_AGENT_ID", "")
LINUX_ENDPOINT_AGENT_TOKEN = os.getenv("LINUX_ENDPOINT_AGENT_TOKEN", "")

endpoint_agent_commands = {}
endpoint_agent_results = {}

# Autonomous enforcement is disabled by default.
AUTO_HEAL_ENABLED = (
    os.getenv("AUTO_HEAL_ENABLED", "false").lower() == "true"
)

# Never run autonomous enforcement in demo mode.
if DEMO_MODE:
    AUTO_HEAL_ENABLED = False

ALLOWED_ORIGINS_RAW = os.getenv("ALLOWED_ORIGINS", "")
ALLOWED_ORIGINS = [
    origin.strip().rstrip("/")
    for origin in ALLOWED_ORIGINS_RAW.split(",")
    if origin.strip()
]

# Local development defaults.
if ENVIRONMENT != "production" and not ALLOWED_ORIGINS:
    ALLOWED_ORIGINS = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]

# Production must explicitly specify allowed frontend origins.
if ENVIRONMENT == "production":
    if not ALLOWED_ORIGINS or "*" in ALLOWED_ORIGINS:
        raise RuntimeError(
            "Production requires explicit ALLOWED_ORIGINS. "
            "Wildcard CORS is not permitted."
        )

APP_START_TIME = time.time()

# ─── Sensor Health Tracking State (Section 21) ────────────────────────────────
sensor_state = {
    "sensor_id": "sensor-01",
    "status": "offline",
    "last_seen": 0,
    "source": "standby",
    "suricata_active": False,
    "zeek_active": False,
    "events_count": 0,
}

app = FastAPI(
    title="NetShadow Security Mesh Gateway",
    description="FastAPI + Supabase + Real Network Monitor + WebSockets for SIH 2026.",
    version="3.1.0",
)

class EndpointAgentCommandRequest(BaseModel):
    agent_id: str
    action: str
    target_ip: str


class EndpointAgentResultRequest(BaseModel):
    command_id: str
    success: bool
    message: str

def verify_endpoint_agent(
    agent_id: str,
    x_endpoint_agent_token: Optional[str] = Header(None),
):
    agent_credentials = {
        ENDPOINT_AGENT_ID: ENDPOINT_AGENT_TOKEN,
        LINUX_ENDPOINT_AGENT_ID: LINUX_ENDPOINT_AGENT_TOKEN,
    }

    expected_token = agent_credentials.get(agent_id)

    if not expected_token:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Unknown endpoint agent.",
        )

    if not x_endpoint_agent_token or not secrets.compare_digest(
        x_endpoint_agent_token,
        expected_token,
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid endpoint agent credentials.",
        )

    return agent_id

    


@app.post("/api/endpoint-agent/commands")
def create_endpoint_agent_command(
    payload: EndpointAgentCommandRequest,
    current_admin=Depends(get_current_admin),
):
    registered_agents = {
        ENDPOINT_AGENT_ID,
        LINUX_ENDPOINT_AGENT_ID,
    }

    if not payload.agent_id or payload.agent_id not in registered_agents:
        raise HTTPException(
            status_code=404,
            detail="Endpoint agent is not registered.",
        )

    if payload.action not in ("BLOCK_IP", "ROLLBACK_IP"):
        raise HTTPException(
            status_code=400,
            detail="Unsupported endpoint-agent action.",
        )

    try:
        target_ip = ipaddress.ip_address(payload.target_ip)
    except ValueError:
        raise HTTPException(
            status_code=400,
            detail="Invalid IP address.",
        )

    # Lab safety restriction: documentation-only test IPs.
    if target_ip not in ipaddress.ip_network("203.0.113.0/24"):
        raise HTTPException(
            status_code=400,
            detail="Testing is restricted to 203.0.113.0/24.",
        )

    command_id = f"cmd-{uuid.uuid4().hex[:10]}"

    command = {
        "command_id": command_id,
        "agent_id": payload.agent_id,
        "action": payload.action,
        "target_ip": str(target_ip),
        "status": "pending",
        "created_at": datetime.datetime.now().isoformat(),
    }

    endpoint_agent_commands[command_id] = command

    return {
        "success": True,
        "command": command,
    }


@app.get("/api/endpoint-agent/{agent_id}/commands")
def poll_endpoint_agent_commands(
    agent_id: str,
    verified_agent: str = Depends(verify_endpoint_agent),
):
    pending_commands = []

    for command in endpoint_agent_commands.values():
        if (
            command["agent_id"] == verified_agent
            and command["status"] == "pending"
        ):
            command["status"] = "delivered"
            pending_commands.append(command)

    return {
        "success": True,
        "commands": pending_commands,
    }


@app.post("/api/endpoint-agent/{agent_id}/results")
def report_endpoint_agent_result(
    agent_id: str,
    payload: EndpointAgentResultRequest,
    verified_agent: str = Depends(verify_endpoint_agent),
):
    command = endpoint_agent_commands.get(payload.command_id)

    if not command:
        raise HTTPException(status_code=404, detail="Command not found.")

    if command["agent_id"] != verified_agent:
        raise HTTPException(status_code=403, detail="Agent mismatch.")

    if command["status"] != "delivered":
        raise HTTPException(
            status_code=409,
            detail="Command is not awaiting a result.",
        )

    command["status"] = "completed" if payload.success else "failed"

    endpoint_agent_results[payload.command_id] = {
        "command_id": payload.command_id,
        "agent_id": verified_agent,
        "success": payload.success,
        "message": payload.message,
        "reported_at": datetime.datetime.now().isoformat(),
    }

    if command["action"] == "BLOCK_IP":
        action_record = state.record_agent_action(
            command["target_ip"],
            payload.success,
            payload.message,
        )
        action_record["agent_id"] = verified_agent
        action_record["executed_by"] = (
            "Linux Endpoint Agent"
            if verified_agent == LINUX_ENDPOINT_AGENT_ID
            else "Windows Endpoint Agent"
        )

    elif command["action"] == "ROLLBACK_IP" and payload.success:
        rollback_action_id = command.get("rollback_action_id")
        if rollback_action_id:
            state.rollback_action(rollback_action_id)

    return {
        "success": True,
        "message": "Command result recorded.",
    }

@app.get("/api/endpoint-agent/commands/{command_id}")
def get_endpoint_agent_command_status(
    command_id: str,
    current_admin=Depends(get_current_admin),
):
    command = endpoint_agent_commands.get(command_id)

    if not command:
        raise HTTPException(status_code=404, detail="Command not found.")

    return {
        "success": True,
        "command": command,
        "result": endpoint_agent_results.get(command_id),
    }

# ─── Production CORS Configuration ───────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept"],
)

# ─── WebSocket Connection Manager (Section 8) ────────────────────────────────
class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, ws: WebSocket):
        await ws.accept()
        self.active_connections.append(ws)
        logger.info(f"WS client connected — total active: {len(self.active_connections)}")

    def disconnect(self, ws: WebSocket):
        if ws in self.active_connections:
            self.active_connections.remove(ws)
            logger.info(f"WS client disconnected — total active: {len(self.active_connections)}")

    async def broadcast(self, message: dict):
        dead = []
        for ws in self.active_connections:
            try:
                await ws.send_json(message)
            except Exception:
                dead.append(ws)
        for d in dead:
            if d in self.active_connections:
                self.active_connections.remove(d)

manager = ConnectionManager()

# ─── Sensor Status Helper ───────────────────────────────────────────────────
def get_sensor_status_dict() -> dict:
    """Computes live sensor status with automatic offline timeout (35 seconds)."""
    now = time.time()
    last_seen_sec_ago = int(now - sensor_state["last_seen"]) if sensor_state["last_seen"] > 0 else -1
    is_online = (last_seen_sec_ago >= 0) and (last_seen_sec_ago <= 35)

    return {
        "status": "CONNECTED" if is_online else "OFFLINE",
        "sensor_id": sensor_state["sensor_id"],
        "source": sensor_state["source"],
        "last_seen_seconds_ago": last_seen_sec_ago,
        "events_count": sensor_state["events_count"],
        "suricata": "ACTIVE" if sensor_state["suricata_active"] else "STANDBY",
        "zeek": "ACTIVE" if sensor_state["zeek_active"] else "STANDBY",
    }

# ─── Background Real-Time Telemetry & Sensor Heartbeat Loop ───────────────────

@app.on_event("startup")
async def startup_event():
    # Initialize authentication database and provision admin if needed.
    auth_db.init_db()
    logger.info("Authentication database initialized successfully.")

    if not os.getenv("TESTING"):
        asyncio.create_task(realtime_telemetry_loop())

    logger.info(
        f"NetShadow Backend started in {ENVIRONMENT.upper()} mode "
        f"on {platform.system()}"
    )


async def realtime_telemetry_loop():
    """Streams live telemetry packets & sensor status over WebSocket every 2.5s."""
    real_monitor.get_system_telemetry()
    await asyncio.sleep(2.0)

    while True:
        try:
            telemetry = real_monitor.get_system_telemetry()
            s_status = get_sensor_status_dict()

            if manager.active_connections:
                await manager.broadcast({
                    "type": "TELEMETRY_HEARTBEAT",
                    "timestamp": telemetry["timestamp"],
                    "summary": state.summary,
                    "health": state.health,
                    "sensor_status": s_status,
                    "realtime_network": {
                        "hostname": telemetry["hostname"],
                        "bandwidth_in_mbps": telemetry["bandwidth_in_mbps"],
                        "bandwidth_out_mbps": telemetry["bandwidth_out_mbps"],
                        "packet_rate": telemetry["packet_rate"],
                        "active_connections": telemetry["active_connections_count"],
                    },
                })
        except Exception as e:
            logger.error(f"Telemetry loop error: {e}")

        await asyncio.sleep(2.5)

# ─── Section 7: Health & System Status Endpoints ──────────────────────────────
@app.get("/health")
def health():
    """Production health check for Render, Docker, and Kubernetes."""
    return {
        "status": "healthy",
        "service": "netshadow-api",
        "version": "3.1.0",
        "timestamp": datetime.datetime.now().isoformat(),
    }

@app.get("/api/system/status", response_model=SystemStatusResponse)
def get_system_status():
    """Returns comprehensive system diagnostic status without leaking secrets."""
    s_status = get_sensor_status_dict()
    db_status = "connected" if supabase_client.is_supabase_enabled() else "in_memory_state"

    return {
        "backend": "online",
        "database": db_status,
        "websocket": "enabled",
        "sensor": s_status["status"].lower(),
        "suricata": s_status["suricata"].lower(),
        "zeek": s_status["zeek"].lower(),
        "mode": "demo" if DEMO_MODE else ENVIRONMENT,
        "connected_clients": len(manager.active_connections),
        "uptime_seconds": round(time.time() - APP_START_TIME, 1),
    }

@app.get("/")
def root():
    return {
        "status": "online",
        "service": "NetShadow Autonomous Security Mesh",
        "version": "3.1.0",
        "hackathon": "Smart India Hackathon 2026",
        "health_check": "/health",
        "system_status": "/api/system/status",
        "docs_url": "/docs",
        "websocket_url": "/ws/telemetry",
    }

# ─── Section 8: WebSocket Telemetry Endpoint ──────────────────────────────────
@app.websocket("/ws/telemetry")
async def websocket_telemetry_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        # Initial greeting with baseline state and sensor diagnostics
        await websocket.send_json({
            "type": "INITIAL_STATE",
            "data": state.get_dashboard_summary(),
            "sensor_status": get_sensor_status_dict(),
            "realtime_network": real_monitor.get_system_telemetry(),
        })
        while True:
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception as e:
        logger.warning(f"WebSocket error: {e}")
        manager.disconnect(websocket)

# ─── Sensor Heartbeat Receiver ────────────────────────────────────────────────
@app.post("/api/sensor/heartbeat")
def receive_sensor_heartbeat(
    payload: SensorHeartbeatModel,
    x_sensor_token: Optional[str] = Header(None),
    authorization: Optional[str] = Header(None),
):
    auth_str = authorization if isinstance(authorization, str) else ""
    token_str = x_sensor_token if isinstance(x_sensor_token, str) else ""
    token = token_str or (auth_str.replace("Bearer ", "") if auth_str else "")
    if token != SENSOR_AUTH_TOKEN:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid sensor authentication token.")

    sensor_state["sensor_id"] = payload.sensor_id
    sensor_state["last_seen"] = time.time()
    sensor_state["source"] = payload.source_type
    sensor_state["suricata_active"] = payload.suricata_active
    sensor_state["zeek_active"] = payload.zeek_active
    sensor_state["events_count"] = payload.events_sent
    sensor_state["status"] = "online"

    supabase_client.sync_update_sensor(payload.sensor_id, status="online", events_count=payload.events_sent)
    return {"status": "acknowledged", "sensor_id": payload.sensor_id}

# ─── Section 13: Telemetry Ingestion Endpoint ─────────────────────────────────
@app.post("/api/telemetry/events", response_model=TelemetryIngestResponse)
async def ingest_telemetry_event(
    event: NormalizedTelemetryEvent,
    x_sensor_token: Optional[str] = Header(None),
    authorization: Optional[str] = Header(None),
):
    # 1. Authenticate Sensor (allow demo if labeled "source: demo")
    auth_str = authorization if isinstance(authorization, str) else ""
    token_str = x_sensor_token if isinstance(x_sensor_token, str) else ""
    token = token_str or (auth_str.replace("Bearer ", "") if auth_str else "")
    if event.source != "demo" and token != SENSOR_AUTH_TOKEN:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unauthorized sensor telemetry.")

    t_now = datetime.datetime.now().strftime("%H:%M:%S")
    event_id = event.event_id or f"evt-{uuid.uuid4().hex[:8]}"

    # Update sensor heartbeat
    sensor_state["last_seen"] = time.time()
    sensor_state["events_count"] += 1
    sensor_state["status"] = "online"
    if event.source in ("suricata", "zeek"):
        sensor_state["source"] = event.source

    # 2. Anomaly Detection & Threat Classification
    score = event.anomaly_score if event.anomaly_score is not None else 0.5
    severity = event.severity.upper()
    is_threat = severity in ("CRITICAL", "HIGH") or score >= 0.75

    # Standardized security event format for Dashboard Activity Table
    dashboard_event = {
        "id": event_id,
        "time": t_now,
        "event": event.signature,
        "source": event.src_ip,
        "type": event.event_type.capitalize(),
        "severity": severity,
        "status": "Investigating" if is_threat else "Observed",
        "anomaly_score": score,
        "sensor_id": event.sensor_id,
        "telemetry_source": event.source,
    }

    # Prepend to state
    state.events.insert(0, dashboard_event)
    state.events = state.events[:40]

    if is_threat:
        state.summary["threats"] += 1
        state.health["warning"] = min(20, state.health["warning"] + 1)
        state.health["score"] = max(40, state.health["score"] - (5 if severity == "CRITICAL" else 2))

    # 3. Supabase Persistence
    supabase_client.sync_save_network_event(event.dict())
    if is_threat:
        supabase_client.sync_save_event(dashboard_event)

    # 4. Policy-Controlled Autonomous Self-Healing (Section 22)
    healing_triggered = False
    action_type = "MONITOR"

    if AUTO_HEAL_ENABLED and severity == "CRITICAL":
        action_type = "AUTONOMOUS_ISOLATE"
        healing_triggered = True

        # Broadcast healing started
        await manager.broadcast({
            "type": "HEALING_STARTED",
            "threat_id": event_id,
            "target": event.src_ip,
            "action": "Quarantine & Firewall Drop Rule",
            "timestamp": t_now,
        })

        # Apply OS firewall & SDN drop
        enforcement_result = real_healing.block_ip(event.src_ip)
        action_record = state.block_ip(event.src_ip)
        action_record["real_enforcement"] = enforcement_result

        # Update Supabase
        supabase_client.sync_save_action(action_record)

        # Broadcast healing completed
        await manager.broadcast({
            "type": "HEALING_COMPLETED",
            "action": action_record,
            "health": state.health,
            "healing_steps": state.healing_steps,
        })

    # 5. Broadcast Normalized WebSocket Event to React Frontend
    await manager.broadcast({
        "type": "THREAT_DETECTED" if is_threat else "NETWORK_EVENT",
        "event": dashboard_event,
        "health": state.health,
        "summary": state.summary,
        "sensor_status": get_sensor_status_dict(),
    })

    return {
        "accepted": True,
        "event_id": event_id,
        "severity": severity,
        "action": action_type if healing_triggered else "LOG_AND_MONITOR",
        "anomaly_score": score,
        "threat_classified": is_threat,
        "message": f"Event {event_id} processed successfully by NetShadow AI mesh.",
    }

# ─── Dashboard & API Endpoints ───────────────────────────────────────────────
@app.get("/api/dashboard/summary", response_model=DashboardResponse)
def get_dashboard_summary():
    return state.get_dashboard_summary()

@app.get("/api/network/realtime")
def get_realtime_network():
    return real_monitor.get_system_telemetry()

@app.get("/api/sensor/status")
def get_sensor_status_endpoint():
    return get_sensor_status_dict()

@app.get("/api/threats")
def get_threats():
    threats = [
        ev for ev in state.events
        if (
            ev.get("telemetry_source") != "sensor"
            or ev.get("type", "").lower() != "flow"
            or ev.get("severity", "").upper() in ("HIGH", "CRITICAL")
            or float(ev.get("anomaly_score") or 0) >= 0.75
        )
    ]
    return {"count": len(threats), "threats": threats}
@app.get("/api/threats/{threat_id}")
def get_threat(threat_id: str):
    for ev in state.events:
        if ev["id"] == threat_id:
            return ev
    raise HTTPException(status_code=404, detail="Threat not found")

@app.get("/api/devices")
def get_devices():
    return {"total": len(state.devices), "devices": state.devices}

@app.get("/api/incidents")
def get_incidents():
    return {"count": len(state.incidents), "incidents": state.incidents}
@app.get("/api/threats")
def get_threats():
    threats = [
        ev for ev in state.events
        if (
            ev.get("telemetry_source") != "sensor"
            or ev.get("type", "").lower() != "flow"
            or ev.get("severity", "").upper() in ("HIGH", "CRITICAL")
            or float(ev.get("anomaly_score") or 0) >= 0.75
        )
    ]
    return {"count": len(threats), "threats": threats}
@app.get("/api/network/topology")
def get_network_topology():
    return {
        "nodes": [
            {"id": "gw-1", "label": "Edge Gateway Alpha", "type": "gateway", "ip": "10.0.1.1", "status": "active"},
            {"id": "fw-1", "label": "WAF Mesh Firewall", "type": "firewall", "ip": "10.0.1.4", "status": "active"},
            {"id": "ws-24", "label": "Workstation 24", "type": "endpoint", "ip": "192.168.1.24", "status": "threat_investigating"},
            {"id": "ws-99", "label": "Workstation 99", "type": "endpoint", "ip": "192.168.1.99", "status": "isolated"},
            {"id": "db-1", "label": "PostgreSQL Core", "type": "database", "ip": "10.0.2.10", "status": "healthy"},
            {"id": "k8s-1", "label": "App Cluster API", "type": "compute", "ip": "10.0.2.25", "status": "healthy"},
        ],
        "links": [
            {"source": "gw-1", "target": "fw-1", "latency": "0.4ms"},
            {"source": "fw-1", "target": "k8s-1", "latency": "1.2ms"},
            {"source": "k8s-1", "target": "db-1", "latency": "0.8ms"},
            {"source": "fw-1", "target": "ws-24", "latency": "4.2ms"},
            {"source": "fw-1", "target": "ws-99", "latency": "offline"},
        ],
    }

@app.get("/api/self-healing/status")
def get_healing_status():
    return {"status": "Active", "steps": state.healing_steps, "stats": state.healing_stats}

@app.get("/api/self-healing/actions")
def get_healing_actions():
    return {"total": len(state.actions_history), "actions": state.actions_history}

@app.post("/api/self-healing/isolate")
async def isolate_device(payload: IsolateRequest):
    result = state.isolate_device(payload.device_id)
    heal_res = real_healing.isolate_endpoint(payload.device_id)
    result["real_enforcement"] = heal_res
    supabase_client.sync_save_action(result)
    supabase_client.sync_update_device(payload.device_id, "isolated", 25)
    await manager.broadcast({
        "type": "HEALING_COMPLETED",
        "action": result,
        "health": state.health,
        "healing_steps": state.healing_steps,
    })
    return {"success": True, "action": result, "message": f"{payload.device_id} isolated from mesh."}

@app.post("/api/self-healing/block-ip")
async def block_ip_endpoint(payload: BlockIpRequest):
    result = state.block_ip(payload.ip)
    heal_res = real_healing.block_ip(payload.ip)
    result["real_enforcement"] = heal_res
    supabase_client.sync_save_action(result)
    await manager.broadcast({"type": "HEALING_COMPLETED", "action": result, "events": state.events})
    return {"success": True, "action": result, "real_enforcement": heal_res}


@app.post("/api/self-healing/rollback")
async def rollback_action(
    payload: RollbackRequest,
    current_admin=Depends(get_current_admin),
):
    act = next(
        (
            item for item in state.actions_history
            if item["id"] == payload.action_id
        ),
        None,
    )

    if act is None:
        raise HTTPException(
            status_code=404,
            detail="Action not found or already restored.",
        )

    if act["action_type"] != "BLOCK_IP":
        raise HTTPException(
            status_code=400,
            detail="Only IP block actions can be rolled back here.",
        )

    if act.get("status", "").lower() == "rolled_back":
        raise HTTPException(
            status_code=409,
            detail="Action has already been rolled back.",
        )

    command_id = f"cmd-{uuid.uuid4().hex[:10]}"

    command = {
        "command_id": command_id,
        "agent_id": act.get("agent_id", ENDPOINT_AGENT_ID),
        "action": "ROLLBACK_IP",
        "target_ip": act["target"],
        "status": "pending",
        "created_at": datetime.datetime.now().isoformat(),
        "rollback_action_id": payload.action_id,
    }

    endpoint_agent_commands[command_id] = command

    return {
        "success": True,
        "message": "Rollback command queued for endpoint agent.",
        "command": command,
    }



# ─── Section 38: SIH 2026 Live Demonstration Controls ─────────────────────────
class AttackSimRequest(BaseModel):
    attack_type: str = "DNS Tunneling Exfiltration"
    target: str = "WORKSTATION-24"
    source_ip: str = "185.220.101.5"
    severity: str = "CRITICAL"

@app.post("/api/simulate/attack")
async def simulate_attack(payload: AttackSimRequest):
    t = datetime.datetime.now().strftime("%H:%M:%S")
    new_event = {
        "id": f"{t}-{payload.source_ip}",
        "time": t,
        "event": f"Active {payload.attack_type} targeting {payload.target}",
        "source": payload.source_ip,
        "type": "Anomaly",
        "severity": payload.severity,
        "status": "Investigating",
        "anomaly_score": 0.96,
        "sensor_id": "sensor-01",
        "telemetry_source": "demo",
    }
    state.events.insert(0, new_event)
    state.summary["threats"] += 1
    state.health["warning"] = min(15, state.health["warning"] + 1)
    state.health["score"] = max(50, state.health["score"] - 8)
    supabase_client.sync_save_event(new_event)
    await manager.broadcast({
        "type": "THREAT_DETECTED",
        "event": new_event,
        "health": state.health,
        "summary": state.summary,
    })
    return {"success": True, "message": f"Attack '{payload.attack_type}' injected & broadcast.", "event": new_event}

@app.post("/api/simulate/auto-heal")
async def simulate_auto_heal():
    target = "WORKSTATION-24"
    action = state.isolate_device(target)
    real_healing.flush_dns()
    state.health["warning"] = max(0, state.health["warning"] - 1)
    state.health["score"] = 95
    state.intelligence["status"] = "Mitigation Complete"
    supabase_client.sync_save_action(action)
    supabase_client.sync_update_device(target, "isolated", 30)
    await manager.broadcast({
        "type": "HEALING_COMPLETED",
        "action": action,
        "health": state.health,
        "healing_steps": state.healing_steps,
        "intelligence": state.intelligence,
    })
    return {"success": True, "message": f"Autonomous response complete. {target} isolated.", "action": action, "health": state.health}

# ─── Authentication & User Profile Endpoints ────────────────────────────────
EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

@app.post("/api/auth/register", status_code=status.HTTP_201_CREATED)
def register_user(payload: RegisterRequest):
    """Registers a new user account with role='user'. Prevents duplicate emails."""
    clean_name = payload.full_name.strip()
    clean_email = payload.email.strip().lower()

    if len(clean_name) < 2:
        raise HTTPException(status_code=400, detail="Full name must be at least 2 characters.")

    if not EMAIL_REGEX.match(clean_email):
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")

    if len(payload.password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters long.")

    if not re.search(r"\d", payload.password) or not re.search(r"[A-Za-z]", payload.password):
        raise HTTPException(status_code=400, detail="Password must contain both letters and at least one number.")

    existing = auth_db.get_user_by_email(clean_email)
    if existing:
        raise HTTPException(status_code=400, detail="An account with this email address already exists.")

    try:
        user = auth_db.create_user(
            full_name=clean_name,
            email=clean_email,
            password=payload.password,
            department=payload.department,
        )
        token = create_access_token(user, remember_me=False)
        return {
            "success": True,
            "message": "User registered successfully.",
            "access_token": token,
            "token_type": "bearer",
            "user": sanitize_user(user),
        }
    except Exception as e:
        logger.error(f"Error during registration: {e}")
        raise HTTPException(status_code=500, detail="Failed to create user account.")

@app.post("/api/auth/login")
def login_user(payload: LoginRequest):
    """Authenticates user credentials against the persistent security database."""
    clean_email = payload.email.strip().lower()
    user = auth_db.get_user_by_email(clean_email)

    if not user or not verify_password(payload.password, user["salt"], user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email address or password.")

    if user["status"] == "suspended":
        raise HTTPException(
            status_code=403,
            detail="Your account has been suspended by an administrator. Please contact SOC management.",
        )

    auth_db.update_last_login(user["id"])
    auth_db.log_activity(
        user["id"],
        user["email"],
        "USER_LOGIN",
        "Successful sign-in to NetShadow security portal",
    )

    fresh_user = auth_db.get_user_by_id(user["id"])
    token = create_access_token(fresh_user, remember_me=bool(payload.remember_me))

    return {
        "success": True,
        "message": "Authentication successful.",
        "access_token": token,
        "token_type": "bearer",
        "user": sanitize_user(fresh_user),
    }

@app.get("/api/auth/me")
def get_current_user_profile(user: dict = Depends(get_current_user)):
    """Returns the verified profile and activity for the authenticated user."""
    activity = auth_db.get_user_activity(user["id"], limit=20)
    return {
        "user": sanitize_user(user),
        "recent_activity": activity,
        "session": {
            "authenticated": True,
            "role": user["role"],
            "clearance": user.get("clearance_level", "L1 Analyst"),
        },
    }

@app.put("/api/auth/profile")
def update_profile(payload: ProfileUpdateRequest, user: dict = Depends(get_current_user)):
    """Allows an authenticated user to update their name, department, or password."""
    new_pwd = None
    if payload.new_password:
        if not payload.current_password:
            raise HTTPException(status_code=400, detail="Current password is required to set a new password.")
        if not verify_password(payload.current_password, user["salt"], user["password_hash"]):
            raise HTTPException(status_code=400, detail="Current password is incorrect.")
        if len(payload.new_password) < 8:
            raise HTTPException(status_code=400, detail="New password must be at least 8 characters long.")
        if not re.search(r"\d", payload.new_password) or not re.search(r"[A-Za-z]", payload.new_password):
            raise HTTPException(status_code=400, detail="New password must contain both letters and numbers.")
        new_pwd = payload.new_password

    updated_user = auth_db.update_user_profile(
        user_id=user["id"],
        full_name=payload.full_name,
        department=payload.department,
        new_password=new_pwd,
    )
    return {
        "success": True,
        "message": "Profile updated successfully.",
        "user": sanitize_user(updated_user),
    }

@app.post("/api/auth/logout")
def logout_user(
    user: dict = Depends(get_current_user),
    authorization: Optional[str] = Header(None),
):
    """Revoke the current JWT and log the logout action."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=401,
            detail="Authentication required.",
        )

    token = authorization.split(" ", 1)[1].strip()
    payload = decode_token(token)

    token_id = payload.get("jti")
    expires_at = payload.get("exp")

    if not token_id or not expires_at:
        raise HTTPException(
            status_code=401,
            detail="Invalid session token.",
        )

    auth_db.revoke_token(
        token_id=token_id,
        user_id=user["id"],
        expires_at=int(expires_at),
    )

    auth_db.log_activity(
        user["id"],
        user["email"],
        "USER_LOGOUT",
        "User signed out and session was revoked",
    )

    return {
        "success": True,
        "message": "Signed out successfully. Session revoked.",
    }

# ─── Role-Based Admin Only Endpoints (Strictly Protected) ───────────────────
@app.get("/api/admin/stats")
def get_admin_stats(admin: dict = Depends(get_current_admin)):
    """Returns comprehensive user and application statistics. Admin only."""
    stats = auth_db.get_user_stats()
    stats["live_threats_count"] = len(state.events)
    stats["active_devices_count"] = len(state.devices)
    stats["isolated_devices_count"] = len(state.isolated_devices)
    return stats

@app.get("/api/admin/users")
def get_admin_users(
    search: Optional[str] = None,
    role: Optional[str] = None,
    status: Optional[str] = None,
    admin: dict = Depends(get_current_admin),
):
    """Returns a filtered list of all registered users with metadata. Admin only."""
    users = auth_db.list_users(search=search, role=role, status=status)
    return {"total": len(users), "users": users}

@app.patch("/api/admin/users/{user_id}/status")
def set_user_status(
    user_id: str,
    payload: UpdateUserStatusRequest,
    admin: dict = Depends(get_current_admin),
):
    """Activates or suspends a user account. Admin cannot suspend themselves."""
    try:
        updated = auth_db.update_user_status(user_id, payload.status, admin["id"])
        return {
            "success": True,
            "message": f"User status updated to {payload.status}.",
            "user": sanitize_user(updated),
        }
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))

@app.patch("/api/admin/users/{user_id}/role")
def set_user_role(
    user_id: str,
    payload: UpdateUserRoleRequest,
    admin: dict = Depends(get_current_admin),
):
    """Changes user role between 'admin' and 'user'. Admin only."""
    try:
        updated = auth_db.update_user_role(user_id, payload.role, admin["id"])
        return {
            "success": True,
            "message": f"User role updated to {payload.role}.",
            "user": sanitize_user(updated),
        }
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))

@app.get("/api/admin/activity")
def get_admin_activity(limit: int = 50, admin: dict = Depends(get_current_admin)):
    """Returns the platform-wide audit log of user actions. Admin only."""
    activities = auth_db.get_recent_activity(limit=min(limit, 100))
    return {"total": len(activities), "activities": activities}

if __name__ == "__main__":
    # Support dynamic PORT from cloud platforms (Render, Railway, Fly.io)
    port = int(os.getenv("PORT", 8000))
    host = os.getenv("HOST", "0.0.0.0")
    logger.info(f"Binding Uvicorn on {host}:{port}")
    uvicorn.run("main:app", host=host, port=port, reload=False)
