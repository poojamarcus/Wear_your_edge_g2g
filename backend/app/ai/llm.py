"""Provider-agnostic LLM access. All AI calls go through the backend.

If no provider is configured we raise ``AINotConfigured`` (HTTP 503) — the
app never substitutes canned output for live AI results.
"""
from __future__ import annotations

import base64
import json
import logging
import re
from typing import Any

from fastapi import HTTPException

from ..config import get_settings

log = logging.getLogger("ai")


class AINotConfigured(HTTPException):
    def __init__(self, what: str = "AI"):
        super().__init__(
            503,
            f"{what} is not configured on the server. Add GEMINI_API_KEY (or OPENAI_API_KEY with "
            "AI_PROVIDER=openai) to backend/.env and restart.",
        )


class AIError(HTTPException):
    def __init__(self, msg: str):
        super().__init__(502, f"AI service error: {msg}")


def _retryable(e: Exception) -> bool:
    m = str(e).lower()
    return any(k in m for k in ("503", "unavailable", "overloaded", "high demand", "429", "resource_exhausted",
                                "404", "not_found", "no longer available", "500", "internal"))


def _friendly(e: Exception) -> HTTPException:
    """Explain common provider problems in plain language."""
    m = str(e).lower()
    if "free tier is not available" in m or "billing" in m:
        return HTTPException(
            503,
            "Your AI key is connected, but Google has not enabled free AI for that Google account. "
            "Turn on billing at aistudio.google.com/billing, or create a key with a personal Gmail account "
            "and put it in backend/.env.",
        )
    if "api key not valid" in m or "api_key_invalid" in m or "invalid api key" in m or "incorrect api key" in m:
        return HTTPException(503, "The AI key in backend/.env is not valid. Please create a new key and replace it.")
    if "quota" in m or "resource_exhausted" in m or "rate limit" in m or "429" in m:
        return HTTPException(429, "The AI is busy or your free daily limit is used up. Please wait a minute and try again.")
    if "503" in m or "unavailable" in m or "high demand" in m or "overloaded" in m:
        return HTTPException(503, "Google's AI is very busy right now. Please try again in a minute.")
    return AIError(str(e)[:200])


Image = tuple[bytes, str]  # (data, mime type)


def _parse_json(text: str) -> Any:
    text = text.strip()
    fence = re.match(r"^```(?:json)?\s*(.*?)\s*```$", text, re.S)
    if fence:
        text = fence.group(1)
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        start = min([i for i in (text.find("{"), text.find("[")) if i >= 0], default=-1)
        if start >= 0:
            end = max(text.rfind("}"), text.rfind("]"))
            try:
                return json.loads(text[start : end + 1])
            except json.JSONDecodeError:
                pass
    raise AIError("model returned malformed JSON")


def _provider(vision: bool = False) -> str:
    s = get_settings()
    if s.ai_provider == "openai" and s.openai_api_key:
        return "openai"
    if s.gemini_api_key:
        return "gemini"
    if s.openai_api_key:
        return "openai"
    raise AINotConfigured("Image analysis" if vision else "AI")


def model_name() -> str:
    s = get_settings()
    try:
        return s.openai_model if _provider() == "openai" else s.gemini_text_model
    except HTTPException:
        return "unconfigured"


async def generate_json(
    system: str, prompt: str, images: list[Image] | None = None, temperature: float = 0.7
) -> Any:
    s = get_settings()
    provider = _provider(vision=bool(images))
    try:
        if provider == "gemini":
            from google import genai
            from google.genai import types

            client = genai.Client(api_key=s.gemini_api_key, http_options=types.HttpOptions(api_version="v1beta"))
            parts: list[Any] = [types.Part.from_bytes(data=d, mime_type=m) for d, m in images or []]
            parts.append(prompt)
            primary = s.gemini_vision_model if images else s.gemini_text_model
            models = list(dict.fromkeys([primary, *s.fallback_models]))
            text = ""
            for i, model in enumerate(models):
                try:
                    resp = await client.aio.models.generate_content(
                        model=model,
                        contents=parts,
                        config=types.GenerateContentConfig(
                            system_instruction=system,
                            response_mime_type="application/json",
                            temperature=temperature,
                        ),
                    )
                    text = resp.text or ""
                    if text.strip():
                        break
                except Exception as e:
                    # busy / unavailable / retired model -> try the next one
                    if i < len(models) - 1 and _retryable(e):
                        log.warning("model %s unavailable (%s); trying %s", model, str(e)[:80], models[i + 1])
                        continue
                    raise
        else:
            from openai import AsyncOpenAI

            client = AsyncOpenAI(api_key=s.openai_api_key)
            content: list[dict] = [{"type": "text", "text": prompt}]
            for d, m in images or []:
                b64 = base64.b64encode(d).decode()
                content.append({"type": "image_url", "image_url": {"url": f"data:{m};base64,{b64}"}})
            resp = await client.chat.completions.create(
                model=s.openai_model,
                temperature=temperature,
                response_format={"type": "json_object"},
                messages=[{"role": "system", "content": system}, {"role": "user", "content": content}],
            )
            text = resp.choices[0].message.content or ""
    except HTTPException:
        raise
    except Exception as e:  # provider SDK errors
        log.exception("LLM call failed")
        raise _friendly(e) from e
    return _parse_json(text)


async def generate_image(prompt: str, references: list[Image] | None = None) -> tuple[bytes, str]:
    """Generate a concept image with Gemini's image model. Returns (bytes, mime)."""
    s = get_settings()
    if not s.gemini_api_key:
        raise AINotConfigured("Image generation (Gemini)")
    try:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=s.gemini_api_key, http_options=types.HttpOptions(api_version="v1beta"))
        parts: list[Any] = [types.Part.from_bytes(data=d, mime_type=m) for d, m in references or []]
        parts.append(prompt)
        resp = await client.aio.models.generate_content(
            model=s.gemini_image_model,
            contents=parts,
            config=types.GenerateContentConfig(response_modalities=["IMAGE", "TEXT"]),
        )
        for cand in resp.candidates or []:
            for part in (cand.content.parts if cand.content else []) or []:
                if getattr(part, "inline_data", None) and part.inline_data.data:
                    return part.inline_data.data, part.inline_data.mime_type or "image/png"
    except HTTPException:
        raise
    except Exception as e:
        log.exception("image generation failed")
        if "quota" in str(e).lower() or "resource_exhausted" in str(e).lower():
            raise HTTPException(
                402,
                "AI concept images aren't included in your Google AI plan (free keys have no image quota). "
                "Your moodboard above still shows the complete look. Enable billing at aistudio.google.com/billing to turn this on.",
            ) from e
        raise _friendly(e) from e
    raise AIError("the image model returned no image (it may have declined the prompt)")
