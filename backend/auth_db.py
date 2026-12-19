
import os
import hashlib
import hmac
import uuid
import datetime
import logging
import ipaddress
from typing import Optional, Dict, Any, List

from supabase_client import supabase_client, is_supabase_enabled

logger = logging.getLogger("netshadow.auth_db")

PBKDF2_ITERATIONS = 200_000


def _require_supabase():
    """Ensure authentication never silently falls back to SQLite."""
    if not is_supabase_enabled() or supabase_client is None:
        raise RuntimeError(
            "Supabase is unavailable. Authentication operations are disabled."
        )
    return supabase_client


def _now():
    """Return a timezone-aware UTC timestamp."""
    return datetime.datetime.now(datetime.timezone.utc).isoformat()


def _normalize_user(user):
    """Convert Supabase response into a normal Python dictionary."""
    if not user:
        return None
    return dict(user)


def _normalize_ip(ip_address):
    """Validate IP address before inserting into PostgreSQL INET."""
    if not ip_address:
        return None
    return str(ipaddress.ip_address(ip_address))


def hash_password(password: str, salt: Optional[bytes] = None) -> tuple[str, str]:
    """Preserve the existing PBKDF2-HMAC-SHA256 password format."""
    if salt is None:
        salt = os.urandom(16)

    hashed = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt,
        PBKDF2_ITERATIONS,
    )
    return hashed.hex(), salt.hex()


def verify_password(password: str, salt_hex: str, stored_hash_hex: str) -> bool:
    """Verify existing migrated password hashes."""
    try:
        salt = bytes.fromhex(salt_hex)
        candidate_hash = hashlib.pbkdf2_hmac(
            "sha256",
            password.encode("utf-8"),
            salt,
            PBKDF2_ITERATIONS,
        ).hex()

        return hmac.compare_digest(candidate_hash, stored_hash_hex)
    except Exception:
        return False


def init_db():
    """
    Verify that the Supabase authentication tables are accessible.
    Existing migrated administrator accounts are preserved.
    """
    client = _require_supabase()

    for table in ("users", "user_activity", "revoked_tokens"):
        client.table(table).select("*").limit(1).execute()

    logger.info("Supabase authentication repository initialized successfully.")


def create_user(
    full_name: str,
    email: str,
    password: str,
    department: Optional[str] = None,
) -> Dict[str, Any]:
    """Create a regular user account in Supabase."""
    client = _require_supabase()

    clean_email = email.strip().lower()
    clean_name = full_name.strip()
    pwd_hash, salt = hash_password(password)
    user_id = f"usr-{uuid.uuid4().hex[:10]}"
    now = _now()
    dept = department.strip() if department else "Security Operations & Defense"

    user_data = {
        "id": user_id,
        "full_name": clean_name,
        "email": clean_email,
        "password_hash": pwd_hash,
        "salt": salt,
        "role": "user",
        "status": "active",
        "department": dept,
        "clearance_level": "L2 Security Operator",
        "created_at": now,
        "last_login": None,
    }
    
    client.table("users").insert(user_data).execute()

    try:
        log_activity(
            user_id,
            clean_email,
            "USER_REGISTER",
            "User account registered via portal",
            "127.0.0.1",
        )
    except Exception:
        logger.exception(
            "User was created, but registration activity logging failed."
        )

    return get_user_by_id(user_id)



def get_user_by_email(email: str) -> Optional[Dict[str, Any]]:
    """Find a user using a normalized email address."""
    client = _require_supabase()
    clean_email = email.strip().lower()

    result = (
        client.table("users")
        .select("*")
        .eq("email", clean_email)
        .limit(1)
        .execute()
    )

    return _normalize_user(result.data[0]) if result.data else None


def get_user_by_id(user_id: str) -> Optional[Dict[str, Any]]:
    """Find a user by ID."""
    client = _require_supabase()

    result = (
        client.table("users")
        .select("*")
        .eq("id", user_id)
        .limit(1)
        .execute()
    )

    return _normalize_user(result.data[0]) if result.data else None


def update_last_login(user_id: str):
    """Update the user's last login timestamp."""
    client = _require_supabase()

    client.table("users").update({
        "last_login": _now()
    }).eq("id", user_id).execute()


def log_activity(
    user_id: str,
    user_email: str,
    action: str,
    details: Optional[str] = None,
    ip_address: Optional[str] = None,
):
    """Insert an audit activity record."""
    client = _require_supabase()

    try:
        clean_ip = _normalize_ip(ip_address or "127.0.0.1")
    except ValueError:
        clean_ip = "127.0.0.1"

    activity = {
        "id": f"act-{uuid.uuid4().hex[:10]}",
        "user_id": user_id,
        "user_email": user_email.strip().lower(),
        "action": action,
        "details": details,
        "ip_address": clean_ip,
        "timestamp": _now(),
    }

    client.table("user_activity").insert(activity).execute()


def get_user_activity(
    user_id: str,
    limit: int = 20,
) -> List[Dict[str, Any]]:
    """Return recent activity for one user."""
    client = _require_supabase()

    result = (
        client.table("user_activity")
        .select("*")
        .eq("user_id", user_id)
        .order("timestamp", desc=True)
        .limit(max(1, min(int(limit), 100)))
        .execute()
    )

    return [dict(row) for row in (result.data or [])]


def get_recent_activity(limit: int = 50) -> List[Dict[str, Any]]:
    """Return platform-wide activity with user information."""
    client = _require_supabase()

    result = (
        client.table("user_activity")
        .select("*, users(full_name, role)")
        .order("timestamp", desc=True)
        .limit(max(1, min(int(limit), 100)))
        .execute()
    )

    activities = []

    for item in result.data or []:
        activity = dict(item)
        user_info = activity.pop("users", None) or {}

        activity["user_name"] = user_info.get("full_name")
        activity["user_role"] = user_info.get("role")

        activities.append(activity)

    return activities


def list_users(
    search: Optional[str] = None,
    role: Optional[str] = None,
    status: Optional[str] = None,
) -> List[Dict[str, Any]]:
    """Return filtered users without exposing password hashes or salts."""
    client = _require_supabase()

    query = (
        client.table("users")
        .select(
            "id,full_name,email,role,status,department,"
            "clearance_level,created_at,last_login"
        )
    )

    if search and search.strip():
        term = search.strip()
        query = query.or_(
            f"full_name.ilike.%{term}%,email.ilike.%{term}%"
        )

    if role and role.upper() != "ALL":
        query = query.eq("role", role.lower())

    if status and status.upper() != "ALL":
        query = query.eq("status", status.lower())

    result = query.order("created_at", desc=True).execute()

    return [dict(row) for row in (result.data or [])]


def update_user_status(
    user_id: str,
    status: str,
    admin_user_id: str,
) -> Dict[str, Any]:
    """Activate or suspend a user account."""
    client = _require_supabase()

    new_status = status.strip().lower()

    if new_status not in ("active", "suspended"):
        raise ValueError("Invalid user status.")

    if user_id == admin_user_id and new_status == "suspended":
        raise ValueError("You cannot suspend your own account.")

    target = get_user_by_id(user_id)
    if not target:
        raise ValueError("User not found.")

    admin = get_user_by_id(admin_user_id)
    if not admin:
        raise ValueError("Administrator not found.")

    result = (
        client.table("users")
        .update({"status": new_status})
        .eq("id", user_id)
        .execute()
    )

    if not result.data:
        raise ValueError("Unable to update user status.")

    log_activity(
        admin_user_id,
        admin["email"],
        "USER_STATUS_UPDATE",
        f"Changed {target['email']} status to {new_status}",
    )

    return get_user_by_id(user_id)


def update_user_role(
    user_id: str,
    new_role: str,
    admin_user_id: str,
) -> Dict[str, Any]:
    """Change a user's role while protecting the last active administrator."""
    client = _require_supabase()

    role = new_role.strip().lower()

    if role not in ("admin", "user"):
        raise ValueError("Invalid user role.")

    target = get_user_by_id(user_id)
    if not target:
        raise ValueError("User not found.")

    admin = get_user_by_id(admin_user_id)
    if not admin or admin.get("role") != "admin":
        raise ValueError("Administrator privileges required.")

    if target.get("role") == "admin" and role != "admin":
        active_admins = (
            client.table("users")
            .select("id")
            .eq("role", "admin")
            .eq("status", "active")
            .execute()
        )

        active_admin_ids = {
            row["id"] for row in (active_admins.data or [])
        }

        if user_id in active_admin_ids and len(active_admin_ids) <= 1:
            raise ValueError(
                "Cannot demote the last active administrator."
            )

    result = (
        client.table("users")
        .update({"role": role})
        .eq("id", user_id)
        .execute()
    )

    if not result.data:
        raise ValueError("Unable to update user role.")

    log_activity(
        admin_user_id,
        admin["email"],
        "USER_ROLE_UPDATE",
        f"Changed {target['email']} role to {role}",
    )

    return get_user_by_id(user_id)


def update_user_profile(
    user_id: str,
    full_name: Optional[str] = None,
    department: Optional[str] = None,
    new_password: Optional[str] = None,
) -> Dict[str, Any]:
    """Update a user's profile information."""
    client = _require_supabase()

    existing_user = get_user_by_id(user_id)
    if not existing_user:
        raise ValueError("User not found.")

    updates = {}

    if full_name is not None:
        clean_name = full_name.strip()
        if not clean_name:
            raise ValueError("Full name cannot be empty.")
        updates["full_name"] = clean_name

    if department is not None:
        updates["department"] = department.strip()

    if new_password:
        password_hash, salt = hash_password(new_password)
        updates["password_hash"] = password_hash
        updates["salt"] = salt

    if not updates:
        return existing_user

    result = (
        client.table("users")
        .update(updates)
        .eq("id", user_id)
        .execute()
    )

    if not result.data:
        raise ValueError("Unable to update user profile.")

    updated_user = get_user_by_id(user_id)

    log_activity(
        user_id,
        updated_user["email"],
        "PROFILE_UPDATE",
        "User profile updated",
    )

    return updated_user


def get_user_stats() -> Dict[str, Any]:
    """Return authentication statistics from Supabase."""
    client = _require_supabase()

    users_result = (
        client.table("users")
        .select("id,status,role,created_at")
        .execute()
    )

    users = users_result.data or []

    total = len(users)
    active = sum(1 for user in users if user["status"] == "active")
    suspended = sum(1 for user in users if user["status"] == "suspended")
    admins = sum(1 for user in users if user["role"] == "admin")

    now = datetime.datetime.now(datetime.timezone.utc)
    seven_days_ago = now - datetime.timedelta(days=7)
    one_day_ago = now - datetime.timedelta(days=1)

    new_7d = 0
    new_24h = 0

    for user in users:
        created_at = datetime.datetime.fromisoformat(
            user["created_at"].replace("Z", "+00:00")
        )

        if created_at.tzinfo is None:
            created_at = created_at.replace(
                tzinfo=datetime.timezone.utc
            )

        if created_at >= seven_days_ago:
            new_7d += 1

        if created_at >= one_day_ago:
            new_24h += 1

    activity_result = (
        client.table("user_activity")
        .select("id", count="exact")
        .limit(1)
        .execute()
    )

    total_activities = activity_result.count or 0

    return {
        "total_users": total,
        "active_users": active,
        "suspended_users": suspended,
        "admin_count": admins,
        "new_registrations_7d": new_7d,
        "new_registrations_24h": new_24h,
        "total_activities": total_activities,
        "database_status": "healthy",
        "storage_engine": "Supabase PostgreSQL",
    }


def revoke_token(
    token_id: str,
    user_id: str,
    expires_at: int,
) -> None:
    """Persistently revoke a JWT until its original expiry."""
    client = _require_supabase()

    now = int(datetime.datetime.now().timestamp())

    # Remove expired token records.
    client.table("revoked_tokens").delete().lte(
        "expires_at", now
    ).execute()

    # Insert or update the token revocation record.
    client.table("revoked_tokens").upsert(
        {
            "token_id": token_id,
            "user_id": user_id,
            "expires_at": int(expires_at),
            "revoked_at": now,
        },
        on_conflict="token_id",
    ).execute()


def is_token_revoked(token_id: str) -> bool:
    """Check whether a JWT has been revoked."""
    client = _require_supabase()

    result = (
        client.table("revoked_tokens")
        .select("token_id")
        .eq("token_id", token_id)
        .limit(1)
        .execute()
    )

    return bool(result.data)


