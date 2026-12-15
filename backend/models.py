from pydantic import BaseModel, Field
from typing import List, Optional, Any, Dict

class SummaryModel(BaseModel):
    threats: int
    threatsDelta: int
    incidents: int
    incidentNote: str
    devices: int
    risk: str

class HealthModel(BaseModel):
    score: int
    healthy: int
    warning: int
    isolated: int

class SecurityEventModel(BaseModel):
    id: str
    time: str
    event: str
    source: str
    type: str
    severity: str
    status: str
    anomaly_score: Optional[float] = None
    sensor_id: Optional[str] = "sensor-01"
    telemetry_source: Optional[str] = "live"

class ThreatSourceModel(BaseModel):
    ip: str
    country: str
    count: int

class ThreatTrendModel(BaseModel):
    name: str
    points: List[int]

class HealingStepModel(BaseModel):
    title: str
    detail: str
    time: str

class HealingStatsModel(BaseModel):
    actions: int
    ok: int
    failed: int
    rolledBack: int
    avgSec: float

class HealingModel(BaseModel):
    steps: List[HealingStepModel]
    stats: HealingStatsModel

class IntelligenceModel(BaseModel):
    status: str
    confidence: float
    score: float
    model: str
    version: str

class DashboardResponse(BaseModel):
    summary: SummaryModel
    health: HealthModel
    events: List[SecurityEventModel]
    sources: List[ThreatSourceModel]
    trends: List[ThreatTrendModel]
    healing: HealingModel
    intelligence: IntelligenceModel

# ─── Normalized Telemetry Event (Section 9) ──────────────────────────────────
class NormalizedTelemetryEvent(BaseModel):
    event_id: Optional[str] = None
    sensor_id: str = "sensor-01"
    source: str = "sensor"  # "suricata", "zeek", "sensor", "demo"
    event_type: str = "alert"  # "alert", "flow", "dns", "conn", "http", "system"
    timestamp: Optional[str] = None
    src_ip: str
    src_port: Optional[int] = 0
    dst_ip: Optional[str] = "127.0.0.1"
    dst_port: Optional[int] = 80
    protocol: Optional[str] = "TCP"
    severity: str = "medium"  # "critical", "high", "medium", "low", "info"
    signature: str = "Network Event Detected"
    anomaly_score: Optional[float] = 0.5
    metadata: Optional[Dict[str, Any]] = Field(default_factory=dict)

class TelemetryIngestResponse(BaseModel):
    accepted: bool
    event_id: str
    severity: str
    action: str
    anomaly_score: float
    threat_classified: bool
    message: str

class SensorHeartbeatModel(BaseModel):
    sensor_id: str
    hostname: str
    source_type: str  # "suricata", "zeek", "host_agent"
    suricata_active: bool = False
    zeek_active: bool = False
    events_sent: int = 0
    version: str = "1.0.0"

class SystemStatusResponse(BaseModel):
    backend: str
    database: str
    websocket: str
    sensor: str
    suricata: str
    zeek: str
    mode: str
    connected_clients: int
    uptime_seconds: float

# Request models
class IsolateRequest(BaseModel):
    device_id: str
    authorized_by: Optional[str] = "SOC Analyst"

class BlockIpRequest(BaseModel):
    ip: str
    reason: Optional[str] = "Intrusion detected"
    authorized_by: Optional[str] = "SOC Analyst"

class RollbackRequest(BaseModel):
    action_id: str

class EndpointAgentCommandRequest(BaseModel):
    agent_id: str
    action: str
    target_ip: str


class EndpointAgentResultRequest(BaseModel):
    command_id: str
    success: bool
    message: str

# Device model
class DeviceModel(BaseModel):
    id: str
    hostname: str
    ip: str
    role: str
    status: str
    os: str
    health: int
    last_seen: str

# Incident model
class IncidentModel(BaseModel):
    id: str
    title: str
    severity: str
    status: str
    stage: str
    target_ip: str
    source_ip: str
    created_at: str
    action_taken: str

# Action Log model
class ActionRecord(BaseModel):
    id: str
    timestamp: str
    action_type: str
    target: str
    status: str
    executed_by: str
    details: str

# ─── User Authentication & Administration Models ─────────────────────────────
class RegisterRequest(BaseModel):
    full_name: str
    email: str
    password: str
    department: Optional[str] = None

class LoginRequest(BaseModel):
    email: str
    password: str
    remember_me: Optional[bool] = False

class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = None
    department: Optional[str] = None
    new_password: Optional[str] = None
    current_password: Optional[str] = None

class UpdateUserStatusRequest(BaseModel):
    status: str

class UpdateUserRoleRequest(BaseModel):
    role: str

