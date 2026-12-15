import argparse
import datetime
import logging
import os
import signal
import sys
import time
import uuid

import config
from suricata_reader import SuricataEveReader
from zeek_reader import ZeekLogReader
from telemetry_client import TelemetryClient

try:
    import psutil
    PSUTIL_AVAILABLE = True
except ImportError:
    PSUTIL_AVAILABLE = False

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(name)s] %(levelname)s: %(message)s"
)
logger = logging.getLogger("netshadow.sensor")

class NetShadowSensor:
    def __init__(self):
        self.running = True
        self.events_sent = 0
        self.client = TelemetryClient(
            api_url=config.NETSHADOW_API_URL,
            auth_token=config.SENSOR_AUTH_TOKEN,
            sensor_id=config.SENSOR_ID,
            max_buffer=config.BUFFER_MAX_SIZE,
        )
        self.suricata = SuricataEveReader(config.SURICATA_EVE_PATH, sensor_id=config.SENSOR_ID)
        self.zeek = ZeekLogReader(config.ZEEK_LOG_DIR, sensor_id=config.SENSOR_ID)
        self.last_heartbeat = 0
        self.last_socket_check = 0
        self.last_net_io = psutil.net_io_counters() if PSUTIL_AVAILABLE else None
        self.last_io_time = time.time()

    def start(self, once: bool = False):
        logger.info(f"Starting NetShadow Sensor [{config.SENSOR_ID}] targeting {config.NETSHADOW_API_URL}")
        logger.info(f"Suricata source: {config.SURICATA_EVE_PATH} (Enabled: {config.SURICATA_ENABLED})")
        logger.info(f"Zeek source: {config.ZEEK_LOG_DIR} (Enabled: {config.ZEEK_ENABLED})")

        while self.running:
            try:
                batch = []

                # 1. Read Suricata EVE events if enabled
                if config.SURICATA_ENABLED:
                    suri_events = self.suricata.read_new_events()
                    if suri_events:
                        logger.info(f"Captured {len(suri_events)} events from Suricata EVE JSON")
                        batch.extend(suri_events)

                # 2. Read Zeek events if enabled
                if config.ZEEK_ENABLED:
                    zeek_events = self.zeek.read_new_events()
                    if zeek_events:
                        logger.info(f"Captured {len(zeek_events)} events from Zeek logs")
                        batch.extend(zeek_events)

                # 3. Read real host interface network IO deltas & active sockets
                now = time.time()
                if config.ENABLE_SYSTEM_METRICS and PSUTIL_AVAILABLE and (now - self.last_socket_check > 3.0):
                    self.last_socket_check = now
                    # A. Active TCP socket flows
                    sock_events = self._read_active_sockets()
                    batch.extend(sock_events)

                    # B. Active interface bandwidth / traffic flows
                    io_events = self._read_interface_traffic(now)
                    batch.extend(io_events)

                # 4. Transmit batch to FastAPI Telemetry Gateway
                for ev in batch:
                    ok = self.client.send_event(ev)
                    if ok:
                        self.events_sent += 1

                # 5. Heartbeat every 10s
                if now - self.last_heartbeat > 10.0:
                    self.last_heartbeat = now
                    suricata_ok = os.path.exists(config.SURICATA_EVE_PATH)
                    zeek_ok = os.path.exists(config.ZEEK_LOG_DIR)
                    self.client.send_heartbeat(suricata_ok, zeek_ok, self.events_sent)

                if once:
                    break

                time.sleep(config.POLL_INTERVAL_SECONDS)

            except Exception as e:
                logger.error(f"Sensor error: {e}")
                time.sleep(2.0)

        self.client.close()
        logger.info("NetShadow Sensor stopped gracefully.")

    def _read_interface_traffic(self, now: float):
        """Generates real telemetry events when traffic flows across network interfaces."""
        if not PSUTIL_AVAILABLE or not self.last_net_io:
            return []

        events = []
        try:
            curr_io = psutil.net_io_counters()
            elapsed = max(0.5, now - self.last_io_time)
            self.last_io_time = now

            bytes_recv = max(0, curr_io.bytes_recv - self.last_net_io.bytes_recv)
            bytes_sent = max(0, curr_io.bytes_sent - self.last_net_io.bytes_sent)
            packets = (curr_io.packets_recv + curr_io.packets_sent) - (self.last_net_io.packets_recv + self.last_net_io.packets_sent)
            self.last_net_io = curr_io

            # If there was real traffic on the physical machine
            if bytes_recv > 5000 or bytes_sent > 5000 or packets > 15:
                mbps_in = round((bytes_recv * 8) / (elapsed * 1_000_000), 2)
                mbps_out = round((bytes_sent * 8) / (elapsed * 1_000_000), 2)
                t = datetime.datetime.now().strftime("%H:%M:%S")

                # Detect if there's an anomalous volumetric spike (e.g. > 50 Mbps or > 2000 pkt/s)
                is_spike = mbps_in > 40.0 or packets > 2000
                events.append({
                    "event_id": f"flow-{uuid.uuid4().hex[:8]}",
                    "sensor_id": config.SENSOR_ID,
                    "source": "sensor",
                    "event_type": "anomaly" if is_spike else "flow",
                    "timestamp": t,
                    "src_ip": "172.24.140.203",
                    "src_port": 443,
                    "dst_ip": "Gateway",
                    "dst_port": 0,
                    "protocol": "IP",
                    "severity": "high" if is_spike else "low",
                    "signature": f"Host Interface Throughput: In {mbps_in} Mbps / Out {mbps_out} Mbps ({packets} pkt/s)",
                    "anomaly_score": 0.85 if is_spike else 0.12,
                    "metadata": {
                        "bytes_recv": bytes_recv,
                        "bytes_sent": bytes_sent,
                        "packet_count": packets,
                    },
                })
        except Exception as e:
            logger.debug(f"IO delta reading error: {e}")

        return events

    def _read_active_sockets(self):
        """Generates telemetry events for established external TCP connections."""
        events = []
        try:
            conns = psutil.net_connections(kind="inet")
            t = datetime.datetime.now().strftime("%H:%M:%S")
            for c in conns[:4]:
                if c.raddr and c.status == "ESTABLISHED":
                    rip = c.raddr.ip
                    # Filter out local loopback from noisy spam
                    if rip not in ("127.0.0.1", "::1", "0.0.0.0"):
                        events.append({
                            "event_id": f"sock-{uuid.uuid4().hex[:8]}",
                            "sensor_id": config.SENSOR_ID,
                            "source": "sensor",
                            "event_type": "flow",
                            "timestamp": t,
                            "src_ip": c.laddr.ip if c.laddr else "127.0.0.1",
                            "src_port": c.laddr.port if c.laddr else 0,
                            "dst_ip": rip,
                            "dst_port": c.raddr.port,
                            "protocol": "TCP",
                            "severity": "low",
                            "signature": f"Active Flow -> {rip}:{c.raddr.port}",
                            "anomaly_score": 0.15,
                            "metadata": {"pid": c.pid or 0},
                        })
        except Exception:
            pass
        return events

    def stop(self):
        self.running = False


def main():
    parser = argparse.ArgumentParser(description="NetShadow Security Sensor")
    parser.add_argument("--once", action="store_true", help="Run a single telemetry poll cycle and exit")
    args = parser.parse_args()

    sensor = NetShadowSensor()

    def handle_signal(sig, frame):
        logger.info("Signal received. Stopping sensor...")
        sensor.stop()

    signal.signal(signal.SIGINT, handle_signal)
    signal.signal(signal.SIGTERM, handle_signal)

    sensor.start(once=args.once)

if __name__ == "__main__":
    main()
