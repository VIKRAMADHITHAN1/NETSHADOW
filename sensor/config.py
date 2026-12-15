import os
try:
    from dotenv import load_dotenv

    PROJECT_ROOT = os.path.dirname(
        os.path.dirname(os.path.abspath(__file__))
    )
    load_dotenv(os.path.join(PROJECT_ROOT, ".env"))

except ImportError:
    pass
    
NETSHADOW_API_URL = os.getenv("NETSHADOW_API_URL", "http://172.31.160.1:8000").rstrip("/")
SENSOR_AUTH_TOKEN = os.getenv("SENSOR_AUTH_TOKEN", "")
SENSOR_ID = os.getenv("SENSOR_ID", "sensor-node-01")

SURICATA_ENABLED = os.getenv("SURICATA_ENABLED", "true").lower() == "true"
SURICATA_EVE_PATH = os.getenv("SURICATA_EVE_PATH", "/var/log/suricata/eve.json")

ZEEK_ENABLED = os.getenv("ZEEK_ENABLED", "true").lower() == "true"
ZEEK_LOG_DIR = os.getenv("ZEEK_LOG_DIR", "/opt/zeek/logs/current")

POLL_INTERVAL_SECONDS = float(os.getenv("POLL_INTERVAL_SECONDS", "2.0"))
BUFFER_MAX_SIZE = int(os.getenv("BUFFER_MAX_SIZE", "500"))
ENABLE_SYSTEM_METRICS = os.getenv("ENABLE_SYSTEM_METRICS", "true").lower() == "true"
