from __future__ import annotations

import pytest

from shipguard.config import Settings, validate_redis_prefix
from shipguard.errors import ApiError, NotFoundError, RateLimitError, ValidationError


def test_settings_defaults() -> None:
    cfg = Settings.from_mapping({})
    assert cfg.app_env == "development"
    assert cfg.redis_key_prefix == "shipguard"
    assert cfg.rate_limit_per_minute == 60
    assert "http://localhost:5173" in cfg.cors_origins
    assert cfg.upstash_redis_rest_url is None


def test_settings_parses_custom_env() -> None:
    cfg = Settings.from_mapping(
        {
            "APP_ENV": "production",
            "REDIS_KEY_PREFIX": "shipguard_prod",
            "CORS_ORIGINS": "https://shipguard.pages.dev, http://localhost:5173",
            "RATE_LIMIT_PER_MINUTE": "90",
            "UPSTASH_REDIS_REST_URL": "https://example.upstash.io",
            "UPSTASH_REDIS_REST_TOKEN": "token-value",
        }
    )
    assert cfg.app_env == "production"
    assert cfg.redis_key_prefix == "shipguard_prod"
    assert cfg.cors_origins == ("https://shipguard.pages.dev", "http://localhost:5173")
    assert cfg.rate_limit_per_minute == 90
    assert cfg.upstash_enabled is True


@pytest.mark.parametrize("bad_prefix", ["", " ", "ShipGuard", "ship guard", "a", "bad:prefix", "-bad"])
def test_validate_redis_prefix_rejects_invalid_values(bad_prefix: str) -> None:
    with pytest.raises(ValueError):
        validate_redis_prefix(bad_prefix)


def test_error_envelopes_match_contract() -> None:
    val_err = ValidationError("Invalid input payload.", details=[{"field": "model", "reason": "Unsupported"}])
    assert val_err.status_code == 400
    assert val_err.to_payload() == {
        "error": {
            "code": "VALIDATION_ERROR",
            "message": "Invalid input payload.",
            "details": [{"field": "model", "reason": "Unsupported"}],
        }
    }

    not_found = NotFoundError("Section not found.")
    assert not_found.status_code == 404
    assert not_found.to_payload()["error"]["code"] == "NOT_FOUND"

    rate_err = RateLimitError(retry_after=42)
    assert rate_err.status_code == 429
    assert rate_err.retry_after == 42
    assert rate_err.to_payload()["error"]["code"] == "RATE_LIMIT_EXCEEDED"

    base_err = ApiError("Internal failure.")
    assert base_err.status_code == 500
    assert base_err.to_payload()["error"]["code"] == "INTERNAL_ERROR"
