import os
import logging
from typing import Optional, Dict, Any, List

logger = logging.getLogger("netshadow.supabase")

supabase_client = None

try:
    from supabase import create_client, Client
    url: str = os.getenv("SUPABASE_URL", "")
    key: str = os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_KEY") or os.getenv("SUPABASE_ANON_KEY", "")

    if url and key and "your-project" not in url:
        supabase_client = create_client(url, key)
        logger.info(f"Connected to Supabase at {url}")
    else:
        logger.info("Supabase credentials not configured in environment. Using in-memory state fallback.")
except Exception as e:
    logger.warning(f"Failed to initialize Supabase client: {e}. Fallback to local in-memory state.")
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
