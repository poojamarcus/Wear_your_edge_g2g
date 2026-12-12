from functools import lru_cache

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_PLACEHOLDERS = ("your-", "your_", "placeholder", "<", "changeme")


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""

    ai_provider: str = "gemini"
    gemini_api_key: str = ""
    gemini_text_model: str = "gemini-flash-latest"
    gemini_vision_model: str = "gemini-flash-latest"
    gemini_image_model: str = "gemini-2.5-flash-image"
    # tried in order when the main model is busy or retired
    gemini_fallback_models: str = "gemini-3.8-flash,gemini-3.5-flash-lite,gemini-flash-lite-latest"
    openai_api_key: str = ""
    openai_model: str = "gpt-4.1-mini"

    frontend_origins: str = "http://localhost:3001,http://127.0.0.1:3001"
    max_image_bytes: int = 10 * 1024 * 1024

    @field_validator("supabase_url", "supabase_anon_key", "supabase_service_role_key", "gemini_api_key", "openai_api_key")
    @classmethod
    def _drop_placeholders(cls, v: str) -> str:
        """Treat example/placeholder values from .env.example as 'not set'."""
        v = (v or "").strip()
        return "" if any(p in v.lower() for p in _PLACEHOLDERS) else v

    @property
    def fallback_models(self) -> list[str]:
        return [m.strip() for m in self.gemini_fallback_models.split(",") if m.strip()]

    @property
    def origins(self) -> list[str]:
        found = [o.strip().rstrip("/") for o in self.frontend_origins.split(",") if o.strip()]
        # always allow both local spellings of the dev site
        for local in ("http://localhost:3001", "http://127.0.0.1:3001"):
            if local not in found:
                found.append(local)
        return found


@lru_cache
def get_settings() -> Settings:
    return Settings()
