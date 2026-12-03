"""Authentication, password hashing, and signed session cookies for PneuCBR."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from pathlib import Path
from typing import Any

from fastapi import HTTPException, Request, Response

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
USERS_PATH = DATA_DIR / "users.json"
SECRET_PATH = DATA_DIR / ".session_secret"

SESSION_COOKIE_NAME = "pneucbr_session"
SESSION_TTL_SECONDS = 86400  # 24 hours
DEFAULT_USERNAME = os.environ.get("PNEUCBR_ADMIN_USER", "admin")
DEFAULT_PASSWORD = os.environ.get("PNEUCBR_ADMIN_PASSWORD", "CBRAdmin26")


def _get_secret_key() -> bytes:
    env_secret = os.environ.get("PNEUCBR_SECRET_KEY")
    if env_secret:
        return env_secret.encode("utf-8")

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    if SECRET_PATH.exists():
        raw = SECRET_PATH.read_text(encoding="utf-8").strip()
        if raw:
            return bytes.fromhex(raw)

    key = secrets.token_bytes(32)
    fd = os.open(SECRET_PATH, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(key.hex())
    except BaseException:
        raise
    return key


def hash_password(password: str, salt: bytes | None = None) -> str:
    """Hash a password with scrypt and a random 16-byte salt."""
    if salt is None:
        salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt,
        n=2**14,
        r=8,
        p=1,
        dklen=32,
    )
    return f"scrypt${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify a password against a stored scrypt hash in constant time."""
    try:
        scheme, salt_hex, hash_hex = stored_hash.split("$", 2)
        if scheme != "scrypt":
            return False
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(hash_hex)
    except ValueError:
        return False

    actual = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt,
        n=2**14,
        r=8,
        p=1,
        dklen=len(expected),
    )
    return hmac.compare_digest(actual, expected)


def ensure_users_file() -> None:
    """Create data/users.json with a default clinician account if missing."""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    if not USERS_PATH.exists():
        default_users = [
            {
                "username": DEFAULT_USERNAME,
                "name": "dr. Ratna Sari, Sp.P",
                "role": "Poli Paru",
                "password_hash": hash_password(DEFAULT_PASSWORD),
            }
        ]
        fd = os.open(USERS_PATH, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(default_users, f, indent=2)


def authenticate_user(username: str, password: str) -> dict[str, str] | None:
    """Validate credentials and return public user info if valid."""
    ensure_users_file()
    users: list[dict[str, Any]] = json.loads(USERS_PATH.read_text(encoding="utf-8"))
    for user in users:
        if hmac.compare_digest(str(user.get("username", "")), username):
            if verify_password(password, str(user.get("password_hash", ""))):
                return {
                    "username": str(user["username"]),
                    "name": str(user.get("name", user["username"])),
                    "role": str(user.get("role", "Klinisi")),
                }
            return None
    return None


def create_session_token(user: dict[str, str]) -> str:
    """Create an HMAC-SHA256 signed session token."""
    payload = {
        "sub": user["username"],
        "name": user["name"],
        "role": user["role"],
        "exp": int(time.time()) + SESSION_TTL_SECONDS,
    }
    payload_b64 = base64.urlsafe_b64encode(
        json.dumps(payload, separators=(",", ":")).encode("utf-8")
    ).decode("ascii")
    sig = hmac.new(
        _get_secret_key(), payload_b64.encode("ascii"), hashlib.sha256
    ).hexdigest()
    return f"{payload_b64}.{sig}"


def verify_session_token(token: str) -> dict[str, str] | None:
    """Verify HMAC-SHA256 signature and expiration of a session token."""
    if not token or "." not in token:
        return None
    payload_b64, sig = token.rsplit(".", 1)
    expected_sig = hmac.new(
        _get_secret_key(), payload_b64.encode("ascii"), hashlib.sha256
    ).hexdigest()
    if not hmac.compare_digest(sig, expected_sig):
        return None
    try:
        payload = json.loads(base64.urlsafe_b64decode(payload_b64.encode("ascii")))
    except Exception:
        return None
    if not isinstance(payload, dict) or int(payload.get("exp", 0)) < int(time.time()):
        return None
    sub = payload.get("sub")
    if not isinstance(sub, str) or not sub:
        return None
    return {
        "username": sub,
        "name": str(payload.get("name", sub)),
        "role": str(payload.get("role", "Klinisi")),
    }


def set_session_cookie(response: Response, token: str, secure: bool = False) -> None:
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=token,
        max_age=SESSION_TTL_SECONDS,
        httponly=True,
        samesite="lax",
        secure=secure,
        path="/",
    )


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(key=SESSION_COOKIE_NAME, path="/")


def require_user(request: Request) -> dict[str, str]:
    """FastAPI dependency enforcing an authenticated session and CSRF header on mutations."""
    token = request.cookies.get(SESSION_COOKIE_NAME, "")
    user = verify_session_token(token)
    if user is None:
        raise HTTPException(status_code=401, detail="Autentikasi diperlukan.")

    if request.method in ("POST", "PUT", "PATCH", "DELETE"):
        if request.headers.get("X-Requested-With") != "PneuCBR":
            raise HTTPException(
                status_code=403,
                detail="Header CSRF (X-Requested-With) tidak valid.",
            )
    return user

