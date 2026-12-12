from __future__ import annotations

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from ..ai import llm
from ..ai.prompts import STYLIST_SYSTEM, as_json, user_brief
from ..auth import CurrentUser, current_user
from ..engine.context import load_context
from .insights import wardrobe_gaps

router = APIRouter(prefix="/api/shopping", tags=["shopping"])

SHAPE = """{"suggestions": [{
  "category": "", "colour": "", "fabric": "", "style": "",
  "sleeve": "full|three_quarter|half|short|n/a", "neckline": "high|round|boat|collar|v_neck|square|n/a",
  "length": "full_length|ankle|midi|knee|hip|n/a",
  "budget_note": "how it fits her budget range — do NOT state prices",
  "reason": "why she needs it",
  "matching_item_ids": ["ids of owned items it pairs with"],
  "search_query": "short generic search phrase, e.g. 'beige cotton straight palazzo women'"
}]}"""


class ShopIn(BaseModel):
    focus: str | None = Field(default=None, max_length=300)
    max_items: int = Field(default=5, ge=1, le=8)


def _same(a: str | None, b: str | None) -> bool:
    return bool(a and b and a.strip().lower() == b.strip().lower())


@router.post("/analyze")
async def analyze(body: ShopIn, user: CurrentUser = Depends(current_user)):
    ctx = await load_context(user.db, user.id)
    gaps = wardrobe_gaps(ctx.usable_wardrobe, ctx.identity.get("styles") or [])
    existing_open = await user.db.select("shopping_recommendations", {"user_id": f"eq.{user.id}", "status": "eq.open"})
    prompt = (
        user_brief(ctx) + "\n\n## TASK\nAnalyse her wardrobe and recommend up to "
        f"{body.max_items} versatile, affordable purchases that unlock the most new outfits with what she owns.\n"
        f"Rule-based gaps detected: {as_json(gaps)}\n"
        f"Already on her shopping list (do not repeat): {as_json([(s['category'], s.get('colour')) for s in existing_open])}\n"
        + (f"Her focus: {body.focus}\n" if body.focus else "")
        + "Never suggest something she already owns in the same category and colour. Never invent prices, stock, "
          "brands or links.\nReturn JSON exactly:\n" + SHAPE
    )
    data = await llm.generate_json(STYLIST_SYSTEM, prompt, temperature=0.5)
    raw = data.get("suggestions") if isinstance(data, dict) else []
    saved, skipped = [], []
    for s in raw or []:
        if not isinstance(s, dict) or not s.get("category"):
            continue
        dup = next((w for w in ctx.wardrobe if _same(w.get("category"), s["category"]) and _same(w.get("colour"), s.get("colour"))), None)
        if dup or any(_same(e["category"], s["category"]) and _same(e.get("colour"), s.get("colour")) for e in existing_open):
            skipped.append({"category": s["category"], "colour": s.get("colour"), "reason": "duplicate of an owned or listed item"})
            continue
        piece = {"role": "top" if s.get("sleeve") not in (None, "n/a") else "bottom", "description": f"{s.get('style','')} {s['category']}",
                 "sleeve": s.get("sleeve"), "neckline": s.get("neckline"), "length": s.get("length"), "fabric": s.get("fabric")}
        problems = ctx.constraints.check_piece(piece)
        if problems:
            skipped.append({"category": s["category"], "colour": s.get("colour"), "reason": "; ".join(problems)})
            continue
        ids = [i for i in s.get("matching_item_ids") or [] if i in ctx.wardrobe_by_id and i not in ctx.restricted_items]
        saved.append({
            "user_id": user.id, "category": s["category"][:80], "colour": (s.get("colour") or "")[:60],
            "fabric": (s.get("fabric") or "")[:60], "style": (s.get("style") or "")[:120],
            "budget_note": (s.get("budget_note") or "")[:200], "reason": (s.get("reason") or "")[:600],
            "matches_count": len(ids), "matching_item_ids": ids, "search_query": (s.get("search_query") or "")[:120],
        })
    rows = await user.db.insert("shopping_recommendations", saved) if saved else []
    return {"suggestions": rows, "skipped": skipped, "gaps": gaps}
