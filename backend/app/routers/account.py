from __future__ import annotations

import asyncio

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from ..auth import CurrentUser, current_user
from ..supa import admin_delete_user

router = APIRouter(prefix="/api/account", tags=["account"])

USER_TABLES = [
    "body_profiles", "beauty_profiles", "dressing_identities", "coverage_preferences", "fashion_preferences",
    "wardrobe_items", "footwear", "accessories", "makeup_products", "wear_log", "outfit_recommendations",
    "outfit_components", "saved_looks", "shopping_recommendations", "weekly_plans", "fashion_memory",
    "chat_sessions", "chat_messages", "user_feedback",
]


@router.get("/export")
async def export(user: CurrentUser = Depends(current_user)):
    db = user.db
    profile = await db.select("profiles", {"id": f"eq.{user.id}"})
    rows = await asyncio.gather(*[db.select(t, {"user_id": f"eq.{user.id}"}) for t in USER_TABLES])
    files = await _all_files(user)
    return {"account": {"id": user.id, "email": user.email}, "profiles": profile,
            **dict(zip(USER_TABLES, rows)), "stored_images": files}


async def _all_files(user: CurrentUser) -> list[str]:
    out: list[str] = []
    for folder in ("items", "moodboards", "colour"):
        prefix = f"{user.id}/{folder}"
        out += [f"{prefix}/{o['name']}" for o in await user.db.list_objects("wardrobe", prefix) if o.get("id")]
    return out


class DeleteIn(BaseModel):
    confirm: str


@router.post("/delete")
async def delete_account(body: DeleteIn, user: CurrentUser = Depends(current_user)):
    if body.confirm != "DELETE":
        raise HTTPException(422, 'Type DELETE to confirm.')
    files = await _all_files(user)
    for i in range(0, len(files), 100):
        await user.db.remove_objects("wardrobe", files[i : i + 100])
    await admin_delete_user(user.id)  # cascades to every table via ON DELETE CASCADE
    return {"deleted": True, "images_removed": len(files)}
