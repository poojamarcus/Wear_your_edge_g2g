"""Personal colour engine.

A transparent colour-theory knowledge base: palettes are chosen from the
user's *own* confirmed undertone, depth and hair colour plus her likes and
dislikes. No skin tone is ranked above another — every profile gets a full,
equally rich palette.
"""
from __future__ import annotations

Swatch = dict[str, str]


def sw(name: str, hex_: str) -> Swatch:
    return {"name": name, "hex": hex_}


UNDERTONE_PALETTES: dict[str, dict[str, list[Swatch]]] = {
    "warm": {
        "clothing": [sw("Mustard", "#D4A017"), sw("Rust", "#B7410E"), sw("Olive", "#708238"), sw("Terracotta", "#CC664C"),
                     sw("Warm ivory", "#FFF4DE"), sw("Camel", "#C19A6B"), sw("Teal", "#00807F"), sw("Coral", "#F88379")],
        "saree": [sw("Kanjeevaram gold-maroon", "#7B1E2B"), sw("Haldi yellow", "#F5C31E"), sw("Bottle green", "#0B5345"),
                  sw("Copper", "#B87333"), sw("Peacock teal", "#016A6D")],
        "kurti": [sw("Mehendi green", "#7A8C32"), sw("Peach", "#FFC8A5"), sw("Brick red", "#A23B2A"), sw("Cream", "#FAF0D2")],
        "dupatta": [sw("Saffron", "#F4A62A"), sw("Antique gold", "#C5A25A"), sw("Moss", "#8A9A5B")],
        "lipstick": [sw("Terracotta nude", "#B5654A"), sw("Brick red", "#9E3A26"), sw("Warm coral", "#E0705A"), sw("Cinnamon", "#8B4A2B")],
        "blush": [sw("Apricot", "#F2A07B"), sw("Warm peach", "#F7B08A"), sw("Bronze", "#B0703F")],
        "eyeshadow": [sw("Copper", "#B87333"), sw("Bronze", "#A0662B"), sw("Olive shimmer", "#7D7A3A"), sw("Warm brown", "#7B4B2A")],
        "jewellery": [sw("Yellow gold", "#D4AF37"), sw("Antique gold", "#B08D57"), sw("Copper", "#B87333")],
    },
    "cool": {
        "clothing": [sw("Royal blue", "#2846C8"), sw("Emerald", "#14825A"), sw("Fuchsia", "#C21E78"), sw("Navy", "#1F2A50"),
                     sw("Lavender", "#BEAADC"), sw("Icy grey", "#D6DCE4"), sw("Plum", "#6E3264"), sw("Pure white", "#F8F8FA")],
        "saree": [sw("Rani pink", "#E61E78"), sw("Sapphire", "#0F52BA"), sw("Wine", "#641932"), sw("Silver grey", "#C0C0C8"),
                  sw("Amethyst", "#7A4FA0")],
        "kurti": [sw("Powder blue", "#B4D2E6"), sw("Berry", "#8A1E4A"), sw("Mint", "#AAE1C3"), sw("Lilac", "#C8A2C8")],
        "dupatta": [sw("Silver", "#C0C0C8"), sw("Rose pink", "#E8A0B4"), sw("Ice blue", "#CFE6F2")],
        "lipstick": [sw("Rose nude", "#B4787D"), sw("Berry", "#8A1E4A"), sw("Blue-red", "#B0182E"), sw("Mauve", "#A0707F")],
        "blush": [sw("Cool pink", "#E8A0B0"), sw("Rose", "#D58A94"), sw("Berry flush", "#B5536B")],
        "eyeshadow": [sw("Taupe", "#8B8078"), sw("Plum", "#6E3264"), sw("Silver", "#C0C0C8"), sw("Navy", "#1F2A50")],
        "jewellery": [sw("Silver", "#C0C0C8"), sw("White gold", "#E8E4D8"), sw("Platinum", "#D9D9D6")],
    },
    "neutral": {
        "clothing": [sw("Dusty rose", "#C88C91"), sw("Jade", "#00A86B"), sw("Soft teal", "#4F9A94"), sw("Taupe", "#8B8078"),
                     sw("Off-white", "#F0EADC"), sw("Muted navy", "#3A4A6B"), sw("Sage", "#A0B496"), sw("Soft plum", "#8E5A7A")],
        "saree": [sw("Onion pink", "#D99A9E"), sw("Peacock blue", "#00788C"), sw("Maroon", "#6E1423"), sw("Champagne", "#E8D3B0"),
                  sw("Forest green", "#2E6B3A")],
        "kurti": [sw("Blush", "#F0C8C8"), sw("Grey-green", "#8DA399"), sw("Soft yellow", "#F2DC8C"), sw("Denim blue", "#5B7DB1")],
        "dupatta": [sw("Champagne", "#E8D3B0"), sw("Rose gold", "#B76E79"), sw("Mint", "#AAE1C3")],
        "lipstick": [sw("Rosewood", "#9E5B5B"), sw("Mauve nude", "#A9767A"), sw("Soft red", "#B53A3A"), sw("Pink-brown", "#A0685F")],
        "blush": [sw("Soft rose", "#E3A3A3"), sw("Peach-pink", "#F0A898"), sw("Mauve", "#C68A92")],
        "eyeshadow": [sw("Champagne", "#E8D3B0"), sw("Mauve", "#A0707F"), sw("Soft brown", "#8A6A55"), sw("Rose gold", "#B76E79")],
        "jewellery": [sw("Rose gold", "#B76E79"), sw("Gold", "#D4AF37"), sw("Silver", "#C0C0C8")],
    },
}

DEPTH_ACCENTS = {
    "fair": [sw("Soft pastel peach", "#FAD6C4")], "light": [sw("Blush", "#F0C8C8")],
    "medium": [sw("Jewel emerald", "#14825A")], "wheatish": [sw("Marigold", "#F4A62A")],
    "olive": [sw("Deep teal", "#015F5F")], "tan": [sw("Cobalt", "#0047AB")],
    "brown": [sw("Fuchsia", "#C21E78")], "deep": [sw("Bright saffron", "#FF9933")],
}


def build_palette(undertone: str | None, skin_tone: str | None, hair_colour: str | None,
                  favourites: list[str], dislikes: list[str]) -> dict:
    ut = (undertone or "neutral").lower()
    base = UNDERTONE_PALETTES.get(ut) or UNDERTONE_PALETTES["neutral"]
    dis = [d.lower() for d in dislikes or []]
    fav = [f.lower() for f in favourites or []]

    def keep(s: Swatch) -> bool:
        return not any(d and d in s["name"].lower() for d in dis)

    out: dict[str, list[dict]] = {}
    for cat, swatches in base.items():
        out[cat] = [{**s, "favourite": any(f and f in s["name"].lower() for f in fav)} for s in swatches if keep(s)]
    accent = DEPTH_ACCENTS.get((skin_tone or "").lower())
    if accent:
        out["clothing"] += [{**a, "favourite": False} for a in accent if keep(a)]
    notes = [
        "These palettes are a starting point from colour theory — wear any colour you love.",
        "Camera lighting changes how skin looks, so confirm or correct your undertone manually.",
    ]
    if undertone is None:
        notes.insert(0, "Undertone not set yet, so a balanced neutral palette is shown.")
    if hair_colour:
        notes.append(f"Hair colour noted ({hair_colour}); hair accessories in your jewellery metals will tie the look together.")
    if dis:
        notes.append("Colours you dislike have been removed.")
    return {"undertone_used": ut if ut in UNDERTONE_PALETTES else "neutral", "palettes": out, "notes": notes}
