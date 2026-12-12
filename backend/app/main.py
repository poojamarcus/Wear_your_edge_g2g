from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .routers import (account, chat, colour, designer, identity, insights, makeup, moodboard, planner,
                      shopping, styling, wardrobe)
from .supa import close_http

logging.basicConfig(level=logging.INFO)


@asynccontextmanager
async def lifespan(_: FastAPI):
    yield
    await close_http()


app = FastAPI(title="Wear_Your_Edge_g2g API", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)

for r in (identity, wardrobe, designer, styling, makeup, planner, colour, moodboard, shopping, insights, chat, account):
    app.include_router(r.router)


@app.get("/api/health")
async def health():
    s = get_settings()
    return {
        "status": "ok",
        "supabase_configured": bool(s.supabase_url and s.supabase_anon_key),
        "ai_provider": ("openai" if s.ai_provider == "openai" and s.openai_api_key else
                        "gemini" if s.gemini_api_key else "openai" if s.openai_api_key else None),
        "image_generation": bool(s.gemini_api_key),
        "account_deletion": bool(s.supabase_service_role_key),
    }
