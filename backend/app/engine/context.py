"""Load everything the stylist must know about the user before recommending."""
from __future__ import annotations

import asyncio
from dataclasses import dataclass, field
from typing import Any

from fastapi import HTTPException

from ..supa import Supa
from .rules import Constraints


@dataclass
class UserContext:
    user_id: str
    profile: dict[str, Any]
    body: dict[str, Any]
    beauty: dict[str, Any]
    identity: dict[str, Any]
    coverage: dict[str, Any]
    fashion: dict[str, Any]
    wardrobe: list[dict[str, Any]]
    memories: list[dict[str, Any]]
    constraints: Constraints
    restricted_items: dict[str, list[str]] = field(default_factory=dict)

    @property
    def usable_wardrobe(self) -> list[dict[str, Any]]:
        return [w for w in self.wardrobe if w["id"] not in self.restricted_items]

    @property
    def wardrobe_by_id(self) -> dict[str, dict[str, Any]]:
        return {w["id"]: w for w in self.wardrobe}

    def is_ready(self) -> bool:
        has_style = bool(self.identity.get("styles"))
        cov = self.coverage
        has_cov = any(cov.get(k) for k in ("sleeves", "necklines", "lengths", "fits", "prefers", "avoids"))
        return has_style and has_cov


async def load_context(db: Supa, user_id: str, require_ready: bool = True) -> UserContext:
    eq = {"user_id": f"eq.{user_id}"}
    (profile, body, beauty, identity, coverage, fashion, wardrobe, memories) = await asyncio.gather(
        db.select_one("profiles", {"id": f"eq.{user_id}"}),
        db.select_one("body_profiles", eq),
        db.select_one("beauty_profiles", eq),
        db.select_one("dressing_identities", eq),
        db.select_one("coverage_preferences", eq),
        db.select_one("fashion_preferences", eq),
        db.select("wardrobe_items", {**eq, "order": "created_at.desc", "limit": "400",
                                     "select": "id,kind,category,name,colour,pattern,fabric,design,sleeve_type,"
                                               "neckline,length,fit,style,occasions,times_worn,favourite,image_path,notes"}),
        db.select("fashion_memory", {**eq, "status": "eq.active", "order": "created_at.desc", "limit": "100"}),
    )
    constraints = Constraints.from_profile(coverage, memories)
    ctx = UserContext(
        user_id=user_id, profile=profile or {}, body=body or {}, beauty=beauty or {},
        identity=identity or {}, coverage=coverage or {}, fashion=fashion or {},
        wardrobe=wardrobe, memories=memories, constraints=constraints,
    )
    for item in wardrobe:
        v = constraints.check_wardrobe_item(item)
        if v:
            ctx.restricted_items[item["id"]] = v
    if require_ready and not ctx.is_ready():
        raise HTTPException(
            409,
            "Please complete 'My Dressing Identity' (style and coverage preferences) first, "
            "so recommendations can respect your dressing standards.",
        )
    return ctx
