from __future__ import annotations

import os
import re
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path
from typing import Any

REDIS_PREFIX_PATTERN = re.compile(r"^[a-z0-9][a-z0-9_-]{1,31}$")
DEFAULT_CORS_ORIGINS: tuple[str, ...] = ("http://localhost:5173",)
PACKAGE_DATA_DIR = Path(__file__).resolve().parent / "data"
BACKEND_ROOT = Path(__file__).resolve().parents[2]


def _resolve_dir(primary: Path, fallback: Path) -> Path:
    return primary if primary.is_dir() else fallback


def validate_redis_prefix(prefix: str) -> str:
    cleaned = prefix.strip()
    if not REDIS_PREFIX_PATTERN.match(cleaned):
        raise ValueError(
            "REDIS_KEY_PREFIX must be 2-32 lowercase alphanumeric, underscore, or hyphen characters."
        )
    return cleaned


def _read_env(source: Mapping[str, Any] | object | None, key: str, default: str = "") -> str:
    if source is None:
        return os.environ.get(key, default)
    if isinstance(source, Mapping):
        val = source.get(key, default)
    else:
        # Cloudflare Workers exposes bindings and vars as attributes on the env object.
        val = getattr(source, key, default)
    return default if val is None else str(val)


@dataclass(frozen=True)
class Settings:
    app_env: str
    cors_origins: tuple[str, ...]
    redis_key_prefix: str
    rate_limit_per_minute: int
    upstash_redis_rest_url: str | None
    upstash_redis_rest_token: str | None
    sqlite_db_path: str
    artifacts_dir: Path
    migrations_dir: Path
    openapi_dir: Path

    @property
    def upstash_enabled(self) -> bool:
        return bool(self.upstash_redis_rest_url and self.upstash_redis_rest_token)

    @classmethod
    def from_mapping(cls, source: Mapping[str, Any] | object | None = None) -> Settings:
        app_env = _read_env(source, "APP_ENV", "development").strip().lower() or "development"
        raw_origins = _read_env(source, "CORS_ORIGINS", "http://localhost:5173")
        origins = tuple(item.strip() for item in raw_origins.split(",") if item.strip()) or DEFAULT_CORS_ORIGINS
        prefix = validate_redis_prefix(_read_env(source, "REDIS_KEY_PREFIX", "shipguard"))

        raw_limit = _read_env(source, "RATE_LIMIT_PER_MINUTE", "60").strip()
        rate_limit = int(raw_limit) if raw_limit.isdigit() and int(raw_limit) > 0 else 60

        url = _read_env(source, "UPSTASH_REDIS_REST_URL", "").strip().rstrip("/") or None
        token = _read_env(source, "UPSTASH_REDIS_REST_TOKEN", "").strip() or None
        sqlite_path = _read_env(source, "SQLITE_DB_PATH", ":memory:").strip() or ":memory:"

        return cls(
            app_env=app_env,
            cors_origins=origins,
            redis_key_prefix=prefix,
            rate_limit_per_minute=rate_limit,
            upstash_redis_rest_url=url,
            upstash_redis_rest_token=token,
            sqlite_db_path=sqlite_path,
            artifacts_dir=_resolve_dir(BACKEND_ROOT / "artifacts", PACKAGE_DATA_DIR),
            migrations_dir=BACKEND_ROOT / "migrations",
            openapi_dir=_resolve_dir(BACKEND_ROOT / "openapi", PACKAGE_DATA_DIR),
        )
