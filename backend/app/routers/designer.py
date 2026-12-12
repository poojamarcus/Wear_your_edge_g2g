from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from ..ai.prompts import as_json
from ..auth import CurrentUser, current_user
from ..engine.context import load_context
from ..engine.looks import generate_looks, save_recommendation

router = APIRouter(prefix="/api/designer", tags=["designer"])


class DesignIn(BaseModel):
    occasion_slug: str = Field(..., max_length=60)
    answers: dict[str, str] = Field(default_factory=dict)
    wardrobe_only: bool = False
    notes: str | None = Field(default=None, max_length=1000)


@router.post("/recommend")
async def recommend(body: DesignIn, user: CurrentUser = Depends(current_user)):
    ctx = await load_context(user.db, user.id)
    occ = await user.db.select_one("occasions", {"slug": f"eq.{body.occasion_slug}"})
    if not occ:
        raise HTTPException(404, "Unknown occasion")
    answers = {k[:60]: v[:400] for k, v in list(body.answers.items())[:15] if v}
    task = (
        f"Design THREE complete, distinct outfits for: {occ['name']}.\n"
        f"General occasion context (her own rules override this): {occ['guidance']}\n"
        f"Her answers about the occasion: {as_json(answers) if answers else 'none given'}\n"
        f"{'Use ONLY owned wardrobe items; mark anything missing as optional.' if body.wardrobe_only else 'Prioritise owned items; suggest purchases only where needed.'}\n"
        f"{'Her extra notes: ' + body.notes if body.notes else ''}\n"
        "Make the three looks genuinely different (e.g. one traditional, one Indo-Western, one minimal) "
        "but only within the styles she chose. Include footwear, accessories, makeup, hairstyle and a full explanation."
    )
    looks, removed, clar = await generate_looks(ctx, 3, task)
    rec_id = await save_recommendation(user.db, user.id, "designer", looks, removed,
                                       body.model_dump(), occasion_slug=occ["slug"])
    return {"recommendation_id": rec_id, "looks": looks, "removed_for_rules": removed, "clarifications": clar}
