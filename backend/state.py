import datetime
import random
import uuid

def current_time_str():
    return datetime.datetime.now().strftime("%H:%M:%S")

class SecurityMeshState:
    def __init__(self):
        self.reset()

    def reset(self):
        t = current_time_str()
        self.blocked_ips = set(["194.26.29.112", "45.154.255.89"])
        self.isolated_devices = set(["WORKSTATION-99"])

        self.summary = {
            "threats": 28,
            "threatsDelta": 6,
            "incidents": 2,
            "incidentNote": "1 investigating, 1 contained",
            "devices": 128,
            "risk": "Low",
        }

        self.health = {
            "score": 96,
            "healthy": 124,
            "warning": 3,
            "isolated": 1,
        }

        self.events = [
            {
                "id": f"{t}-192.168.1.24",
                "time": t,
                "event": "Suspicious DNS tunneling",
                "source": "192.168.1.24",
                "type": "Anomaly",
                "severity": "HIGH",
                "status": "Investigating",
            },
            {
                "id": "19:41:18-192.168.1.51",
                "time": "19:41:18",
                "event": "Port scan against DMZ",
                "source": "192.168.1.51",
                "type": "Network scan",
                "severity": "MEDIUM",
                "status": "Contained",
            },
            {
                "id": "19:40:02-192.168.1.73",
                "time": "19:40:02",
                "event": "Malicious payload signature",
                "source": "192.168.1.73",
                "type": "Signature",
                "severity": "CRITICAL",
                "status": "Blocked",
            },
            {
                "id": "19:38:47-10.24.18.7",
                "time": "19:38:47",
                "event": "SSH brute-force attempt",
                "source": "10.24.18.7",
                "type": "Brute force",
                "severity": "HIGH",
                "status": "Contained",
            },
            {
                "id": "19:36:12-10.0.0.24",
                "time": "19:36:12",
                "event": "Unusual egress bandwidth",
                "source": "10.0.0.24",
                "type": "Anomaly",
                "severity": "MEDIUM",
                "status": "Monitoring",
            },
            {
                "id": "19:33:55-172.16.4.21",
                "time": "19:33:55",
                "event": "TLS certificate mismatch",
                "source": "172.16.4.21",
                "type": "Intrusion",
                "severity": "LOW",
                "status": "Resolved",
            },
        ]

        self.sources = [
            {"ip": "192.168.1.24", "country": "India", "count": 48},
            {"ip": "10.24.18.7", "country": "United States", "count": 31},
            {"ip": "172.16.4.21", "country": "Brazil", "count": 22},
            {"ip": "192.168.1.51", "country": "India", "count": 14},
        ]

        self.trends = [
            {"name": "Anomaly", "points": [3, 4, 5, 6, 5, 8, 7, 10]},
            {"name": "Malware", "points": [2, 2, 3, 2, 3, 2, 2, 2]},
            {"name": "DNS", "points": [1, 3, 2, 4, 4, 5, 4, 6]},
            {"name": "Port scan", "points": [6, 5, 5, 4, 4, 3, 3, 3]},
            {"name": "Brute force", "points": [2, 2, 4, 3, 5, 4, 3, 4]},
            {"name": "Intrusion", "points": [1, 1, 1, 2, 1, 1, 2, 1]},
        ]

        self.healing_steps = [
            {"title": "Threat detected", "detail": "Suspicious DNS behavior", "time": "19:42:31"},
            {"title": "AI analysis", "detail": "Anomaly confidence 94.8%", "time": "19:42:33"},
            {"title": "Response selected", "detail": "Isolate endpoint", "time": "19:42:34"},
            {"title": "Action executed", "detail": "Device isolated via OpenFlow mesh", "time": "19:42:36"},
            {"title": "Verification", "detail": "Traffic normalized", "time": "19:43:02"},
            {"title": "System recovered", "detail": "Network stable", "time": "19:43:10"},
        ]

        self.healing_stats = {
            "actions": 18,
            "ok": 16,
            "failed": 1,
            "rolledBack": 1,
            "avgSec": 4.6,
        }

        self.intelligence = {
            "status": "Active",
            "confidence": 95.4,
            "score": 0.84,
            "model": "Isolation Forest & GNN",
            "version": "v2.1",
        }

        self.actions_history = [
            {
                "id": "act-101",
                "timestamp": "19:42:36",
                "action_type": "ISOLATE",
                "target": "WORKSTATION-99",
                "status": "SUCCESS",
                "executed_by": "Autonomous Self-Healing Agent",
                "details": "VLAN quarantine applied after anomaly threshold breach.",
            }
        ]

        try:
            from real_monitor import real_monitor
            real_devs = real_monitor.get_real_devices()
        except Exception:
            real_devs = []

        self.devices = real_devs + [
            {"id": "dev-01", "hostname": "WORKSTATION-24", "label": "Workstation 24 (Finance)", "ip": "192.168.1.24", "role": "Finance Workstation", "status": "active", "os": "Windows 11 Pro", "health": 68, "health_score": 68, "last_seen": "Just now"},
            {"id": "dev-02", "hostname": "WORKSTATION-99", "label": "Workstation 99 (Engineering)", "ip": "192.168.1.99", "role": "Engineering Laptop", "status": "isolated", "os": "Ubuntu 24.04", "health": 35, "health_score": 35, "last_seen": "10 min ago"},
            {"id": "dev-03", "hostname": "GW-CORE-01", "label": "Edge Gateway 01", "ip": "10.0.1.1", "role": "Core Edge Gateway", "status": "healthy", "os": "NetBSD MeshOS", "health": 99, "health_score": 99, "last_seen": "Just now"},
            {"id": "dev-04", "hostname": "DB-PRIMARY-PG", "label": "Database PostgreSQL", "ip": "10.0.2.10", "role": "Production Database", "status": "healthy", "os": "RHEL 9", "health": 97, "health_score": 97, "last_seen": "Just now"},
            {"id": "dev-05", "hostname": "API-SVC-MESH", "label": "Kubernetes API Node", "ip": "10.0.2.25", "role": "Kubernetes Cluster Node", "status": "healthy", "os": "Debian 12", "health": 94, "health_score": 94, "last_seen": "Just now"},
        ]

        self.incidents = [
            {
                "id": "INC-8812",
                "title": "DNS Tunneling Exfiltration Attempt",
                "severity": "HIGH",
                "status": "Investigating",
                "stage": "ANALYZING",
                "target_ip": "192.168.1.24",
                "source_ip": "192.168.1.24",
                "created_at": "19:42:31",
                "action_taken": "Bandwidth throttling & packet inspection",
            },
            {
                "id": "INC-8811",
                "title": "External SSH Brute Force Ingress",
                "severity": "HIGH",
                "status": "Contained",
                "stage": "CONTAINING",
                "target_ip": "10.0.1.1",
                "source_ip": "10.24.18.7",
                "created_at": "19:38:47",
                "action_taken": "IP route blackholed at edge router",
            },
        ]

    def get_dashboard_summary(self):
        return {
            "summary": self.summary,
            "health": self.health,
            "events": self.events,
            "sources": self.sources,
            "trends": self.trends,
            "healing": {
                "steps": self.healing_steps,
                "stats": self.healing_stats,
            },
            "intelligence": self.intelligence,
        }

    def isolate_device(self, device_id: str):
        t = current_time_str()
        self.isolated_devices.add(device_id)

        # Update health
        self.health["isolated"] += 1
        if self.health["healthy"] > 0:
            self.health["healthy"] -= 1

        # Recalculate score
        self.health["score"] = max(70, round(100 - (self.health["warning"] * 2 + self.health["isolated"] * 3)))

        # Update device list
        for dev in self.devices:
            if dev["hostname"] == device_id or dev["id"] == device_id or dev["ip"] == device_id:
                dev["status"] = "isolated"
                dev["health"] = 25

        # Update healing pipeline steps
        new_step = {
            "title": f"Isolated {device_id}",
            "detail": "Network port disabled & traffic zeroed by OpenFlow rule",
            "time": t,
        }
        self.healing_steps.insert(0, new_step)
        if len(self.healing_steps) > 8:
            self.healing_steps = self.healing_steps[:8]

        # Update stats
        self.healing_stats["actions"] += 1
        self.healing_stats["ok"] += 1

        # Record action
        act = {
            "id": f"act-{uuid.uuid4().hex[:6]}",
            "timestamp": t,
            "action_type": "ISOLATE",
            "target": device_id,
            "status": "SUCCESS",
            "executed_by": "SOC Analyst / Self-Healing Mesh",
            "details": f"Device {device_id} placed in zero-trust isolation chamber.",
        }
        self.actions_history.insert(0, act)
        return act

    def block_ip(self, ip: str):
        t = current_time_str()
        self.blocked_ips.add(ip)
        for ev in self.events:
            if ev["source"] == ip:
                ev["status"] = "Blocked"

        act = {
            "id": f"act-{uuid.uuid4().hex[:6]}",
            "timestamp": t,
            "action_type": "BLOCK_IP",
            "target": ip,
            "status": "SUCCESS",
            "executed_by": "Mesh Firewall Rule",
            "details": f"Edge firewall dropped all ingress and egress packets for IP {ip}.",
        }
        self.actions_history.insert(0, act)
        self.healing_stats["actions"] += 1
        self.healing_stats["ok"] += 1
        return act


    def record_agent_action(self, ip: str, success: bool, message: str):
        t = current_time_str()

        act = {
            "id": f"act-{uuid.uuid4().hex[:6]}",
            "timestamp": t,
            "action_type": "BLOCK_IP",
            "target": ip,
            "status": "SUCCESS" if success else "FAILED",
            "executed_by": "Windows Endpoint Agent",
            "details": message,
        }

        self.actions_history.insert(0, act)

        self.healing_stats["actions"] += 1

        if success:
            self.blocked_ips.add(ip)
            self.healing_stats["ok"] += 1
        else:
            self.healing_stats["failed"] += 1

        self.healing_steps.insert(0, {
            "title": f"{'Blocked' if success else 'Block failed'} {ip}",
            "detail": message,
            "time": t,
        })
        self.healing_steps = self.healing_steps[:8]

        return act


    def rollback_action(self, action_id: str):
        t = current_time_str()
        for act in self.actions_history:
            if act["id"] == action_id:
                act["status"] = "rolled_back"
                if act["action_type"] == "ISOLATE":
                    target = act["target"]
                    self.isolated_devices.discard(target)
                    self.health["isolated"] = max(0, self.health["isolated"] - 1)
                    self.health["healthy"] += 1
                    for dev in self.devices:
                        if dev["hostname"] == target:
                            dev["status"] = "healthy"
                elif act["action_type"] == "BLOCK_IP":
                    self.blocked_ips.discard(act["target"])
                self.healing_stats["rolledBack"] += 1
                return {"message": f"Action {action_id} rolled back successfully."}
        return {"message": "Action not found or already restored."}

state = SecurityMeshState()
