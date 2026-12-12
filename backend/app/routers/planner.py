from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from ..ai.prompts import as_json
from ..auth import CurrentUser, current_user
from ..engine.context import load_context
from ..engine.looks import generate_looks, owned_ids

router = APIRouter(prefix="/api/planner", tags=["planner"])


class Day(BaseModel):
    date: date
    activity: str = Field(..., max_length=60)
    event_note: str | None = Field(default=None, max_length=300)
    weather: str | None = Field(default=None, max_length=80)


class PlanIn(BaseModel):
    week_start: date
    days: list[Day] = Field(..., min_length=1, max_length=7)


def _summary(look: dict) -> str:
    return "; ".join(p.get("description", "") for p in look["outfit"]["pieces"])


@router.post("/generate")
async def generate(body: PlanIn, user: CurrentUser = Depends(current_user)):
    ctx = await load_context(user.db, user.id)
    schedule = [d.model_dump(mode="json") for d in body.days]
    task = (
        f"Plan one complete outfit for EACH of these {len(schedule)} days, in order: {as_json(schedule)}.\n"
        "Use her existing clothes first. Avoid repeating the same main garment within the week unless her wardrobe "
        "is too small (then vary the styling and say so). Respect each day's activity, dress code and weather. "
        "Add a 'day' field (the date) to each look. Keep makeup and explanation short."
    )
    looks, removed, clar = await generate_looks(ctx, len(schedule), task, temperature=0.8)
    days = []
    for i, d in enumerate(schedule):
        look = looks[i] if i < len(looks) else None
        days.append({**d, "look": look})
    row = (await user.db.insert("weekly_plans", {
        "user_id": user.id, "week_start": body.week_start.isoformat(), "schedule": schedule, "days": days,
    }, upsert_on="user_id,week_start"))[0]
    return {"plan": row, "removed_for_rules": removed, "clarifications": clar}


class ReplaceIn(BaseModel):
    plan_id: str
    day_index: int = Field(..., ge=0, le=6)
    instruction: str | None = Field(default=None, max_length=500)


@router.post("/replace-day")
async def replace_day(body: ReplaceIn, user: CurrentUser = Depends(current_user)):
    ctx = await load_context(user.db, user.id)
    plan = await user.db.select_one("weekly_plans", {"id": f"eq.{body.plan_id}"})
    if not plan:
        raise HTTPException(404, "Plan not found")
    days = plan["days"]
    if body.day_index >= len(days):
        raise HTTPException(422, "No such day in this plan")
    day = days[body.day_index]
    others = [_summary(d["look"]) for i, d in enumerate(days) if i != body.day_index and d.get("look")]
    used = {i for d in days if d.get("look") for i in owned_ids(d["look"])}
    task = (
        f"Suggest ONE new outfit for {day['date']} ({day['activity']}"
        f"{', ' + day['event_note'] if day.get('event_note') else ''}{', weather: ' + day['weather'] if day.get('weather') else ''}).\n"
        f"Other days this week already use: {as_json(others)} — do not repeat those main garments.\n"
        f"{'Her request: ' + body.instruction if body.instruction else ''}"
    )
    looks, removed, clar = await generate_looks(ctx, 1, task, extra=f"Owned ids already used this week: {sorted(used)}")
    if not looks:
        raise HTTPException(422, "Could not create an outfit that meets all your rules. Try a different instruction.")
    days[body.day_index] = {**day, "look": looks[0]}
    row = (await user.db.update("weekly_plans", {"id": f"eq.{plan['id']}"}, {"days": days}))[0]
    return {"plan": row, "removed_for_rules": removed, "clarifications": clar}
