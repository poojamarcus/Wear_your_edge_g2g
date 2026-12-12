from __future__ import annotations

import re

from fastapi import HTTPException

from ..auth import CurrentUser
from ..config import get_settings

_SAFE = re.compile(r"^[0-9a-f-]{36}/[A-Za-z0-9._/-]{1,200}$")


def own_path(user: CurrentUser, path: str) -> str:
    """Storage paths must live in the user's own folder."""
    if not _SAFE.match(path) or not path.startswith(f"{user.id}/") or ".." in path:
        raise HTTPException(400, "Invalid image path")
    return path


async def require_consent(user: CurrentUser) -> None:
    prof = await user.db.select_one("profiles", {"id": f"eq.{user.id}", "select": "consent_image_analysis"})
    if not prof or not prof.get("consent_image_analysis"):
        raise HTTPException(
            403, "Image analysis needs your consent. Turn it on in Settings → Privacy (you can withdraw it any time)."
        )


async def load_image(user: CurrentUser, path: str) -> bytes:
    return await user.db.download("wardrobe", own_path(user, path), get_settings().max_image_bytes)
