import json
import logging
import os
import uuid
from typing import List, Dict, Any, Optional

logger = logging.getLogger("netshadow.sensor.suricata")


class SuricataEveReader:
    def __init__(self, eve_path: str, sensor_id: str = "sensor-01"):
        self.eve_path = eve_path
        self.sensor_id = sensor_id
        self.last_position = 0
        self.last_inode = None

    def read_new_events(self) -> List[Dict[str, Any]]:
        """Read only new Suricata alerts, ignoring historical log entries."""
        if not os.path.exists(self.eve_path):
            return []

        events = []

        try:
            with open(
                self.eve_path, "r", encoding="utf-8", errors="replace"
            ) as f:
                stat = os.fstat(f.fileno())

                # First startup: skip the existing historical log.
                if self.last_inode is None:
                    f.seek(0, os.SEEK_END)
                    self.last_position = f.tell()
                    self.last_inode = stat.st_ino
                    logger.info(
                        "Suricata reader initialized at end of existing log."
                    )
                    return []

                # Handle log rotation or replacement.
                if (
                    stat.st_ino != self.last_inode
                    or stat.st_size < self.last_position
                ):
                    logger.info("Suricata log rotation detected.")
                    self.last_position = 0
                    self.last_inode = stat.st_ino

                f.seek(self.last_position)
                lines = f.readlines()
                self.last_position = f.tell()

            for line in lines:
                line = line.strip()
                if not line:
                    continue

                try:
                    raw = json.loads(line)

                    # Only forward actual Suricata detection alerts.
                    if raw.get("event_type") != "alert":
                        continue

                    normalized = self._normalize_event(raw)
                    if normalized:
                        events.append(normalized)

                except json.JSONDecodeError:
                    continue

        except Exception as e:
            logger.warning(
                f"Error reading Suricata EVE log at {self.eve_path}: {e}"
            )

        return events

    def _normalize_event(
        self, raw: Dict[str, Any]
    ) -> Optional[Dict[str, Any]]:
        """Convert a Suricata alert into NetShadow telemetry."""
        if raw.get("event_type") != "alert":
            return None

        alert = raw.get("alert", {})
        timestamp = raw.get("timestamp")
        src_ip = raw.get("src_ip", "0.0.0.0")
        src_port = raw.get("src_port", 0)
        dst_ip = raw.get("dest_ip", "0.0.0.0")
        dst_port = raw.get("dest_port", 0)
        proto = raw.get("proto", "TCP")

        signature = alert.get(
            "signature", "Suricata Intrusion Alert"
        )

        try:
            s_sev = int(alert.get("severity", 3))
        except (TypeError, ValueError):
            s_sev = 3

        if s_sev == 1:
            severity = "critical"
            anomaly_score = 0.95
        elif s_sev == 2:
            severity = "high"
            anomaly_score = 0.82
        else:
            severity = "medium"
            anomaly_score = 0.60

        return {
            "event_id": f"suri-{uuid.uuid4().hex[:8]}",
            "sensor_id": self.sensor_id,
            "source": "suricata",
            "event_type": "alert",
            "timestamp": timestamp,
            "src_ip": src_ip,
            "src_port": src_port,
            "dst_ip": dst_ip,
            "dst_port": dst_port,
            "protocol": proto,
            "severity": severity,
            "signature": signature,
            "anomaly_score": anomaly_score,
            "metadata": {
                "in_iface": raw.get("in_iface"),
                "flow_id": raw.get("flow_id"),
                "app_proto": raw.get("app_proto"),
            },
        }
