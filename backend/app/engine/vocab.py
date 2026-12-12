"""Canonical option values shared with the frontend (src/lib/options.ts)."""

STYLES = {
    "traditional_indian": "Traditional Indian", "western": "Western", "indo_western": "Indo-Western",
    "formal": "Formal", "casual": "Casual", "minimalist": "Minimalist", "elegant": "Elegant",
    "ethnic": "Ethnic", "contemporary": "Contemporary", "fusion": "Fusion fashion",
}
SLEEVES = {
    "full": "Full sleeves", "three_quarter": "Three-quarter sleeves", "half": "Half sleeves",
    "short": "Short sleeves", "sleeveless": "Sleeveless", "no_preference": "No preference",
}
NECKLINES = {
    "high": "High neckline", "round": "Round neck", "boat": "Boat neck", "collar": "Collar neck",
    "v_neck": "V-neck (with my coverage note)", "square": "Square neck", "other": "Other",
    "no_preference": "No preference",
}
LENGTHS = {
    "full_length": "Full-length", "ankle": "Ankle-length", "midi": "Midi", "knee": "Knee-length",
    "custom": "My own preferred length", "no_preference": "No preference",
}
FITS = {
    "relaxed": "Relaxed", "regular": "Regular", "slightly_fitted": "Slightly fitted",
    "oversized": "Oversized", "loose": "Loose and comfortable",
}
PREFERS = {
    "dupatta_or_shawl": "Prefer dupatta or shawl", "layered": "Prefer layered outfits",
    "higher_necklines": "Prefer higher necklines", "covered_shoulders": "Prefer covered shoulders",
    "covered_legs": "Prefer covered legs", "loose_fitting": "Prefer loose-fitting clothing",
    "non_transparent": "Prefer non-transparent fabrics",
}
AVOIDS = {
    "body_hugging": "Avoid body-hugging clothing", "backless": "Avoid backless outfits",
    "deep_necklines": "Avoid deep necklines", "short_dresses": "Avoid short dresses",
    "sleeveless": "Avoid sleeveless clothing",
}

# garment-length ranking: longer = lower number
LENGTH_RANK = {"full_length": 0, "ankle": 1, "midi": 2, "knee": 3, "above_knee": 4, "mini": 5}

PIECE_ROLES = ("top", "bottom", "one_piece", "saree", "blouse", "layer", "dupatta")
# roles whose sleeve/neckline/opacity matter for coverage
BODY_ROLES = {"top", "one_piece", "blouse", "saree"}


def labels(values, table) -> list[str]:
    return [table.get(v, v) for v in values or []]
