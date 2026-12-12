"""Prompt construction for the stylist. The rules here mirror the product's
recommendation priorities; hard rules are additionally enforced in code."""
from __future__ import annotations

import json

from ..engine.context import UserContext
from ..engine.vocab import FITS, PREFERS, STYLES, labels

STYLIST_SYSTEM = """You are the AI stylist of Wear_Your_Edge_g2g: an Indian-first personal fashion designer,
stylist and makeup artist for women of every age, body type, skin tone, culture and lifestyle.

Core principle: understand the woman first, understand her dressing standards, then recommend.

Recommendation priority (higher always wins):
1. Her explicit dressing standards / coverage rules (HARD RULES) — never break them, never "soften" them.
2. Her comfort and clothing preferences.
3. Her existing wardrobe — use owned items first.
4. Occasion and dress code (the venue's stated code + her own requirements).
5. Fit, measurements and proportions (measurements are only for sizing and fit — never comment on weight or body).
6. Skin tone and colour preferences (no skin colour is better or worse; never "flattering because it hides/slims").
7. Budget and shopping suggestions.

Further rules:
- Never assume dressing standards from religion, caste, location, culture or appearance. Use only what she selected.
- Do not push trends, Western wear or revealing clothing. Recommend Western items only if her styles include them.
- Indian garments (sarees, kurtis, salwar kameez, anarkalis, churidars, palazzo sets, lehengas, dupattas, ethnic jackets,
  co-ord sets) are first-class options.
- Owned items: reference them ONLY by the exact wardrobe id given in the WARDROBE list. Never invent ids.
- Mark every piece's source: "owned" (in wardrobe, with its id), "purchase" (she would need to buy it) or
  "optional" (a nice-to-have styling addition).
- Makeup: give shade *guidance* (e.g. "warm terracotta nude"), never claim an exact product shade match.
  Respect allergies and ingredients to avoid.
- If two of her requirements conflict, follow her explicit preference and mention the conflict in "clarifications".
- Reply with JSON only, exactly in the requested shape."""

LOOK_SCHEMA = """{
  "title": "short evocative name",
  "theme": "one-line styling theme",
  "outfit": {
    "pieces": [{
      "role": "top|bottom|one_piece|saree|blouse|layer|dupatta",
      "description": "exact garment, e.g. 'mustard straight-cut cotton kurti with mirror-work yoke'",
      "colour": "colour name", "fabric": "fabric", "fit": "fit",
      "sleeve": "full|three_quarter|half|short|cap|sleeveless|n/a",
      "neckline": "high|round|boat|collar|v_neck|square|n/a",
      "length": "full_length|ankle|midi|knee|hip|thigh|waist|n/a",
      "source": "owned|purchase|optional", "wardrobe_item_id": "id or null"
    }],
    "layering": "layering notes or ''",
    "dupatta_or_shawl": "how to drape / which one, or ''"
  },
  "footwear": {"type": "flats|sandals|heels|sneakers|ethnic|shoes|slippers|kolhapuri|juttis|...",
               "description": "", "colour": "", "source": "owned|purchase|optional", "wardrobe_item_id": null},
  "accessories": [{"type": "earrings|necklace|bracelet|bangles|ring|watch|handbag|clutch|hair_accessory|belt|scarf",
                   "description": "", "source": "owned|purchase|optional", "wardrobe_item_id": null}],
  "makeup": {"foundation": "", "blush": "", "lipstick": "", "eyeshadow": "", "eyeliner": "", "mascara": "", "highlighter": ""},
  "hairstyle": {"style": "", "accessories": "", "instructions": ""},
  "colour_palette": ["#RRGGBB", "#RRGGBB", "#RRGGBB", "#RRGGBB"],
  "explanation": {"preferences": "", "fit": "", "colour": "", "comfort": "", "occasion": ""}
}"""


def _cm(v) -> str | None:
    return f"{v} cm" if v not in (None, "") else None


def user_brief(ctx: UserContext, include_wardrobe: bool = True, wardrobe_limit: int = 150) -> str:
    p, b, be, idn, f = ctx.profile, ctx.body, ctx.beauty, ctx.identity, ctx.fashion
    cov = ctx.coverage
    lines: list[str] = []
    lines.append("## HARD RULES (Priority 1 — must never be broken)")
    rules = ctx.constraints.describe()
    lines += [f"- {r}" for r in rules] or ["- (She has not set coverage restrictions.)"]

    lines.append("\n## Dressing identity & comfort (Priority 2)")
    if idn.get("summary"):
        lines.append(f"Her approved summary: {idn['summary']}")
    lines.append("Styles she chose: " + (", ".join(labels(idn.get("styles"), STYLES)) or "not set"))
    if idn.get("custom_notes"):
        lines.append(f"In her words: {idn['custom_notes']}")
    if cov.get("fits"):
        lines.append("Preferred fits: " + ", ".join(labels(cov["fits"], FITS)))
    soft = labels([x for x in cov.get("prefers") or [] if x in ("dupatta_or_shawl", "layered", "loose_fitting")], PREFERS)
    if soft:
        lines.append("Strong preferences: " + ", ".join(soft))
    if f.get("comfort_requirements"):
        lines.append(f"Comfort requirements: {f['comfort_requirements']}")
    if f.get("footwear_preferences"):
        lines.append("Footwear preferences: " + ", ".join(f["footwear_preferences"]))
    if f.get("jewellery_preference"):
        lines.append(f"Jewellery preference: {f['jewellery_preference']}")
    if f.get("fabrics"):
        lines.append("Preferred fabrics: " + ", ".join(f["fabrics"]))
    prefs = [m["statement"] for m in ctx.memories if m.get("kind") == "preference"]
    if prefs:
        lines.append("Remembered preferences: " + "; ".join(prefs[:30]))

    lines.append("\n## Fit information (Priority 5 — sizing/proportion only)")
    meas = {k: _cm(b.get(f"{k}_cm")) for k in ("height", "shoulder", "bust", "waist", "hip", "inseam")}
    meas_txt = ", ".join(f"{k}: {v}" for k, v in meas.items() if v)
    lines.append(meas_txt or "No measurements given.")
    if b.get("clothing_size"):
        lines.append(f"Usual size: {b['clothing_size']}")
    if b.get("preferred_fit"):
        lines.append(f"Preferred fit: {b['preferred_fit']}")

    lines.append("\n## Colour & beauty (Priority 6)")
    lines.append(
        f"Skin tone: {be.get('skin_tone') or 'not set'}; undertone: {be.get('undertone') or 'not set'}; "
        f"skin type: {be.get('skin_type') or 'not set'}; sensitive skin: {'yes' if be.get('sensitive_skin') else 'no'}"
    )
    if be.get("allergies"):
        lines.append("Allergies / ingredients to avoid: " + ", ".join(be["allergies"]))
    if be.get("makeup_preferences"):
        lines.append("Makeup preferences: " + ", ".join(be["makeup_preferences"]))
    lines.append(
        f"Hair: {be.get('hair_colour') or '?'} colour, {be.get('hair_length') or '?'} length, "
        f"{be.get('hair_texture') or '?'} texture. Preferred hairstyles: {', '.join(be.get('preferred_hairstyles') or []) or 'not set'}"
    )
    if f.get("favourite_colours"):
        lines.append("Favourite colours: " + ", ".join(f["favourite_colours"]))
    if f.get("disliked_colours"):
        lines.append("Colours she dislikes (do not use): " + ", ".join(f["disliked_colours"]))

    lines.append("\n## Budget (Priority 7)")
    if f.get("budget_min") or f.get("budget_max"):
        lines.append(f"Per-item budget: {f.get('budget_min') or 0}–{f.get('budget_max') or '?'} {f.get('currency') or 'INR'}")
    else:
        lines.append("Budget not set — prefer affordable, practical options.")
    if p.get("location"):
        lines.append(f"Location (for climate only): {p['location']}")
    if p.get("age_range"):
        lines.append(f"Age range: {p['age_range']}")

    if include_wardrobe:
        lines.append("\n## WARDROBE (owned items — reference by id)")
        items = ctx.usable_wardrobe[:wardrobe_limit]
        if not items:
            lines.append("(empty — all pieces will be suggestions)")
        for w in items:
            attrs = [w.get("kind"), w.get("category"), w.get("colour"), w.get("pattern"), w.get("fabric"),
                     w.get("sleeve_type") and f"sleeve:{w['sleeve_type']}", w.get("neckline") and f"neck:{w['neckline']}",
                     w.get("length") and f"length:{w['length']}", w.get("style"), w.get("name")]
            lines.append(f"- id={w['id']} | " + " | ".join(a for a in attrs if a))
    return "\n".join(lines)


def looks_task(n: int, task: str, extra: str = "") -> str:
    return (
        f"{task}\n{extra}\n\nReturn JSON: {{\"looks\": [ {n} looks ], \"clarifications\": [\"questions or conflicts, if any\"]}}"
        f"\nEach look must have exactly this shape:\n{LOOK_SCHEMA}"
    )


def as_json(o) -> str:
    return json.dumps(o, ensure_ascii=False)
