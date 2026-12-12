"""Verify the Supabase access token sent by the frontend."""
from __future__ import annotations

import time
from dataclasses import dataclass

from fastapi import Header, HTTPException

from .config import get_settings
from .supa import Supa, http

_cache: dict[str, tuple[float, "CurrentUser"]] = {}
_TTL = 60.0


@dataclass
class CurrentUser:
    id: str
    email: str | None
    token: str

    @property
    def db(self) -> Supa:
        return Supa(self.token)


async def current_user(authorization: str = Header(default="")) -> CurrentUser:
    if not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Missing bearer token")
    token = authorization[7:].strip()
    now = time.monotonic()
    hit = _cache.get(token)
    if hit and hit[0] > now:
        return hit[1]

    s = get_settings()
    if not s.supabase_url:
        raise HTTPException(503, "Server is not configured with SUPABASE_URL")
    r = await http().get(
        f"{s.supabase_url.rstrip('/')}/auth/v1/user",
        headers={"apikey": s.supabase_anon_key, "Authorization": f"Bearer {token}"},
    )
    if r.status_code != 200:
        raise HTTPException(401, "Invalid or expired session")
    data = r.json()
    user = CurrentUser(id=data["id"], email=data.get("email"), token=token)
    if len(_cache) > 5000:
        _cache.clear()
    _cache[token] = (now + _TTL, user)
    return user
