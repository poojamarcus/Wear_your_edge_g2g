import cv2
import numpy as np
from fastapi.testclient import TestClient

from app.engine import vision
from app.main import app
from app.routers.insights import combination_count, wardrobe_gaps


def test_dominant_colour_ignores_background():
    img = np.full((200, 200, 3), 245, np.uint8)  # near-white background (BGR)
    img[40:160, 50:150] = (40, 30, 110)  # maroon-ish garment in BGR
    ok, buf = cv2.imencode(".png", img)
    cols = vision.dominant_colours(vision.decode(buf.tobytes()))
    assert cols[0]["name"] in ("maroon", "wine", "red")


def test_gaps_and_combinations():
    items = [
        {"kind": "clothing", "category": "kurti", "colour": "black"},
        {"kind": "clothing", "category": "palazzo", "colour": "white"},
        {"kind": "clothing", "category": "saree", "colour": "maroon"},
        {"kind": "footwear", "category": "juttis", "colour": "gold"},
    ]
    combos = combination_count(items)
    assert combos == {"tops": 1, "bottoms": 1, "one_pieces": 1, "outfit_bases": 2}
    gaps = [g["item"] for g in wardrobe_gaps(items, ["traditional_indian"])]
    assert "Everyday kurtis" not in gaps and "Neutral or contrast dupatta" in gaps


def test_health_and_auth_required():
    c = TestClient(app)
    assert c.get("/api/health").json()["status"] == "ok"
    assert c.get("/api/insights").status_code == 401
    assert c.post("/api/designer/recommend", json={"occasion_slug": "office"}).status_code == 401
