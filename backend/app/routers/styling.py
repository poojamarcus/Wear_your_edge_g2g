"""Mix & Match, One Item – Ten Looks, and Footwear & Accessories stylist."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from ..ai import llm
from ..ai.prompts import STYLIST_SYSTEM, as_json, user_brief
from ..auth import CurrentUser, current_user
from ..engine.context import UserContext, load_context
from ..engine.looks import _fix_ref, generate_looks, owned_ids, save_recommendation

router = APIRouter(prefix="/api/styling", tags=["styling"])


def _items(ctx: UserContext, ids: list[str]) -> list[dict]:
    found = []
    for i in ids:
        item = ctx.wardrobe_by_id.get(i)
        if not item:
            raise HTTPException(404, "Wardrobe item not found")
        if i in ctx.restricted_items:
            raise HTTPException(
                422, f"'{item.get('name') or item['category']}' conflicts with your dressing standards "
                     f"({'; '.join(ctx.restricted_items[i])}). Update the item's details or your preferences to style it.")
        found.append(item)
    return found


def _describe(item: dict) -> str:
    return as_json({k: item.get(k) for k in ("id", "kind", "category", "name", "colour", "pattern", "fabric",
                                              "sleeve_type", "neckline", "length", "style")})


class MixIn(BaseModel):
    item_ids: list[str] = Field(..., min_length=1, max_length=4)
    style_with: str = Field(default="", max_length=500)
    occasion: str | None = Field(default=None, max_length=80)
    count: int = Field(default=4, ge=2, le=6)


@router.post("/mix-match")
async def mix_match(body: MixIn, user: CurrentUser = Depends(current_user)):
    ctx = await load_context(user.db, user.id)
    items = _items(ctx, body.item_ids)
    task = (
        f"Create {body.count} different outfit combinations that include ALL of these owned items: "
        + "; ".join(_describe(i) for i in items)
        + f"\nShe would like to style them with: {body.style_with or 'whatever works best from her wardrobe'}."
        + (f"\nOccasion: {body.occasion}." if body.occasion else "")
        + "\nPrioritise other owned items. Each combination needs footwear, accessories, a short makeup suggestion,"
          " a hairstyle and a colour-matching explanation."
    )
    looks, removed, clar = await generate_looks(ctx, body.count, task)
    rec_id = await save_recommendation(user.db, user.id, "mix_match", looks, removed, body.model_dump())
    return {"recommendation_id": rec_id, "looks": looks, "removed_for_rules": removed, "clarifications": clar}


class TenIn(BaseModel):
    item_id: str


@router.post("/ten-looks")
async def ten_looks(body: TenIn, user: CurrentUser = Depends(current_user)):
    ctx = await load_context(user.db, user.id)
    item = _items(ctx, [body.item_id])[0]
    task = (
        f"Create up to TEN distinct looks built around this owned item: {_describe(item)}.\n"
        "Vary bottoms/layers, dupatta or shawl options, footwear, accessories and occasions (college, office, "
        "festive, casual, family function …) — but only within her styles and hard rules. Use owned items wherever "
        "possible and clearly mark anything missing as 'purchase'. Keep makeup and explanation brief."
    )
    looks, removed, clar = await generate_looks(ctx, 10, task, temperature=0.9)
    for lk in looks:
        if body.item_id not in owned_ids(lk):
            lk.setdefault("notes", "The anchor item was not referenced by id; it is still the centre of this look.")
        lk["missing"] = [p.get("description") for p in lk["outfit"]["pieces"] if p.get("source") == "purchase"]
        lk["missing"] += [x.get("description") for x in [lk.get("footwear") or {}] + lk.get("accessories", [])
                          if x.get("source") == "purchase" and x.get("description")]
    rec_id = await save_recommendation(user.db, user.id, "ten_looks", looks, removed, body.model_dump())
    return {"recommendation_id": rec_id, "anchor": item, "looks": looks, "removed_for_rules": removed, "clarifications": clar}


class AccIn(BaseModel):
    outfit_description: str = Field(default="", max_length=1500)
    item_ids: list[str] = Field(default_factory=list, max_length=6)
    occasion: str | None = Field(default=None, max_length=80)


ACC_SHAPE = """{
 "footwear": [{"description": "", "colour": "", "source": "owned|purchase|optional", "wardrobe_item_id": null, "why": ""}],
 "jewellery": [{"type": "earrings|necklace|bangles|bracelet|ring|maang tikka|nose pin|anklet", "description": "", "source": "", "wardrobe_item_id": null, "why": ""}],
 "watches": [ same shape ], "bags": [ same shape ], "hair_accessories": [ same shape ],
 "belts": [ same shape ], "scarves": [ same shape ], "dupattas": [ same shape ],
 "colour_combinations": [{"colours": ["#RRGGBB", "#RRGGBB", "#RRGGBB"], "names": ["", "", ""], "why": ""}],
 "explanation": "why this accessory story suits the outfit, her comfort and the occasion"
}"""


@router.post("/accessories")
async def accessories(body: AccIn, user: CurrentUser = Depends(current_user)):
    ctx = await load_context(user.db, user.id)
    if not body.outfit_description and not body.item_ids:
        raise HTTPException(422, "Describe the outfit or pick items from your wardrobe.")
    items = _items(ctx, body.item_ids) if body.item_ids else []
    prompt = (
        user_brief(ctx) + "\n\n## TASK\nStyle footwear and accessories for this outfit.\n"
        f"Outfit: {body.outfit_description}\n" + ("Owned outfit items: " + "; ".join(_describe(i) for i in items) if items else "")
        + (f"\nOccasion: {body.occasion}" if body.occasion else "")
        + "\nRespect her footwear comfort preferences and jewellery taste. Prefer owned footwear/accessories (by id). "
          "Leave categories empty ([]) if they do not suit this outfit.\nReturn JSON exactly:\n" + ACC_SHAPE
    )
    data = await llm.generate_json(STYLIST_SYSTEM, prompt, temperature=0.7)
    if not isinstance(data, dict):
        data = {}
    for key in ("footwear", "jewellery", "watches", "bags", "hair_accessories", "belts", "scarves", "dupattas"):
        entries = [e for e in data.get(key) or [] if isinstance(e, dict)]
        for e in entries:
            _fix_ref(e, ctx, {"footwear"} if key == "footwear" else ({"clothing", "accessory"} if key in ("dupattas", "scarves") else {"accessory"}))
        data[key] = entries
    data["colour_combinations"] = [c for c in data.get("colour_combinations") or [] if isinstance(c, dict)]
    return data
