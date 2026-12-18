import os
import sqlite3
import hashlib
import hmac
import uuid
import datetime
import logging
from typing import Optional, Dict, Any, List

logger = logging.getLogger("netshadow.auth_db")

# Store database in backend/data/netshadow_users.db
DATA_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data")
os.makedirs(DATA_DIR, exist_ok=True)
DB_PATH = os.path.join(DATA_DIR, "netshadow_users.db")

PBKDF2_ITERATIONS = 200_000

def get_db_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn

def hash_password(password: str, salt: Optional[bytes] = None) -> tuple[str, str]:
    """Hashes a password using PBKDF2-HMAC-SHA256 with a unique salt."""
    if salt is None:
        salt = os.urandom(16)
    hashed = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, PBKDF2_ITERATIONS)
    return hashed.hex(), salt.hex()

def verify_password(password: str, salt_hex: str, stored_hash_hex: str) -> bool:
    """Secure constant-time comparison of candidate password hash against stored hash."""
    try:
        salt = bytes.fromhex(salt_hex)
        candidate_hash = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, PBKDF2_ITERATIONS).hex()
        return hmac.compare_digest(candidate_hash, stored_hash_hex)
    except Exception:
        return False


def init_db():
    """Initializes tables and provisions the initial Administrator account."""
    conn = get_db_connection()
    try:
        with conn:
            conn.execute("""
                CREATE TABLE IF NOT EXISTS users (
                    id TEXT PRIMARY KEY,
                    full_name TEXT NOT NULL,
                    email TEXT UNIQUE NOT NULL COLLATE NOCASE,
                    password_hash TEXT NOT NULL,
                    salt TEXT NOT NULL,
                    role TEXT NOT NULL DEFAULT 'user',
                    status TEXT NOT NULL DEFAULT 'active',
                    department TEXT DEFAULT 'Cybersecurity Operations',
                    clearance_level TEXT DEFAULT 'L1 Analyst',
                    created_at TEXT NOT NULL,
                    last_login TEXT
                );
            """)

            conn.execute("""
                CREATE TABLE IF NOT EXISTS revoked_tokens (
                    token_id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    expires_at INTEGER NOT NULL,
                    revoked_at INTEGER NOT NULL
                );
            """)

            conn.execute("""
                CREATE TABLE IF NOT EXISTS user_activity (
                    id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    user_email TEXT NOT NULL,
                    action TEXT NOT NULL,
                    details TEXT,
                    ip_address TEXT,
                    timestamp TEXT NOT NULL,
                    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
                );
            """)

            # Check if any administrator already exists.
            cur = conn.execute(
                "SELECT id FROM users WHERE role = 'admin' LIMIT 1"
            )
            admin_row = cur.fetchone()

            if not admin_row:
                # Provision the first administrator securely.
                admin_email = os.getenv(
                    "INITIAL_ADMIN_EMAIL", "admin@netshadow.io"
                ).lower().strip()

                admin_pass = os.getenv(
                    "INITIAL_ADMIN_PASSWORD", ""
                ).strip()

                if not admin_pass:
                    raise RuntimeError(
                        "INITIAL_ADMIN_PASSWORD must be configured before "
                        "creating the first administrator."
                    )

                if not admin_email:
                    raise RuntimeError(
                        "INITIAL_ADMIN_EMAIL must be configured before "
                        "creating the first administrator."
                    )

                admin_id = f"usr-admin-{uuid.uuid4().hex[:8]}"
                pwd_hash, salt = hash_password(admin_pass)
                now_str = datetime.datetime.now().isoformat()

                conn.execute("""
                    INSERT INTO users (
                        id, full_name, email, password_hash, salt, role, status,
                        department, clearance_level, created_at, last_login
                    ) VALUES (?, ?, ?, ?, ?, 'admin', 'active', ?, 'L5 Chief Security Officer', ?, NULL)
                    ON CONFLICT(email) DO NOTHING
                """, (
                    admin_id,
                    "NetShadow Security Administrator",
                    admin_email,
                    pwd_hash,
                    salt,
                    "Global Cyber Defense Center",
                    now_str,
                ))
    finally:
        conn.close()

# --- Repository Functions ---

def create_user(full_name: str, email: str, password: str, department: Optional[str] = None) -> Dict[str, Any]:
    """Creates a regular user account. Public registration ALWAYS creates role='user'."""
    clean_email = email.strip().lower()
    clean_name = full_name.strip()
    pwd_hash, salt = hash_password(password)
    user_id = f"usr-{uuid.uuid4().hex[:10]}"
    now_str = datetime.datetime.now().isoformat()
    dept = department.strip() if department else "Security Operations & Defense"

    conn = get_db_connection()
    try:
        with conn:
            conn.execute("""
                INSERT INTO users (
                    id, full_name, email, password_hash, salt, role, status,
                    department, clearance_level, created_at, last_login
                ) VALUES (?, ?, ?, ?, ?, 'user', 'active', ?, 'L2 Security Operator', ?, NULL)
            """, (user_id, clean_name, clean_email, pwd_hash, salt, dept, now_str))

            conn.execute("""
                INSERT INTO user_activity (id, user_id, user_email, action, details, ip_address, timestamp)
                VALUES (?, ?, ?, 'USER_REGISTER', 'User account registered via portal', '127.0.0.1', ?)
            """, (f"act-{uuid.uuid4().hex[:10]}", user_id, clean_email, now_str))

        return get_user_by_id(user_id)
    finally:
        conn.close()

def get_user_by_email(email: str) -> Optional[Dict[str, Any]]:
    clean_email = email.strip().lower()
    conn = get_db_connection()
    try:
        cur = conn.execute("SELECT * FROM users WHERE email = ?", (clean_email,))
        row = cur.fetchone()
        return dict(row) if row else None
    finally:
        conn.close()

def get_user_by_id(user_id: str) -> Optional[Dict[str, Any]]:
    conn = get_db_connection()
    try:
        cur = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,))
        row = cur.fetchone()
        return dict(row) if row else None
    finally:
        conn.close()

def update_last_login(user_id: str):
    now_str = datetime.datetime.now().isoformat()
    conn = get_db_connection()
    try:
        with conn:
            conn.execute("UPDATE users SET last_login = ? WHERE id = ?", (now_str, user_id))
    finally:
        conn.close()

def log_activity(user_id: str, user_email: str, action: str, details: Optional[str] = None, ip_address: Optional[str] = None):
    act_id = f"act-{uuid.uuid4().hex[:10]}"
    now_str = datetime.datetime.now().isoformat()
    conn = get_db_connection()
    try:
        with conn:
            conn.execute("""
                INSERT INTO user_activity (id, user_id, user_email, action, details, ip_address, timestamp)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            """, (act_id, user_id, user_email, action, details, ip_address or "127.0.0.1", now_str))
    finally:
        conn.close()

def get_user_activity(user_id: str, limit: int = 20) -> List[Dict[str, Any]]:
    conn = get_db_connection()
    try:
        cur = conn.execute(
            "SELECT * FROM user_activity WHERE user_id = ? ORDER BY timestamp DESC LIMIT ?",
            (user_id, limit)
        )
        return [dict(r) for r in cur.fetchall()]
    finally:
        conn.close()

def get_recent_activity(limit: int = 50) -> List[Dict[str, Any]]:
    conn = get_db_connection()
    try:
        cur = conn.execute(
            """SELECT a.*, u.full_name as user_name, u.role as user_role
               FROM user_activity a
               LEFT JOIN users u ON a.user_id = u.id
               ORDER BY a.timestamp DESC LIMIT ?""",
            (limit,)
        )
        return [dict(r) for r in cur.fetchall()]
    finally:
        conn.close()

def list_users(search: Optional[str] = None, role: Optional[str] = None, status: Optional[str] = None) -> List[Dict[str, Any]]:
    conn = get_db_connection()
    try:
        query = "SELECT id, full_name, email, role, status, department, clearance_level, created_at, last_login FROM users WHERE 1=1"
        params = []

        if search:
            query += " AND (full_name LIKE ? OR email LIKE ?)"
            s = f"%{search.strip()}%"
            params.extend([s, s])

        if role and role != "ALL":
            query += " AND role = ?"
            params.append(role.lower())

        if status and status != "ALL":
            query += " AND status = ?"
            params.append(status.lower())

        query += " ORDER BY created_at DESC"
        cur = conn.execute(query, params)
        return [dict(r) for r in cur.fetchall()]
    finally:
        conn.close()

def update_user_status(user_id: str, status: str, admin_user_id: str) -> Dict[str, Any]:
    if user_id == admin_user_id:
        raise ValueError("Administrators cannot suspend their own account.")

    clean_status = status.lower().strip()
    if clean_status not in ("active", "suspended"):
        raise ValueError("Invalid status. Must be 'active' or 'suspended'.")

    conn = get_db_connection()
    try:
        with conn:
            conn.execute("UPDATE users SET status = ? WHERE id = ?", (clean_status, user_id))
            admin = get_user_by_id(admin_user_id)
            admin_email = admin["email"] if admin else "admin"
            log_activity(
                admin_user_id,
                admin_email,
                f"USER_STATUS_{clean_status.upper()}",
                f"Updated user {user_id} status to {clean_status}",
            )
        return get_user_by_id(user_id)
    finally:
        conn.close()

def update_user_role(user_id: str, new_role: str, admin_user_id: str) -> Dict[str, Any]:
    clean_role = new_role.lower().strip()
    if clean_role not in ("admin", "user"):
        raise ValueError("Invalid role. Must be 'admin' or 'user'.")

    conn = get_db_connection()
    try:
        with conn:
            # If demoting an admin, ensure at least one other active admin remains
            if clean_role == "user":
                cur = conn.execute("SELECT COUNT(*) as cnt FROM users WHERE role = 'admin' AND status = 'active' AND id != ?", (user_id,))
                if cur.fetchone()["cnt"] == 0:
                    raise ValueError("Cannot demote the last remaining active administrator.")

            conn.execute("UPDATE users SET role = ? WHERE id = ?", (clean_role, user_id))
            admin = get_user_by_id(admin_user_id)
            admin_email = admin["email"] if admin else "admin"
            log_activity(
                admin_user_id,
                admin_email,
                f"ROLE_CHANGED_{clean_role.upper()}",
                f"Changed role of user {user_id} to {clean_role}",
            )
        return get_user_by_id(user_id)
    finally:
        conn.close()


def update_user_profile(
    user_id: str,
    full_name: Optional[str] = None,
    department: Optional[str] = None,
    new_password: Optional[str] = None,
) -> Dict[str, Any]:
    conn = get_db_connection()

    try:
        # Complete the profile updates and commit before logging activity.
        with conn:
            if full_name:
                conn.execute(
                    "UPDATE users SET full_name = ? WHERE id = ?",
                    (full_name.strip(), user_id),
                )

            if department:
                conn.execute(
                    "UPDATE users SET department = ? WHERE id = ?",
                    (department.strip(), user_id),
                )

            if new_password:
                pwd_hash, salt = hash_password(new_password)
                conn.execute(
                    "UPDATE users SET password_hash = ?, salt = ? WHERE id = ?",
                    (pwd_hash, salt, user_id),
                )

        # The transaction has now committed. It is safe to use
        # another connection for the activity log.
        updated_user = get_user_by_id(user_id)

        if updated_user:
            log_activity(
                user_id,
                updated_user["email"],
                "PROFILE_UPDATE",
                "User updated personal profile/credentials",
            )

        return updated_user

    finally:
        conn.close()


def get_user_stats() -> Dict[str, Any]:
    conn = get_db_connection()
    try:
        cur_total = conn.execute("SELECT COUNT(*) as cnt FROM users")
        total = cur_total.fetchone()["cnt"]

        cur_active = conn.execute("SELECT COUNT(*) as cnt FROM users WHERE status = 'active'")
        active = cur_active.fetchone()["cnt"]

        cur_suspended = conn.execute("SELECT COUNT(*) as cnt FROM users WHERE status = 'suspended'")
        suspended = cur_suspended.fetchone()["cnt"]

        cur_admins = conn.execute("SELECT COUNT(*) as cnt FROM users WHERE role = 'admin'")
        admins = cur_admins.fetchone()["cnt"]

        # Registrations in last 7 days
        seven_days_ago = (datetime.datetime.now() - datetime.timedelta(days=7)).isoformat()
        cur_new_7d = conn.execute("SELECT COUNT(*) as cnt FROM users WHERE created_at >= ?", (seven_days_ago,))
        new_7d = cur_new_7d.fetchone()["cnt"]

        # Registrations in last 24h
        one_day_ago = (datetime.datetime.now() - datetime.timedelta(days=1)).isoformat()
        cur_new_24h = conn.execute("SELECT COUNT(*) as cnt FROM users WHERE created_at >= ?", (one_day_ago,))
        new_24h = cur_new_24h.fetchone()["cnt"]

        cur_act = conn.execute("SELECT COUNT(*) as cnt FROM user_activity")
        total_activities = cur_act.fetchone()["cnt"]

        return {
            "total_users": total,
            "active_users": active,
            "suspended_users": suspended,
            "admin_count": admins,
            "new_registrations_7d": new_7d,
            "new_registrations_24h": new_24h,
            "total_activities": total_activities,
            "database_status": "healthy",
            "storage_engine": "SQLite persistent WAL store",
        }
    finally:
        conn.close()
def revoke_token(token_id: str, user_id: str, expires_at: int) -> None:
    """Persistently revoke a JWT until its original expiry."""
    now = int(datetime.datetime.now().timestamp())

    conn = get_db_connection()
    try:
        with conn:
            # Remove expired revocation records to keep the table small.
            conn.execute(
                "DELETE FROM revoked_tokens WHERE expires_at <= ?",
                (now,)
            )

            conn.execute("""
                INSERT OR IGNORE INTO revoked_tokens
                (token_id, user_id, expires_at, revoked_at)
                VALUES (?, ?, ?, ?)
            """, (token_id, user_id, expires_at, now))
    finally:
        conn.close()


def is_token_revoked(token_id: str) -> bool:
    """Check whether a JWT has been revoked."""
    conn = get_db_connection()
    try:
        row = conn.execute(
            "SELECT 1 FROM revoked_tokens WHERE token_id = ?",
            (token_id,)
        ).fetchone()

        return row is not None
    finally:
        conn.close()

