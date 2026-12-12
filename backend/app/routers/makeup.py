from __future__ import annotations

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from ..ai import llm
from ..ai.prompts import STYLIST_SYSTEM, user_brief
from ..auth import CurrentUser, current_user
from ..engine.context import load_context

router = APIRouter(prefix="/api/makeup", tags=["makeup"])

LOOK_TYPES = {
    "everyday": "Everyday natural", "college": "College", "office": "Office", "traditional": "Traditional",
    "birthday": "Birthday", "wedding_guest": "Wedding guest", "festival": "Festival", "party": "Party",
    "minimal": "Minimal", "professional": "Professional",
}

SHAPE = """{
 "title": "",
 "base": {"foundation": "shade *guidance* (depth + undertone + finish), how to test it", "concealer": "", "primer_or_prep": ""},
 "cheeks": {"blush": "", "highlighter": ""},
 "eyes": {"eyeshadow": "", "eyeliner": "", "kajal": "", "mascara": ""},
 "lips": {"lipstick": "", "liner": ""},
 "lipstick_palette": [{"name": "", "hex": "#RRGGBB"}],
 "eyeshadow_palette": [{"name": "", "hex": "#RRGGBB"}],
 "blush_palette": [{"name": "", "hex": "#RRGGBB"}],
 "brushes": ["brush or tool and what it is for"],
 "steps": ["ordered application sequence"],
 "alternatives": {"subtle": "", "natural": "", "glamorous": ""},
 "owned_products_used": ["wardrobe ids of her makeup products used, if any"],
 "sensitivity_notes": "notes about her allergies / sensitive skin, or ''",
 "disclaimer": "remind her these are shade directions, not exact product matches, and to patch-test"
}"""


class MakeupIn(BaseModel):
    look_type: str = Field(..., max_length=40)
    outfit_description: str | None = Field(default=None, max_length=1000)
    intensity: str = Field(default="natural", pattern="^(subtle|natural|glamorous)$")


@router.post("/recommend")
async def recommend(body: MakeupIn, user: CurrentUser = Depends(current_user)):
    ctx = await load_context(user.db, user.id, require_ready=False)
    makeup_items = [w for w in ctx.wardrobe if w.get("kind") == "makeup"]
    owned = "\n".join(f"- id={w['id']} | {w.get('category')} | {w.get('name') or ''} | {w.get('colour') or ''}"
                      for w in makeup_items) or "(none recorded)"
    prompt = (
        user_brief(ctx, include_wardrobe=False)
        + f"\n\n## HER MAKEUP PRODUCTS\n{owned}\n\n## TASK\nCreate a {LOOK_TYPES.get(body.look_type, body.look_type)} "
          f"makeup look at '{body.intensity}' intensity."
        + (f" It will be worn with: {body.outfit_description}." if body.outfit_description else "")
        + " Honour her makeup preferences, allergies and sensitive-skin needs. Never claim an exact brand shade match."
          " Palettes: 3–5 swatches each. Return JSON exactly:\n" + SHAPE
    )
    data = await llm.generate_json(STYLIST_SYSTEM, prompt, temperature=0.6)
    if not isinstance(data, dict):
        data = {}
    valid = {w["id"] for w in makeup_items}
    data["owned_products_used"] = [i for i in data.get("owned_products_used") or [] if i in valid]
    data["owned_products"] = [w for w in makeup_items if w["id"] in data["owned_products_used"]]
    return data
