import collections
import logging
from typing import List, Dict, Any, Optional

import httpx

logger = logging.getLogger("netshadow.sensor.client")

class TelemetryClient:
    def __init__(self, api_url: str, auth_token: str, sensor_id: str = "sensor-01", max_buffer: int = 500):
        self.api_url = api_url.rstrip("/")
        self.auth_token = auth_token
        self.sensor_id = sensor_id
        self.buffer = collections.deque(maxlen=max_buffer)
        self.client = httpx.Client(timeout=6.0)

    def _headers(self) -> Dict[str, str]:
        return {
            "Content-Type": "application/json",
            "X-Sensor-Token": self.auth_token,
            "Authorization": f"Bearer {self.auth_token}",
        }

    def send_event(self, event: Dict[str, Any]) -> bool:
        """Sends a single normalized event. On failure, enqueues to buffer."""
        endpoint = f"{self.api_url}/api/telemetry/events"
        try:
            resp = self.client.post(endpoint, json=event, headers=self._headers())
            if resp.status_code in (200, 201):
                # Try flushing any buffered events
                self.flush_buffer()
                return True
            else:
                logger.warning(f"Backend rejected event (status {resp.status_code}). Buffering.")
                self.buffer.append(event)
                return False
        except Exception as e:
            logger.debug(f"Temporary network error sending event: {e}. Event buffered.")
            self.buffer.append(event)
            return False

    def flush_buffer(self):
        """Flushes buffered events when connection is healthy."""
        if not self.buffer:
            return
        endpoint = f"{self.api_url}/api/telemetry/events"
        drained = 0
        while self.buffer and drained < 20:
            item = self.buffer.popleft()
            try:
                r = self.client.post(endpoint, json=item, headers=self._headers())
                if r.status_code in (200, 201):
                    drained += 1
                else:
                    self.buffer.appendleft(item)
                    break
            except Exception:
                self.buffer.appendleft(item)
                break
        if drained > 0:
            logger.info(f"Flushed {drained} buffered events to backend.")

    def send_heartbeat(self, suricata_active: bool, zeek_active: bool, events_sent: int) -> bool:
        """Sends periodic sensor health heartbeat to backend."""
        endpoint = f"{self.api_url}/api/sensor/heartbeat"
        payload = {
            "sensor_id": self.sensor_id,
            "hostname": self.sensor_id,
            "source_type": "suricata+zeek" if (suricata_active or zeek_active) else "host_agent",
            "suricata_active": suricata_active,
            "zeek_active": zeek_active,
            "events_sent": events_sent,
            "version": "2.0.0",
        }
        try:
            resp = self.client.post(endpoint, json=payload, headers=self._headers())
            return resp.status_code == 200
        except Exception:
            return False

    def close(self):
        self.client.close()
