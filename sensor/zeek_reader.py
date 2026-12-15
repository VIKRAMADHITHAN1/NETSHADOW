import logging
import os
import uuid
from typing import List, Dict, Any

logger = logging.getLogger("netshadow.sensor.zeek")

class ZeekLogReader:
    def __init__(self, log_dir: str, sensor_id: str = "sensor-01"):
        self.log_dir = log_dir
        self.sensor_id = sensor_id
        self.offsets: Dict[str, int] = {}

    def read_new_events(self) -> List[Dict[str, Any]]:
        """Scans Zeek log directory for conn.log, dns.log, and notice.log."""
        if not os.path.exists(self.log_dir):
            return []

        events = []
        # Target important Zeek log files
        targets = ["notice.log", "conn.log", "dns.log"]

        for filename in targets:
            filepath = os.path.join(self.log_dir, filename)
            if not os.path.isfile(filepath):
                continue

            try:
                stat = os.stat(filepath)
                offset = self.offsets.get(filename, 0)
                if stat.st_size < offset:
                    offset = 0  # Rotation

                with open(filepath, "r", encoding="utf-8", errors="replace") as f:
                    f.seek(offset)
                    lines = f.readlines()
                    self.offsets[filename] = f.tell()

                for line in lines:
                    line = line.strip()
                    if not line or line.startswith("#"):
                        continue
                    parts = line.split("\t")
                    normalized = self._parse_zeek_line(filename, parts)
                    if normalized:
                        events.append(normalized)

            except Exception as e:
                logger.warning(f"Error reading Zeek log {filename}: {e}")

        return events

    def _parse_zeek_line(self, log_name: str, parts: List[str]) -> Dict[str, Any]:
        """Maps Zeek TSV fields to normalized telemetry model."""
        try:
            # Notice.log: ts, uid, id.orig_h, id.orig_p, id.resp_h, id.resp_p, note, msg
            if log_name == "notice.log" and len(parts) >= 8:
                return {
                    "event_id": f"zeek-{uuid.uuid4().hex[:8]}",
                    "sensor_id": self.sensor_id,
                    "source": "zeek",
                    "event_type": "notice",
                    "src_ip": parts[2],
                    "src_port": int(parts[3]) if parts[3].isdigit() else 0,
                    "dst_ip": parts[4],
                    "dst_port": int(parts[5]) if parts[5].isdigit() else 0,
                    "protocol": "TCP",
                    "severity": "high",
                    "signature": f"Zeek Notice: {parts[6]} - {parts[7] if len(parts) > 7 else ''}",
                    "anomaly_score": 0.88,
                    "metadata": {"log_type": "notice", "note": parts[6]},
                }
            # Conn.log: ts, uid, id.orig_h, id.orig_p, id.resp_h, id.resp_p, proto, service, duration, orig_bytes, resp_bytes, conn_state
            elif log_name == "conn.log" and len(parts) >= 7:
                proto = parts[6].upper()
                return {
                    "event_id": f"zeek-{uuid.uuid4().hex[:8]}",
                    "sensor_id": self.sensor_id,
                    "source": "zeek",
                    "event_type": "conn",
                    "src_ip": parts[2],
                    "src_port": int(parts[3]) if parts[3].isdigit() else 0,
                    "dst_ip": parts[4],
                    "dst_port": int(parts[5]) if parts[5].isdigit() else 0,
                    "protocol": proto,
                    "severity": "low",
                    "signature": f"Connection: {proto} {parts[2]}:{parts[3]} -> {parts[4]}:{parts[5]}",
                    "anomaly_score": 0.25,
                    "metadata": {"log_type": "conn", "state": parts[11] if len(parts) > 11 else ""},
                }
            # Dns.log: ts, uid, id.orig_h, id.orig_p, id.resp_h, id.resp_p, proto, trans_id, rtt, query, qclass, qtype, rcode
            elif log_name == "dns.log" and len(parts) >= 10:
                query = parts[9]
                return {
                    "event_id": f"zeek-{uuid.uuid4().hex[:8]}",
                    "sensor_id": self.sensor_id,
                    "source": "zeek",
                    "event_type": "dns",
                    "src_ip": parts[2],
                    "src_port": int(parts[3]) if parts[3].isdigit() else 0,
                    "dst_ip": parts[4],
                    "dst_port": int(parts[5]) if parts[5].isdigit() else 0,
                    "protocol": "UDP",
                    "severity": "low",
                    "signature": f"DNS Query: {query}",
                    "anomaly_score": 0.30,
                    "metadata": {"log_type": "dns", "query": query},
                }
        except Exception:
            pass
        return None
