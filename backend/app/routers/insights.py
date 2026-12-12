"""Wardrobe Intelligence — computed from real data (no AI)."""
from __future__ import annotations

import re
from collections import Counter
from datetime import date, timedelta

from fastapi import APIRouter, Depends

from ..auth import CurrentUser, current_user
from ..engine.context import load_context

router = APIRouter(prefix="/api/insights", tags=["insights"])

TOP = r"top|shirt|blouse|kurti|kurta(?! set)|tunic|t-shirt|sweater"
BOTTOM = r"jean|trouser|palazzo|churidar|legging|skirt|pant|salwar(?! suit)|dhoti"
ONE_PIECE = r"dress|gown|saree|sari|anarkali|lehenga|salwar suit|kurta set|co-ord|jumpsuit"

INDIAN_STYLES = {"traditional_indian", "ethnic", "indo_western", "fusion"}
WESTERN_STYLES = {"western", "formal", "contemporary", "minimalist"}
NEUTRALS = r"white|off-white|ivory|cream|beige|black|grey|navy|camel|brown|charcoal|gold|silver"


def _has(items, cat_pat: str, colour_pat: str | None = None, kind: str | None = None) -> bool:
    for w in items:
        if kind and w.get("kind") != kind:
            continue
        if re.search(cat_pat, (w.get("category") or "").lower()) and (
            colour_pat is None or re.search(colour_pat, (w.get("colour") or "").lower())
        ):
            return True
    return False


def wardrobe_gaps(items: list[dict], styles: list[str]) -> list[dict]:
    checks: list[tuple[str, bool, str]] = [
        ("Comfortable everyday footwear", _has(items, r"flat|sandal|sneaker|jutti|kolhapuri|shoe|slipper", kind="footwear"),
         "Pairs with almost every outfit."),
        ("Neutral handbag or tote", _has(items, r"bag|tote|clutch|sling", NEUTRALS), "Works across occasions."),
        ("Everyday earrings", _has(items, r"earring|stud|jhumka"), "Finishes simple looks."),
    ]
    st = set(styles)
    if st & INDIAN_STYLES or not st:
        checks += [
            ("Neutral or contrast dupatta", _has(items, r"dupatta|stole|shawl"), "Re-styles plain kurtis and suits."),
            ("Neutral ethnic bottoms (white/beige palazzo or churidar)", _has(items, r"palazzo|churidar|salwar|legging", NEUTRALS),
             "Pairs with most kurtis."),
            ("Everyday kurtis", _has(items, r"kurti|kurta"), "Core of Indian daily wear."),
            ("Ethnic footwear", _has(items, r"jutti|mojari|kolhapuri|ethnic", kind="footwear"), "For festive and traditional looks."),
        ]
    if st & WESTERN_STYLES:
        checks += [
            ("Well-fitting neutral trousers", _has(items, r"trouser|pant", NEUTRALS), "Base for office and formal looks."),
            ("Neutral shirt or blouse", _has(items, r"shirt|blouse", NEUTRALS), "Pairs with trousers, jeans and skirts."),
            ("A layer (blazer, cardigan or jacket)", _has(items, r"blazer|cardigan|jacket|shrug"), "Adds coverage and polish."),
        ]
    return [{"item": name, "why": why} for name, ok, why in checks if not ok]


def combination_count(items: list[dict]) -> dict:
    clothing = [w for w in items if w.get("kind") == "clothing"]
    tops = [w for w in clothing if re.search(TOP, (w.get("category") or "").lower())]
    bottoms = [w for w in clothing if re.search(BOTTOM, (w.get("category") or "").lower())]
    singles = [w for w in clothing if re.search(ONE_PIECE, (w.get("category") or "").lower())]
    return {"tops": len(tops), "bottoms": len(bottoms), "one_pieces": len(singles),
            "outfit_bases": len(tops) * len(bottoms) + len(singles)}


@router.get("")
async def insights(user: CurrentUser = Depends(current_user)):
    ctx = await load_context(user.db, user.id, require_ready=False)
    eq = {"user_id": f"eq.{user.id}"}
    full = await user.db.select("wardrobe_items", {**eq, "select": "id,kind,category,name,colour,times_worn,"
                                                   "purchase_price,last_worn_at,created_at,image_path"})
    saved = await user.db.select("saved_looks", {**eq, "select": "id"})
    shopping = await user.db.select("shopping_recommendations", {**eq, "status": "eq.open", "order": "matches_count.desc"})
    since = (date.today() - timedelta(days=30)).isoformat()
    recent = await user.db.select("wear_log", {**eq, "worn_on": f"gte.{since}", "select": "wardrobe_item_id"})

    by_kind = Counter(w["kind"] for w in full)
    by_cat = Counter((w.get("category") or "other").lower() for w in full)
    colours = Counter((w.get("colour") or "").lower() for w in full if w.get("colour"))
    worn = sorted([w for w in full if w["times_worn"] > 0], key=lambda w: -w["times_worn"])
    least = sorted(full, key=lambda w: (w["times_worn"], w.get("last_worn_at") or "", w["created_at"]))
    cpw = []
    for w in full:
        if w.get("purchase_price"):
            cpw.append({**w, "cost_per_wear": round(float(w["purchase_price"]) / max(w["times_worn"], 1), 2)})
    cpw.sort(key=lambda w: -w["cost_per_wear"])
    return {
        "total_items": len(full),
        "by_kind": dict(by_kind),
        "by_category": dict(by_cat.most_common()),
        "most_worn": worn[:5],
        "least_used": least[:5],
        "never_worn_count": sum(1 for w in full if w["times_worn"] == 0),
        "cost_per_wear": cpw[:8],
        "top_colours": [{"colour": c, "count": n} for c, n in colours.most_common(8)],
        "combinations": combination_count(ctx.usable_wardrobe),
        "restricted_items": len(ctx.restricted_items),
        "gaps": wardrobe_gaps(ctx.usable_wardrobe, ctx.identity.get("styles") or []),
        "saved_outfits": len(saved),
        "wears_last_30_days": len(recent),
        "shopping_priorities": shopping[:5],
    }
