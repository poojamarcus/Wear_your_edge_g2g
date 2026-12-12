from __future__ import annotations

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from ..ai import llm
from ..auth import CurrentUser, current_user
from ..engine import vision
from ..engine.colour import build_palette
from .common import load_image, require_consent

router = APIRouter(prefix="/api/colour", tags=["colour"])


@router.get("/palette")
async def palette(user: CurrentUser = Depends(current_user)):
    eq = {"user_id": f"eq.{user.id}"}
    be = await user.db.select_one("beauty_profiles", eq) or {}
    fp = await user.db.select_one("fashion_preferences", eq) or {}
    return build_palette(be.get("undertone"), be.get("skin_tone"), be.get("hair_colour"),
                         fp.get("favourite_colours") or [], fp.get("disliked_colours") or [])


class PhotoIn(BaseModel):
    image_path: str = Field(..., max_length=260)


@router.post("/analyze-photo")
async def analyze_photo(body: PhotoIn, user: CurrentUser = Depends(current_user)):
    """Estimate skin tone / undertone / hair colour from a photo the user chose to upload.
    Results are suggestions only; she confirms or corrects them before anything is saved."""
    await require_consent(user)
    img = vision.decode(await load_image(user, body.image_path), max_side=768)
    data = await llm.generate_json(
        "You estimate makeup-relevant colour attributes from a face photo for a beauty app. Be neutral and "
        "descriptive; never rank or judge skin colours. Consider that lighting can distort colour and say so. JSON only.",
        'Return {"skin_tone": "fair|light|medium|wheatish|olive|tan|brown|deep", "undertone": "warm|cool|neutral", '
        '"hair_colour": "", "confidence": 0.0-1.0, "lighting_note": "how lighting may have affected this estimate"}',
        images=[(vision.to_jpeg(img), "image/jpeg")], temperature=0.1,
    )
    return data if isinstance(data, dict) else {}
