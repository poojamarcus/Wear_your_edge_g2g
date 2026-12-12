from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException

from ..ai import llm
from ..ai.prompts import user_brief
from ..auth import CurrentUser, current_user
from ..engine.context import load_context
from ..engine.vocab import FITS, LENGTHS, NECKLINES, SLEEVES, STYLES, labels

router = APIRouter(prefix="/api/identity", tags=["identity"])


def template_summary(ctx) -> str:
    """Plain-language summary assembled directly from her selections (used when AI is unavailable)."""
    idn, cov, f, be = ctx.identity, ctx.coverage, ctx.fashion, ctx.beauty
    parts = []
    styles = labels(idn.get("styles"), STYLES)
    if styles:
        parts.append(f"Your preferred style is {', '.join(styles[:-1]) + ' and ' + styles[-1] if len(styles) > 1 else styles[0]} fashion.")
    details = []
    if cov.get("sleeves"):
        details.append(", ".join(labels(cov["sleeves"], SLEEVES)).lower())
    if cov.get("necklines"):
        details.append(", ".join(labels(cov["necklines"], NECKLINES)).lower() + " necklines")
    if cov.get("lengths"):
        details.append(", ".join(labels(cov["lengths"], LENGTHS)).lower() + " lengths")
    if cov.get("fits"):
        details.append(", ".join(labels(cov["fits"], FITS)).lower() + " fits")
    if details:
        parts.append("You prefer " + "; ".join(details) + ".")
    rules = ctx.constraints.describe()
    if rules:
        parts.append("Your dressing standards: " + " ".join(rules))
    if f.get("jewellery_preference"):
        parts.append(f"Jewellery: {f['jewellery_preference']}.")
    if be.get("makeup_preferences"):
        parts.append("Makeup: " + ", ".join(be["makeup_preferences"]) + ".")
    return " ".join(parts) or "Add your style and coverage preferences to build your dressing identity."


@router.post("/summary")
async def summary(user: CurrentUser = Depends(current_user)):
    ctx = await load_context(user.db, user.id, require_ready=False)
    if not ctx.is_ready():
        raise HTTPException(409, "Choose at least one style and one coverage preference first.")
    try:
        data = await llm.generate_json(
            "You write warm, respectful, second-person summaries of a woman's dressing identity for a fashion app. "
            "Use only the information given. No judgements about body, skin colour, religion or culture. JSON only.",
            user_brief(ctx, include_wardrobe=False)
            + '\n\nWrite a 3–5 sentence summary starting "Your preferred style is". Include her coverage standards '
              'exactly, comfort, jewellery and makeup preferences if given. Return {"summary": "..."}',
            temperature=0.4,
        )
        text = (data or {}).get("summary") if isinstance(data, dict) else None
        if text:
            return {"summary": text.strip(), "generated_by": "ai"}
    except HTTPException as e:
        if e.status_code != 503:
            raise
    return {"summary": template_summary(ctx), "generated_by": "template"}
