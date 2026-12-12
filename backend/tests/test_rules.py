from app.engine.colour import build_palette
from app.engine.context import UserContext
from app.engine.looks import normalise_look
from app.engine.rules import Constraints

COVERAGE = {
    "sleeves": ["full", "three_quarter"],
    "necklines": ["high", "round", "boat"],
    "lengths": ["full_length", "ankle"],
    "fits": ["relaxed"],
    "prefers": ["dupatta_or_shawl", "non_transparent", "covered_shoulders"],
    "avoids": ["backless", "deep_necklines", "body_hugging", "sleeveless", "short_dresses"],
}


def piece(**kw):
    base = {"role": "top", "description": "cotton kurti", "sleeve": "full", "neckline": "round", "length": "hip", "fit": "relaxed"}
    base.update(kw)
    return base


def test_compliant_piece_passes():
    c = Constraints.from_profile(COVERAGE)
    assert c.check_piece(piece()) == []
    assert c.check_piece(piece(sleeve="three_quarter")) == []


def test_shorter_sleeve_rejected_longer_ok():
    c = Constraints.from_profile(COVERAGE)
    assert c.check_piece(piece(sleeve="half"))
    assert c.check_piece(piece(sleeve="sleeveless"))
    c2 = Constraints.from_profile({"sleeves": ["half"]})
    assert c2.check_piece(piece(sleeve="full")) == []


def test_sleeveless_detected_from_description():
    c = Constraints.from_profile(COVERAGE)
    assert c.check_piece(piece(sleeve=None, description="off-shoulder georgette top"))
    # "short kurti" must not be mistaken for short sleeves
    assert c.check_piece(piece(sleeve=None, description="short kurti")) == []


def test_necklines_backless_sheer_bodycon():
    c = Constraints.from_profile(COVERAGE)
    assert c.check_piece(piece(neckline="deep plunging V"))
    assert c.check_piece(piece(neckline="square"))
    assert c.check_piece(piece(description="blouse with open-back tie", role="blouse"))
    assert c.check_piece(piece(description="sheer organza top"))
    assert c.check_piece(piece(description="sheer organza top, fully lined")) == []
    assert c.check_piece(piece(fit="bodycon"))


def test_sheer_dupatta_allowed():
    c = Constraints.from_profile(COVERAGE)
    assert c.check_piece({"role": "dupatta", "description": "sheer organza dupatta"}) == []


def test_length_rules():
    c = Constraints.from_profile(COVERAGE)
    assert c.check_piece({"role": "one_piece", "description": "midi dress", "length": "midi", "sleeve": "full", "neckline": "round"})
    assert c.check_piece({"role": "one_piece", "description": "anarkali", "length": "ankle", "sleeve": "full", "neckline": "round"}) == []
    assert c.check_piece({"role": "bottom", "description": "palazzo", "length": "ankle"}) == []


def test_no_rules_when_nothing_selected():
    c = Constraints.from_profile({})
    assert c.describe() == []
    assert c.check_piece(piece(sleeve="sleeveless", neckline="deep v")) == []


def _ctx(wardrobe):
    c = Constraints.from_profile(COVERAGE)
    return UserContext(user_id="u", profile={}, body={}, beauty={}, identity={"styles": ["ethnic"]},
                       coverage=COVERAGE, fashion={}, wardrobe=wardrobe, memories=[], constraints=c)


def test_hallucinated_ownership_is_corrected():
    ctx = _ctx([{"id": "k1", "kind": "clothing", "category": "kurti", "image_path": "u/items/a.jpg"}])
    look = normalise_look({"outfit": {"pieces": [
        {"role": "top", "description": "kurti", "source": "owned", "wardrobe_item_id": "k1"},
        {"role": "bottom", "description": "palazzo", "source": "owned", "wardrobe_item_id": "nope"},
    ]}, "footwear": {"description": "juttis", "source": "owned", "wardrobe_item_id": "k1"},
        "colour_palette": ["#aabbcc", "red"]}, ctx)
    pcs = look["outfit"]["pieces"]
    assert pcs[0]["source"] == "owned" and pcs[0]["image_path"] == "u/items/a.jpg"
    assert pcs[1]["source"] == "purchase" and pcs[1]["wardrobe_item_id"] is None
    assert look["footwear"]["source"] == "purchase"  # a kurti id cannot be footwear
    assert look["colour_palette"] == ["#aabbcc"]


def test_palette_respects_dislikes_and_is_complete_for_every_undertone():
    for ut in ("warm", "cool", "neutral", None):
        p = build_palette(ut, "deep", "black", ["teal"], [])
        assert all(len(v) >= 3 for v in p["palettes"].values())
    p = build_palette("warm", None, None, [], ["mustard"])
    assert not any("mustard" in s["name"].lower() for s in p["palettes"]["clothing"])
