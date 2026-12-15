import os
import sys
print(">>> INITIALIZING PRODUCTION TEST SUITE...", flush=True)
os.environ["TESTING"] = "true"
import uuid
import datetime
import asyncio
from fastapi import HTTPException

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

print(">>> importing main...", flush=True)
import main
print(">>> importing models...", flush=True)
import models
print(">>> importing auth_db...", flush=True)
import auth_db
print(">>> importing auth_service...", flush=True)
import auth_service
print(">>> importing state...", flush=True)
from state import state
print(">>> all imports done!", flush=True)

def test_health_endpoint():
    """Verify /health returns HTTP 200 and healthy status."""
    data = main.health()
    assert data["status"] == "healthy"
    assert data["service"] == "netshadow-api"
    assert "version" in data

def test_system_status():
    """Verify /api/system/status returns diagnostic payload."""
    data = main.get_system_status()
    assert data["backend"] == "online"
    assert data["websocket"] == "enabled"
    assert data["mode"] in ("production", "demo", "development")

async def test_telemetry_unauthorized():
    """Verify sensor ingestion rejects requests without valid SENSOR_AUTH_TOKEN."""
    event = models.NormalizedTelemetryEvent(
        sensor_id="sensor-test",
        source="suricata",
        event_type="alert",
        src_ip="10.0.0.99",
        signature="Test Intrusion Event",
        severity="high",
    )
    try:
        await main.ingest_telemetry_event(event, x_sensor_token="invalid_token")
        assert False, "Expected 401 HTTPException"
    except HTTPException as e:
        assert e.status_code == 401

async def test_telemetry_authorized_ingest_and_anomaly():
    """Verify authorized sensor event triggers anomaly detection & persistence."""
    event = models.NormalizedTelemetryEvent(
        sensor_id="sensor-test",
        source="suricata",
        event_type="alert",
        src_ip="192.168.1.99",
        src_port=54321,
        dst_ip="10.0.1.1",
        dst_port=80,
        protocol="TCP",
        severity="critical",
        signature="ET EXPLOIT Suspicious Remote Code Execution Attempt",
        anomaly_score=0.95,
    )
    res = await main.ingest_telemetry_event(event, x_sensor_token=main.SENSOR_AUTH_TOKEN)
    assert res["accepted"] is True
    assert res["threat_classified"] is True
    assert res["severity"] == "CRITICAL"
    assert res["action"] == "AUTONOMOUS_ISOLATE"

def test_dashboard_summary():
    """Verify /api/dashboard/summary contains all required telemetry cards and trends."""
    data = main.get_dashboard_summary()
    assert data["summary"]["threats"] >= 0
    assert data["health"]["score"] > 0
    assert len(data["events"]) > 0
    assert len(data["healing"]["steps"]) > 0

async def test_self_healing_isolate_and_rollback():
    """Verify self-healing endpoint quarantines device and rollback restores it."""
    # 1. Isolate device
    payload = models.IsolateRequest(device_id="WORKSTATION-24")
    res = await main.isolate_device(payload)
    assert res["success"] is True
    action_id = res["action"]["id"]

    # 2. Verify device state updated
    devices = main.get_devices()["devices"]
    ws24 = next((d for d in devices if d["hostname"] == "WORKSTATION-24"), None)
    assert ws24 is not None
    assert ws24["status"] == "isolated"

    # 3. Rollback action
    roll_payload = models.RollbackRequest(action_id=action_id)
    roll_res = await main.rollback_action(roll_payload)
    assert roll_res["success"] is True

def test_sensor_heartbeat():
    """Verify sensor heartbeat tracking."""
    payload = models.SensorHeartbeatModel(
        sensor_id="sensor-01",
        hostname="perimeter-guard",
        source_type="suricata+zeek",
        suricata_active=True,
        zeek_active=False,
        events_sent=42,
    )
    res = main.receive_sensor_heartbeat(payload, x_sensor_token=main.SENSOR_AUTH_TOKEN)
    assert res["status"] == "acknowledged"

async def test_auth_registration_and_login():
    """Verify registration, duplicate email prevention, login, and profile access."""
    test_email = f"analyst_{uuid.uuid4().hex[:6]}@netshadow.io"
    reg_payload = models.RegisterRequest(
        full_name="Alex Mercer",
        email=test_email,
        password="SecurePass2026!",
        department="Incident Response Unit",
    )

    # 1. Register new user
    reg_res = main.register_user(reg_payload)
    assert reg_res["success"] is True
    assert "access_token" in reg_res
    assert reg_res["user"]["role"] == "user"
    assert reg_res["user"]["email"] == test_email

    # 2. Reject duplicate email
    try:
        main.register_user(reg_payload)
        assert False, "Expected 400 for duplicate email"
    except HTTPException as e:
        assert e.status_code == 400
        assert "already exists" in e.detail

    # 3. Reject invalid credentials
    try:
        main.login_user(models.LoginRequest(email=test_email, password="WrongPassword!"))
        assert False, "Expected 401 for bad password"
    except HTTPException as e:
        assert e.status_code == 401

    # 4. Valid login
    login_res = main.login_user(models.LoginRequest(email=test_email, password="SecurePass2026!"))
    assert login_res["success"] is True
    assert login_res["user"]["role"] == "user"

    # 5. Token verification & profile fetch
    user_data = auth_db.get_user_by_email(test_email)
    profile = main.get_current_user_profile(user=user_data)
    assert profile["user"]["email"] == test_email

    # 6. Normal user must be forbidden from admin endpoints
    try:
        await auth_service.get_current_admin(current_user=user_data)
        assert False, "Expected 403 for non-admin user"
    except HTTPException as e:
        assert e.status_code == 403

def test_admin_authentication_and_user_management():
    """Verify admin login, admin stats, user listing, and user status toggling."""
    # 1. Admin login with provisioned credentials
        test_admin_email = os.getenv("INITIAL_ADMIN_EMAIL", "admin@netshadow.io")
    test_admin_password = os.getenv("INITIAL_ADMIN_PASSWORD", "")

    assert test_admin_password, "Set INITIAL_ADMIN_PASSWORD before running admin authentication tests."

    admin_login = main.login_user(models.LoginRequest(
        email=test_admin_email,
        password=test_admin_password,
    ))

    assert admin_login["success"] is True
    assert admin_login["user"]["role"] == "admin"
    admin_user = auth_db.get_user_by_email(test_admin_email)

    # 2. Access admin stats
    stats = main.get_admin_stats(admin=admin_user)
    assert stats["total_users"] >= 1
    assert stats["admin_count"] >= 1
    assert stats["database_status"] == "healthy"

    # 3. List users
    users_resp = main.get_admin_users(admin=admin_user)
    assert users_resp["total"] >= 1
    assert any(u["role"] == "admin" for u in users_resp["users"])

    # 4. Prevent admin from suspending themselves
    try:
        main.set_user_status(admin_user["id"], models.UpdateUserStatusRequest(status="suspended"), admin=admin_user)
        assert False, "Expected 400 when admin attempts self-suspension"
    except HTTPException as e:
        assert e.status_code == 400

async def run_all_tests():
    print("[RUN] test_health_endpoint...", flush=True)
    test_health_endpoint()
    print("[PASS] test_health_endpoint passed", flush=True)

    print("[RUN] test_system_status...", flush=True)
    test_system_status()
    print("[PASS] test_system_status passed", flush=True)

    print("[RUN] test_telemetry_unauthorized...", flush=True)
    await test_telemetry_unauthorized()
    print("[PASS] test_telemetry_unauthorized passed", flush=True)

    print("[RUN] test_telemetry_authorized_ingest_and_anomaly...", flush=True)
    await test_telemetry_authorized_ingest_and_anomaly()
    print("[PASS] test_telemetry_authorized_ingest_and_anomaly passed", flush=True)

    print("[RUN] test_dashboard_summary...", flush=True)
    test_dashboard_summary()
    print("[PASS] test_dashboard_summary passed", flush=True)

    print("[RUN] test_self_healing_isolate_and_rollback...", flush=True)
    await test_self_healing_isolate_and_rollback()
    print("[PASS] test_self_healing_isolate_and_rollback passed", flush=True)

    print("[RUN] test_sensor_heartbeat...", flush=True)
    test_sensor_heartbeat()
    print("[PASS] test_sensor_heartbeat passed", flush=True)

    print("[RUN] test_auth_registration_and_login...", flush=True)
    await test_auth_registration_and_login()
    print("[PASS] test_auth_registration_and_login passed", flush=True)

    print("[RUN] test_admin_authentication_and_user_management...", flush=True)
    test_admin_authentication_and_user_management()
    print("[PASS] test_admin_authentication_and_user_management passed", flush=True)

    print("\nALL PRODUCTION BACKEND TESTS PASSED!", flush=True)

if __name__ == "__main__":
    asyncio.run(run_all_tests())
