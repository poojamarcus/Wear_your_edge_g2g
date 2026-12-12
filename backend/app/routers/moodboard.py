from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from ..ai import llm
from ..auth import CurrentUser, current_user
from ..engine import vision
from ..engine.context import load_context
from .common import load_image

router = APIRouter(prefix="/api/moodboard", tags=["moodboard"])


class MoodIn(BaseModel):
    look: dict
    saved_look_id: str | None = None
    use_wardrobe_references: bool = True


def _look_text(look: dict) -> str:
    pieces = "; ".join(
        f"{p.get('description')} ({p.get('colour') or ''}, sleeves: {p.get('sleeve') or 'n/a'}, "
        f"neckline: {p.get('neckline') or 'n/a'}, length: {p.get('length') or 'n/a'})"
        for p in (look.get("outfit") or {}).get("pieces") or []
    )
    fw = (look.get("footwear") or {}).get("description") or ""
    acc = ", ".join(a.get("description") or "" for a in look.get("accessories") or [])
    mk = look.get("makeup") or {}
    hair = (look.get("hairstyle") or {}).get("style") or ""
    return (f"Garments: {pieces}. Dupatta/shawl: {(look.get('outfit') or {}).get('dupatta_or_shawl') or 'none'}. "
            f"Footwear: {fw}. Accessories: {acc}. Makeup palette: lipstick {mk.get('lipstick', '')}, eyes "
            f"{mk.get('eyeshadow', '')}. Hairstyle: {hair}. Theme: {look.get('theme') or ''}.")


@router.post("/generate")
async def generate(body: MoodIn, user: CurrentUser = Depends(current_user)):
    ctx = await load_context(user.db, user.id)
    problems = ctx.constraints.check_look(body.look)
    if problems:
        raise HTTPException(422, "This look conflicts with your dressing standards: " + "; ".join(problems))
    refs = []
    if body.use_wardrobe_references:
        paths = [p.get("image_path") for p in (body.look.get("outfit") or {}).get("pieces") or [] if p.get("image_path")]
        if paths:
            prof = await user.db.select_one("profiles", {"id": f"eq.{user.id}", "select": "consent_image_analysis"})
            if prof and prof.get("consent_image_analysis"):
                for path in paths[:3]:
                    img = vision.decode(await load_image(user, path), max_side=640)
                    refs.append((vision.to_jpeg(img), "image/jpeg"))
    rules = " ".join(ctx.constraints.describe())
    prompt = (
        "Create an elegant fashion editorial MOODBOARD (flat-lay collage, no real person's face) for an Indian fashion app. "
        "Arrange: main outfit, bottom wear, footwear, jewellery, bag, a makeup colour palette with swatches, a hairstyle "
        "sketch and small colour chips, on a warm ivory background with champagne and muted-rose accents. "
        f"{_look_text(body.look)} "
        + ("Use the attached photos of her own garments as references for colour and pattern. " if refs else "")
        + f"The garments must strictly respect these coverage rules: {rules or 'none stated'}. "
          "Do not add any text claiming brands. Style: soft natural light, premium, uncluttered."
    )
    data, mime = await llm.generate_image(prompt, refs)
    ext = "png" if "png" in mime else "jpg"
    path = f"{user.id}/moodboards/{uuid.uuid4()}.{ext}"
    await user.db.upload("wardrobe", path, data, mime)
    if body.saved_look_id:
        await user.db.update("saved_looks", {"id": f"eq.{body.saved_look_id}"}, {"moodboard_path": path})
    return {"path": path, "used_references": len(refs),
            "notice": "AI-generated fashion concept — not an exact representation of your real garments."}
