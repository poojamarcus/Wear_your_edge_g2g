from __future__ import annotations

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from ..ai import llm
from ..auth import CurrentUser, current_user
from ..engine import vision
from .common import load_image, require_consent

router = APIRouter(prefix="/api/wardrobe", tags=["wardrobe"])

CLASSIFY_SYSTEM = """You are a fashion image classifier for an Indian-first wardrobe app.
Describe only what is visible in the photo. If something cannot be identified (e.g. fabric), use null.
Do not comment on any person in the photo. Reply with JSON only."""

CLASSIFY_PROMPT = """Classify the single main item in this photo. Return JSON:
{
 "kind": "clothing|footwear|accessory|makeup",
 "category": one of [top, shirt, blouse, kurti, kurta set, salwar suit, anarkali, saree, lehenga, dress, gown, jeans,
   trousers, palazzo, churidar, leggings, skirt, ethnic skirt, dupatta, shawl, jacket, ethnic jacket, blazer, cardigan,
   co-ord set, flats, sandals, heels, sneakers, juttis, kolhapuris, shoes, slippers, earrings, necklace, bangles,
   bracelet, ring, watch, handbag, clutch, tote, hair accessory, belt, scarf, lipstick, foundation, eyeshadow,
   kajal/eyeliner, blush, other makeup, other],
 "name": "short descriptive name, e.g. 'Navy block-print cotton kurti'",
 "colour": "main colour name", "pattern": "solid|printed|block print|floral|checked|striped|embroidered|zari|bandhani|ikat|other|null",
 "fabric": "best guess or null", "design": "notable design details or null",
 "sleeve_type": "full|three_quarter|half|short|cap|sleeveless|null",
 "neckline": "high|round|boat|collar|v_neck|square|other|null",
 "length": "full_length|ankle|midi|knee|above_knee|hip|thigh|waist|null",
 "fit": "relaxed|regular|slightly_fitted|oversized|loose|null",
 "style": "traditional_indian|western|indo_western|formal|casual|ethnic|contemporary|fusion|null",
 "occasions": ["college","office","daily-wear","wedding","festival","temple-visit","casual-outing","evening-party",...],
 "confidence": 0.0-1.0
}"""


class AnalyzeIn(BaseModel):
    image_path: str = Field(..., max_length=260)


@router.post("/analyze")
async def analyze(body: AnalyzeIn, user: CurrentUser = Depends(current_user)):
    """OpenCV colour extraction + AI classification. The user reviews and corrects
    every field before the item is saved."""
    await require_consent(user)
    data = await load_image(user, body.image_path)
    img = vision.decode(data, max_side=768)
    colours = vision.dominant_colours(img)
    attrs = await llm.generate_json(CLASSIFY_SYSTEM, CLASSIFY_PROMPT, images=[(vision.to_jpeg(img), "image/jpeg")],
                                    temperature=0.1)
    if not isinstance(attrs, dict):
        attrs = {}
    return {"attributes": attrs, "colours": colours, "model": llm.model_name()}


@router.post("/colours")
async def colours_only(body: AnalyzeIn, user: CurrentUser = Depends(current_user)):
    """Local OpenCV colour extraction only (no external AI)."""
    await require_consent(user)
    img = vision.decode(await load_image(user, body.image_path))
    return {"colours": vision.dominant_colours(img)}
