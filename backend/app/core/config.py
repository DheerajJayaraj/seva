import os
from dataclasses import dataclass, field
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BASE_DIR / ".env")


def _parse_bool(value: str | None, default: bool = False) -> bool:
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def _parse_origins(value: str | None) -> list[str]:
    if not value:
        return ["http://localhost:3000", "http://127.0.0.1:3000"]
    return [item.strip() for item in value.split(",") if item.strip()]


@dataclass(frozen=True)
class Settings:
    env: str = field(default_factory=lambda: os.getenv("SEVA_ENV", "development"))
    database_url: str = field(
        default_factory=lambda: os.getenv(
            "SEVA_DATABASE_URL", f"sqlite:///{(BASE_DIR / 'seva.db').as_posix()}"
        )
    )
    session_cookie_name: str = field(
        default_factory=lambda: os.getenv("SEVA_SESSION_COOKIE_NAME", "seva_session")
    )
    session_ttl_hours: int = field(
        default_factory=lambda: int(os.getenv("SEVA_SESSION_TTL_HOURS", "168"))
    )
    cookie_secure: bool = field(
        default_factory=lambda: _parse_bool(os.getenv("SEVA_COOKIE_SECURE"), False)
    )
    cors_origins: list[str] = field(
        default_factory=lambda: _parse_origins(os.getenv("SEVA_CORS_ORIGINS"))
    )
    secret_key: str = field(
        default_factory=lambda: os.getenv("SEVA_SECRET_KEY", "dev-only-secret-change-in-prod")
    )


settings = Settings()
