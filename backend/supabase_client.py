import os
import logging
from pathlib import Path
from typing import Optional, Dict, Any, List
from dotenv import load_dotenv

# Load project-root environment variables before initializing Supabase.
PROJECT_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(PROJECT_ROOT / ".env", override=False)
load_dotenv(Path(__file__).resolve().parent / ".env", override=False)

logger = logging.getLogger("netshadow.supabase")

supabase_client = None

ENVIRONMENT = os.getenv("ENVIRONMENT", "development").lower()
SUPABASE_URL = os.getenv("SUPABASE_URL", "").strip()
SUPABASE_SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()

try:
    from supabase import create_client

    if ENVIRONMENT == "production":
        if not SUPABASE_URL or not SUPABASE_SERVICE_ROLE_KEY:
            raise RuntimeError(
                "Production requires SUPABASE_URL and "
                "SUPABASE_SERVICE_ROLE_KEY."
            )

        if "your-project" in SUPABASE_URL:
            raise RuntimeError("Invalid production Supabase URL.")

        # Production must use the backend-only service-role key.
        supabase_client = create_client(
            SUPABASE_URL,
            SUPABASE_SERVICE_ROLE_KEY,
        )
        logger.info("Production Supabase client initialized.")

    else:
        # Local development may use a service-role or anon key.
        key = (
            SUPABASE_SERVICE_ROLE_KEY
            or os.getenv("SUPABASE_KEY", "").strip()
            or os.getenv("SUPABASE_ANON_KEY", "").strip()
        )

        if SUPABASE_URL and key and "your-project" not in SUPABASE_URL:
            supabase_client = create_client(SUPABASE_URL, key)
            logger.info("Development Supabase client initialized.")
        else:
            logger.warning(
                "Supabase credentials not configured. "
                "Development fallback is active."
            )

except Exception as e:
    if ENVIRONMENT == "production":
        raise RuntimeError(
            "Production Supabase initialization failed."
        ) from e

    logger.warning(
        "Supabase initialization failed. "
        "Development fallback is active: %s",
        e,
    )
    supabase_client = None


def is_supabase_enabled() -> bool:
    return supabase_client is not None


def sync_save_event(event: Dict[str, Any]) -> bool:
    if not supabase_client:
        return False
    try:
        data = {
            "id": event.get("id"),
            "time": event.get("time"),
            "event": event.get("event"),
            "source": event.get("source"),
            "type": event.get("type"),
            "severity": event.get("severity"),
            "status": event.get("status"),
            "anomaly_score": event.get("anomaly_score", 0.85),
            "sensor_id": event.get("sensor_id", "sensor-01"),
        }
        supabase_client.table("threat_events").insert(data).execute()
        return True
    except Exception as e:
        logger.error(f"Error syncing threat event to Supabase: {e}")
        return False


def sync_save_network_event(event: Dict[str, Any]) -> bool:
    if not supabase_client:
        return False
    try:
        data = {
            "event_id": event.get("event_id"),
            "sensor_id": event.get("sensor_id", "sensor-01"),
            "source": event.get("source", "sensor"),
            "event_type": event.get("event_type", "alert"),
            "source_ip": event.get("src_ip"),
            "source_port": event.get("src_port", 0),
            "destination_ip": event.get("dst_ip"),
            "destination_port": event.get("dst_port", 0),
            "protocol": event.get("protocol", "TCP"),
            "severity": event.get("severity", "medium"),
            "signature": event.get("signature", "Network Telemetry Event"),
            "metadata": event.get("metadata", {}),
        }
        supabase_client.table("network_events").insert(data).execute()
        return True
    except Exception as e:
        logger.error(f"Error syncing network event to Supabase: {e}")
        return False


def sync_update_sensor(sensor_id: str, status: str = "online", events_count: int = 0) -> bool:
    if not supabase_client:
        return False
    try:
        supabase_client.table("sensors").upsert({
            "id": sensor_id,
            "sensor_name": sensor_id,
            "status": status,
            "events_count": events_count,
        }).execute()
        return True
    except Exception as e:
        logger.error(f"Error updating sensor in Supabase: {e}")
        return False


def sync_save_action(action: Dict[str, Any]) -> bool:
    if not supabase_client:
        return False
    try:
        data = {
            "id": action.get("id"),
            "timestamp": action.get("timestamp"),
            "action_type": action.get("action_type"),
            "target": action.get("target"),
            "status": action.get("status"),
            "executed_by": action.get("executed_by"),
            "details": action.get("details"),
        }
        supabase_client.table("healing_actions").insert(data).execute()
        return True
    except Exception as e:
        logger.error(f"Error syncing action to Supabase: {e}")
        return False


def sync_update_device(hostname_or_id: str, status: str, health: int) -> bool:
    if not supabase_client:
        return False
    try:
        supabase_client.table("devices").update({
            "status": status,
            "health": health
        }).eq("hostname", hostname_or_id).execute()
        return True
    except Exception as e:
        logger.error(f"Error updating device in Supabase: {e}")
        return False
