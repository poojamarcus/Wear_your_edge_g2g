"""Priority 1: the user's explicit dressing standards, enforced in code.

The LLM is told these rules, but we never trust it blindly: every generated
piece is normalised and checked here, and wardrobe items that break a rule
are withheld from the model's context. Only *user-selected* settings create
rules — nothing is inferred from religion, culture, location or appearance.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any

from .vocab import AVOIDS, BODY_ROLES, LENGTH_RANK, LENGTHS, NECKLINES, PREFERS, SLEEVES, labels

ALL_SLEEVES = ["full", "three_quarter", "half", "short", "cap", "sleeveless"]
SLEEVE_RANK = {s: i for i, s in enumerate(ALL_SLEEVES)}

# ---------------- normalisation of free text from AI / user ----------------
_SLEEVE_PATTERNS = [
    (r"sleeveless|strapless|spaghetti|halter|tube|off[- ]?shoulder|cold[- ]?shoulder|tank", "sleeveless"),
    (r"cap sleeve", "cap"),
    (r"three[- ]?quarter|3/4|elbow[- ]length", "three_quarter"),
    (r"full|long sleeve|wrist", "full"),
    (r"half|elbow", "half"),
    (r"short", "short"),
]
_NECK_PATTERNS = [
    (r"plung|deep[- ]?v|deep neck|low[- ]cut|sweetheart", "deep"),
    (r"high|mandarin|turtle|polo|chinese collar|band collar", "high"),
    (r"collar|shirt", "collar"),
    (r"boat|bateau", "boat"),
    (r"square", "square"),
    (r"\bv\b|v[- ]neck", "v_neck"),
    (r"round|crew|jewel", "round"),
]
_LENGTH_PATTERNS = [
    (r"\bmini\b|micro|very short", "mini"),
    (r"above[- ]the[- ]knee|above[- ]knee|thigh", "above_knee"),
    (r"knee", "knee"),
    (r"midi|mid[- ]calf|calf|tea", "midi"),
    (r"ankle", "ankle"),
    (r"floor|full[- ]length|maxi|full", "full_length"),
]

SHEER_WORDS = r"\b(sheer|see[- ]through|transparent|mesh|illusion)\b"
BACKLESS_WORDS = r"\b(backless|open[- ]back|deep back|low back|cut[- ]?out back)\b"
BODYCON_WORDS = r"\b(bodycon|body[- ]hugging|figure[- ]hugging|skin[- ]tight|tight[- ]fitting|second[- ]skin)\b"
SHOULDER_WORDS = r"\b(off[- ]?shoulder|cold[- ]?shoulder|one[- ]shoulder|strapless|spaghetti|halter)\b"


def _match(text: str | None, patterns) -> str | None:
    if not text:
        return None
    t = text.lower()
    for pat, val in patterns:
        if re.search(pat, t):
            return val
    return None


def norm_sleeve(v: str | None) -> str | None:
    return v if v in SLEEVE_RANK else _match(v, _SLEEVE_PATTERNS)


def norm_neck(v: str | None) -> str | None:
    return v if v in NECKLINES else _match(v, _NECK_PATTERNS)


def norm_length(v: str | None) -> str | None:
    return v if v in LENGTH_RANK else _match(v, _LENGTH_PATTERNS)


# ---------------- constraints ----------------
@dataclass
class Constraints:
    allowed_sleeves: set[str] | None = None  # None = no rule
    allowed_necklines: set[str] | None = None
    v_neck_note: str | None = None
    max_length_rank: int | None = None  # garments shorter than this are excluded
    custom_length: str | None = None
    no_sleeveless: bool = False
    no_deep_neck: bool = False
    no_backless: bool = False
    no_body_hugging: bool = False
    no_sheer: bool = False
    covered_shoulders: bool = False
    covered_legs: bool = False
    soft_prefs: list[str] = field(default_factory=list)
    fits: list[str] = field(default_factory=list)
    custom_text: str | None = None
    memory_restrictions: list[str] = field(default_factory=list)

    @classmethod
    def from_profile(cls, coverage: dict | None, memories: list[dict] | None = None) -> "Constraints":
        c = cls()
        cov = coverage or {}
        sleeves = [s for s in cov.get("sleeves") or [] if s in SLEEVES]
        if sleeves and "no_preference" not in sleeves:
            c.allowed_sleeves = set(sleeves)
        necks = [n for n in cov.get("necklines") or [] if n in NECKLINES]
        if necks and "no_preference" not in necks and "other" not in necks:
            c.allowed_necklines = set(necks) | {"high"}  # a higher neckline is never less coverage
        c.v_neck_note = cov.get("v_neck_coverage")
        lengths = [l for l in cov.get("lengths") or [] if l in LENGTH_RANK]
        if lengths and "no_preference" not in (cov.get("lengths") or []):
            c.max_length_rank = max(LENGTH_RANK[l] for l in lengths)
        c.custom_length = cov.get("custom_length")
        avoids = set(cov.get("avoids") or [])
        prefers = set(cov.get("prefers") or [])
        c.no_sleeveless = "sleeveless" in avoids
        c.no_deep_neck = "deep_necklines" in avoids or "higher_necklines" in prefers
        c.no_backless = "backless" in avoids
        c.no_body_hugging = "body_hugging" in avoids
        c.no_sheer = "non_transparent" in prefers
        c.covered_shoulders = "covered_shoulders" in prefers
        c.covered_legs = "covered_legs" in prefers
        if "short_dresses" in avoids:
            c.max_length_rank = min(c.max_length_rank if c.max_length_rank is not None else 3, 3)
        if c.covered_legs:
            c.max_length_rank = min(c.max_length_rank if c.max_length_rank is not None else 1, 1)
        c.soft_prefs = labels([p for p in prefers if p in ("dupatta_or_shawl", "layered", "loose_fitting")], PREFERS)
        c.fits = cov.get("fits") or []
        c.custom_text = cov.get("custom_preferences")
        c.memory_restrictions = [m["statement"] for m in memories or [] if m.get("kind") == "restriction"]
        return c

    # ---------- human/LLM readable rules ----------
    def describe(self) -> list[str]:
        r: list[str] = []
        if self.allowed_sleeves:
            r.append("Sleeves on tops, blouses, kurtis and dresses must be one of: "
                     + ", ".join(labels(sorted(self.allowed_sleeves), SLEEVES)) + ".")
        if self.no_sleeveless or self.covered_shoulders:
            r.append("Never suggest sleeveless, strapless, halter, off-shoulder or cold-shoulder garments.")
        if self.allowed_necklines:
            r.append("Necklines must be one of: " + ", ".join(labels(sorted(self.allowed_necklines), NECKLINES)) + ".")
        if self.v_neck_note:
            r.append(f"V-necks only with this coverage: {self.v_neck_note}.")
        if self.no_deep_neck:
            r.append("No deep, plunging or low-cut necklines.")
        if self.max_length_rank is not None:
            allowed = [k for k, v in LENGTH_RANK.items() if v <= self.max_length_rank]
            r.append("Dresses and skirts must be at least as long as: "
                     + labels([allowed[-1]], LENGTHS)[0] + " (allowed: " + ", ".join(allowed) + ").")
        if self.covered_legs:
            r.append("Legs must be covered: full-length bottoms only; no shorts or capris.")
        if self.custom_length:
            r.append(f"User's own length requirement: {self.custom_length}.")
        if self.no_backless:
            r.append("No backless, open-back or deep-back designs (including blouses).")
        if self.no_body_hugging:
            r.append("No bodycon, skin-tight or body-hugging garments.")
        if self.no_sheer:
            r.append("Main garments must be opaque — no sheer or see-through fabric unless fully lined.")
        if self.custom_text:
            r.append(f"User's own words about what she is comfortable wearing: \"{self.custom_text}\".")
        for m in self.memory_restrictions:
            r.append(f"Saved restriction: {m}")
        return r

    # ---------- validation ----------
    def check_piece(self, piece: dict[str, Any]) -> list[str]:
        """Return a list of rule violations for one garment piece."""
        role = (piece.get("role") or "").lower()
        text = " ".join(str(piece.get(k) or "") for k in ("description", "sleeve", "neckline", "length", "fit", "fabric"))
        problems: list[str] = []
        body = role in BODY_ROLES or role == ""
        if body:
            sleeve = norm_sleeve(piece.get("sleeve"))
            if sleeve is None and norm_sleeve(piece.get("description")) == "sleeveless":
                sleeve = "sleeveless"
            shoulder_bare = bool(re.search(SHOULDER_WORDS, text.lower()))
            if (self.no_sleeveless or self.covered_shoulders) and (sleeve == "sleeveless" or shoulder_bare):
                problems.append("sleeveless / bare-shoulder design")
            if self.allowed_sleeves and sleeve and sleeve not in self.allowed_sleeves and role != "saree":
                # A longer sleeve than the shortest allowed is always acceptable
                shortest = max(SLEEVE_RANK.get(s, 0) for s in self.allowed_sleeves if s in SLEEVE_RANK)
                if SLEEVE_RANK.get(sleeve, 0) > shortest:
                    problems.append(f"sleeve '{piece.get('sleeve')}' is shorter than allowed")
            neck = norm_neck(piece.get("neckline"))
            deep = neck == "deep" or bool(re.search(r"plung|deep[- ]?(v|neck)|low[- ]cut", text.lower()))
            if self.no_deep_neck and deep:
                problems.append("deep neckline")
            if self.allowed_necklines and neck and neck not in self.allowed_necklines and neck != "deep":
                problems.append(f"neckline '{piece.get('neckline')}' not in allowed necklines")
            if self.allowed_necklines and deep and "v_neck" not in self.allowed_necklines:
                problems.append("deep neckline")
            if self.no_sheer and re.search(SHEER_WORDS, text.lower()) and "lined" not in text.lower():
                problems.append("sheer fabric")
        if self.no_backless and re.search(BACKLESS_WORDS, text.lower()):
            problems.append("backless design")
        if self.no_body_hugging and (re.search(BODYCON_WORDS, text.lower()) or norm_fit_tight(piece.get("fit"))):
            problems.append("body-hugging fit")
        if self.max_length_rank is not None and role in ("one_piece", "bottom"):
            length = norm_length(piece.get("length"))
            is_skirtlike = role == "one_piece" or re.search(r"skirt|dress|shorts|skort|capri", text.lower())
            if is_skirtlike and length in LENGTH_RANK and LENGTH_RANK[length] > self.max_length_rank:
                problems.append(f"length '{piece.get('length')}' is shorter than allowed")
        if self.covered_legs and role == "bottom" and re.search(r"\bshorts\b|capri|culotte", text.lower()):
            problems.append("legs not covered")
        return sorted(set(problems))

    def check_look(self, look: dict[str, Any]) -> list[str]:
        out: list[str] = []
        for p in (look.get("outfit") or {}).get("pieces") or []:
            for v in self.check_piece(p):
                out.append(f"{p.get('description') or p.get('role')}: {v}")
        return out

    def check_wardrobe_item(self, item: dict[str, Any]) -> list[str]:
        if item.get("kind") not in (None, "clothing"):
            return []
        cat = (item.get("category") or "").lower()
        role = "bottom" if re.search(r"jean|trouser|palazzo|skirt|legging|churidar|pant|shorts", cat) else (
            "one_piece" if re.search(r"dress|gown|anarkali|lehenga|jumpsuit", cat) else (
                "dupatta" if "dupatta" in cat or "shawl" in cat else (
                    "layer" if re.search(r"jacket|blazer|cardigan|shrug", cat) else (
                        "saree" if "saree" in cat else "top"))))
        piece = {
            "role": role, "description": f"{item.get('name') or ''} {item.get('design') or ''} {cat}",
            "sleeve": item.get("sleeve_type"), "neckline": item.get("neckline"),
            "length": item.get("length"), "fit": item.get("fit"), "fabric": item.get("fabric"),
        }
        return self.check_piece(piece)


def norm_fit_tight(v: str | None) -> bool:
    return bool(v and re.search(r"bodycon|skin[- ]?tight|body[- ]hugging|tight", v.lower()))
