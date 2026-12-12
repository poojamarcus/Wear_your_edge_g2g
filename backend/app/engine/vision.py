"""OpenCV image processing: decoding, resizing and dominant-colour extraction."""
from __future__ import annotations

import cv2
import numpy as np
from fastapi import HTTPException

# Named colours, including common Indian fashion colour names.
NAMED = {
    "black": (20, 20, 20), "charcoal": (54, 54, 58), "grey": (128, 128, 128), "silver grey": (192, 192, 192),
    "white": (245, 245, 245), "off-white": (240, 234, 220), "ivory": (255, 250, 235), "cream": (250, 240, 210),
    "beige": (220, 200, 170), "camel": (193, 154, 107), "brown": (110, 70, 40), "chocolate": (80, 45, 25),
    "maroon": (110, 20, 35), "wine": (100, 25, 50), "red": (200, 30, 40), "rust": (183, 65, 14),
    "terracotta": (204, 102, 76), "coral": (255, 127, 80), "peach": (255, 200, 165), "orange": (240, 120, 20),
    "mustard": (215, 170, 40), "haldi yellow": (245, 195, 30), "lemon yellow": (250, 235, 100),
    "gold": (200, 160, 60), "olive": (110, 110, 50), "mehendi green": (120, 140, 50), "bottle green": (0, 80, 50),
    "emerald": (20, 130, 90), "mint": (170, 225, 195), "sage": (160, 180, 150), "teal": (0, 120, 120),
    "turquoise": (60, 200, 200), "sky blue": (135, 195, 235), "powder blue": (180, 210, 230),
    "royal blue": (40, 70, 200), "navy": (25, 35, 80), "indigo": (60, 50, 130), "lavender": (190, 170, 220),
    "purple": (110, 50, 140), "magenta": (190, 30, 130), "rani pink": (230, 30, 120), "pink": (240, 150, 180),
    "blush pink": (240, 200, 200), "dusty rose": (200, 140, 145), "mauve": (175, 120, 140),
}
_NAMES = list(NAMED)
_LAB = cv2.cvtColor(np.array([[NAMED[n] for n in _NAMES]], dtype=np.uint8), cv2.COLOR_RGB2LAB)[0].astype(float)


def decode(data: bytes, max_side: int = 512) -> np.ndarray:
    arr = np.frombuffer(data, np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise HTTPException(400, "Could not read the image. Please upload a JPG, PNG or WebP photo.")
    h, w = img.shape[:2]
    scale = max_side / max(h, w)
    if scale < 1:
        img = cv2.resize(img, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_AREA)
    return img


def to_jpeg(img: np.ndarray, quality: int = 88) -> bytes:
    ok, buf = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, quality])
    if not ok:
        raise HTTPException(500, "Image encoding failed")
    return buf.tobytes()


def colour_name(rgb: tuple[int, int, int]) -> str:
    lab = cv2.cvtColor(np.array([[rgb]], dtype=np.uint8), cv2.COLOR_RGB2LAB)[0, 0].astype(float)
    d = np.linalg.norm(_LAB - lab, axis=1)
    return _NAMES[int(np.argmin(d))]


def dominant_colours(img_bgr: np.ndarray, k: int = 4) -> list[dict]:
    """K-means on foreground pixels. The background is estimated from the image border."""
    img = cv2.GaussianBlur(img_bgr, (3, 3), 0)
    h, w = img.shape[:2]
    border = np.concatenate([img[0], img[-1], img[:, 0], img[:, -1]]).astype(float)
    bg = np.median(border, axis=0)
    pixels = img.reshape(-1, 3).astype(float)
    dist = np.linalg.norm(pixels - bg, axis=1)
    fg = pixels[dist > 40]
    if len(fg) < 0.05 * len(pixels):  # garment fills the frame or flat background — use everything
        fg = pixels
    fg = fg.astype(np.float32)
    if len(fg) > 40000:
        fg = fg[np.random.default_rng(0).choice(len(fg), 40000, replace=False)]
    k = max(1, min(k, len(fg)))
    criteria = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 20, 1.0)
    _, labels, centers = cv2.kmeans(fg, k, None, criteria, 3, cv2.KMEANS_PP_CENTERS)
    counts = np.bincount(labels.flatten(), minlength=k)
    order = np.argsort(-counts)
    out = []
    for i in order:
        b, g, r = (int(x) for x in centers[i])
        share = counts[i] / counts.sum()
        if share < 0.05:
            continue
        out.append({"hex": f"#{r:02x}{g:02x}{b:02x}", "name": colour_name((r, g, b)), "share": round(float(share), 3)})
    return out
