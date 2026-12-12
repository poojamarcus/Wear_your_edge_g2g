from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from ..ai import llm
from ..ai.prompts import LOOK_SCHEMA, STYLIST_SYSTEM, user_brief
from ..auth import CurrentUser, current_user
from ..engine.context import load_context
from ..engine.looks import normalise_look

router = APIRouter(prefix="/api/chat", tags=["chat"])

CHAT_RULES = """
You are chatting with her as her personal stylist. Everything you know about her is above — never ask again for
information that is already there. Ask a short clarifying question only when something essential is missing.
If she asks for outfits, include 1–3 complete looks in "looks"; otherwise "looks" is [].
Use markdown in "reply" (short paragraphs, bullet lists).
Memory: if she states a lasting preference or restriction (e.g. "I don't like high heels"), add it to "memory"
with explicit=true. If you only *infer* a preference, add it with explicit=false (she will review it).
Never record anything that loosens one of her HARD RULES.
Return JSON: {"reply": "...", "looks": [LOOK], "memory": [{"statement": "", "kind": "preference|restriction", "topic": "", "explicit": true}]}
LOOK shape:
"""


class ChatIn(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    session_id: str | None = None


@router.post("")
async def chat(body: ChatIn, user: CurrentUser = Depends(current_user)):
    db = user.db
    ctx = await load_context(db, user.id, require_ready=False)
    if body.session_id:
        session = await db.select_one("chat_sessions", {"id": f"eq.{body.session_id}"})
        if not session:
            raise HTTPException(404, "Conversation not found")
    else:
        session = (await db.insert("chat_sessions", {"user_id": user.id, "title": body.message[:60]}))[0]
    history = await db.select("chat_messages", {"session_id": f"eq.{session['id']}", "order": "created_at.desc",
                                                "limit": "16", "select": "role,content"})
    history.reverse()
    convo = "\n".join(f"{m['role'].upper()}: {m['content']}" for m in history)
    readiness = "" if ctx.is_ready() else (
        "\nNOTE: She has not completed her Dressing Identity yet. Before giving personalised outfits, kindly ask her "
        "to complete it (or ask the key coverage questions yourself).")
    prompt = (user_brief(ctx) + readiness + "\n\n## CONVERSATION SO FAR\n" + (convo or "(new)") +
              f"\n\nUSER: {body.message}\n\n## INSTRUCTIONS\n{CHAT_RULES}{LOOK_SCHEMA}")
    data = await llm.generate_json(STYLIST_SYSTEM, prompt, temperature=0.7)
    if not isinstance(data, dict):
        data = {"reply": str(data)}
    reply = (data.get("reply") or "").strip() or "Sorry, I couldn't form a reply. Could you rephrase?"

    looks, dropped = [], 0
    for lk in data.get("looks") or []:
        if not isinstance(lk, dict):
            continue
        lk = normalise_look(lk, ctx)
        if ctx.constraints.check_look(lk):
            dropped += 1
        else:
            looks.append(lk)
    if dropped:
        reply += f"\n\n_{dropped} suggestion(s) were removed because they did not meet your dressing standards._"

    remembered = []
    for m in data.get("memory") or []:
        if not isinstance(m, dict) or not (m.get("statement") or "").strip():
            continue
        remembered.append({
            "user_id": user.id, "statement": m["statement"].strip()[:300],
            "kind": "restriction" if m.get("kind") == "restriction" else "preference",
            "topic": (m.get("topic") or "")[:40] or None, "source": "chat",
            "status": "active" if m.get("explicit") else "pending",
        })
    saved_mem = await db.insert("fashion_memory", remembered) if remembered else []

    await db.insert("chat_messages", [
        {"session_id": session["id"], "user_id": user.id, "role": "user", "content": body.message},
        {"session_id": session["id"], "user_id": user.id, "role": "assistant", "content": reply, "looks": looks or None},
    ])
    return {"session_id": session["id"], "reply": reply, "looks": looks, "memory": saved_mem}
