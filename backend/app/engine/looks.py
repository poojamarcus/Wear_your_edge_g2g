"""Generate, verify and persist outfit looks."""
from __future__ import annotations

import re
from typing import Any

from ..ai import llm
from ..ai.prompts import STYLIST_SYSTEM, as_json, looks_task, user_brief
from ..supa import Supa
from .context import UserContext

HEX = re.compile(r"^#[0-9a-fA-F]{6}$")
SOURCES = {"owned", "purchase", "optional"}


def _fix_ref(obj: dict, ctx: UserContext, kinds: set[str] | None) -> None:
    """Ownership integrity: an item is 'owned' only if its id really is in her wardrobe."""
    wid = obj.get("wardrobe_item_id")
    item = ctx.wardrobe_by_id.get(wid) if isinstance(wid, str) else None
    if item and wid in ctx.restricted_items:
        item = None
    if item and (kinds is None or item.get("kind") in kinds):
        obj["source"] = "owned"
        obj["image_path"] = item.get("image_path")
    else:
        obj["wardrobe_item_id"] = None
        obj.pop("image_path", None)
        src = obj.get("source")
        obj["source"] = "optional" if src == "optional" else "purchase"


def normalise_look(look: dict[str, Any], ctx: UserContext) -> dict[str, Any]:
    look = dict(look)
    outfit = look.get("outfit") or {}
    pieces = [p for p in outfit.get("pieces") or [] if isinstance(p, dict)]
    for p in pieces:
        _fix_ref(p, ctx, {"clothing"})
    outfit["pieces"] = pieces
    look["outfit"] = outfit
    fw = look.get("footwear") if isinstance(look.get("footwear"), dict) else {}
    if fw:
        _fix_ref(fw, ctx, {"footwear"})
    look["footwear"] = fw
    acc = [a for a in look.get("accessories") or [] if isinstance(a, dict)]
    for a in acc:
        _fix_ref(a, ctx, {"accessory", "footwear"})
    look["accessories"] = acc
    look["colour_palette"] = [c for c in look.get("colour_palette") or [] if isinstance(c, str) and HEX.match(c)][:6]
    for k in ("makeup", "hairstyle", "explanation"):
        if not isinstance(look.get(k), dict):
            look[k] = {}
    return look


def owned_ids(look: dict) -> list[str]:
    ids = [p.get("wardrobe_item_id") for p in look["outfit"]["pieces"]]
    ids.append((look.get("footwear") or {}).get("wardrobe_item_id"))
    ids += [a.get("wardrobe_item_id") for a in look.get("accessories") or []]
    return [i for i in ids if i]


async def generate_looks(
    ctx: UserContext, n: int, task: str, extra: str = "", temperature: float = 0.8
) -> tuple[list[dict], list[dict], list[str]]:
    """Return (valid looks, removed looks with reasons, clarifications)."""
    brief = user_brief(ctx)
    prompt = f"{brief}\n\n## TASK\n{looks_task(n, task, extra)}"
    valid: list[dict] = []
    removed: list[dict] = []
    clar: list[str] = []
    for attempt in range(2):
        data = await llm.generate_json(STYLIST_SYSTEM, prompt, temperature=temperature)
        raw = data.get("looks") if isinstance(data, dict) else data
        clar += [c for c in (data.get("clarifications") or []) if isinstance(c, str) and c.strip()] if isinstance(data, dict) else []
        for look in raw or []:
            if not isinstance(look, dict):
                continue
            look = normalise_look(look, ctx)
            problems = ctx.constraints.check_look(look)
            if problems:
                removed.append({"title": look.get("title"), "reasons": problems})
            else:
                valid.append(look)
        if len(valid) >= n or attempt == 1 or not removed:
            break
        # one corrective retry with the exact violations fed back
        prompt += (
            f"\n\n## CORRECTION\nThese looks broke her HARD RULES and were rejected: {as_json(removed)}."
            f" Produce {n - len(valid)} new looks that fully respect every hard rule."
        )
        n = n - len(valid)
    return valid, removed, list(dict.fromkeys(clar))


async def save_recommendation(
    db: Supa, user_id: str, source: str, looks: list[dict], removed: list[dict],
    request: dict, occasion_slug: str | None = None,
) -> str:
    rec = (await db.insert("outfit_recommendations", {
        "user_id": user_id, "source": source, "occasion_slug": occasion_slug, "request": request,
        "looks": looks, "removed_for_rules": removed, "model": llm.model_name(),
    }))[0]
    comps = []
    for i, look in enumerate(looks):
        for p in look["outfit"]["pieces"]:
            comps.append({"slot": p.get("role") or "piece", "obj": p})
        if look.get("footwear"):
            comps.append({"slot": "footwear", "obj": look["footwear"]})
        for a in look.get("accessories") or []:
            comps.append({"slot": a.get("type") or "accessory", "obj": a})
        for c in comps:
            c["look_index"] = i
        comps_rows = [{
            "recommendation_id": rec["id"], "user_id": user_id, "look_index": i, "slot": c["slot"][:40],
            "description": (c["obj"].get("description") or c["slot"])[:500],
            "status": c["obj"].get("source") if c["obj"].get("source") in SOURCES else "purchase",
            "wardrobe_item_id": c["obj"].get("wardrobe_item_id"),
        } for c in comps]
        if comps_rows:
            await db.insert("outfit_components", comps_rows)
        comps = []
    return rec["id"]
