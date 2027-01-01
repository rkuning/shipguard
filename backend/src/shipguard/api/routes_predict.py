from __future__ import annotations

from typing import Any

from flask import Blueprint, g, jsonify, request

from shipguard.errors import RateLimitError, ValidationError
from shipguard.schemas.prediction import (
    validate_batch_payload,
    validate_history_query,
    validate_single_payload,
)

predict_bp = Blueprint("predict", __name__, url_prefix="/api")


def _client_ip() -> str:
    cf_ip = request.headers.get("CF-Connecting-IP", "").strip()
    if cf_ip:
        return cf_ip
    forwarded = request.headers.get("X-Forwarded-For", "").strip()
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.remote_addr or "unknown"


def _enforce_rate_limit() -> None:
    result = g.cache.check_rate_limit(_client_ip(), limit=g.settings.rate_limit_per_minute, window_seconds=60)
    g.rate_limit = result
    if not result.allowed:
        raise RateLimitError(retry_after=result.retry_after)


def _read_json_body() -> Any:
    payload = request.get_json(silent=True)
    if payload is None:
        raise ValidationError(
            "Invalid JSON request body.",
            details=[{"field": "body", "reason": "Expected valid application/json payload."}],
        )
    return payload


@predict_bp.post("/predict")
def predict_single():
    _enforce_rate_limit()
    parsed = validate_single_payload(_read_json_body(), g.artifacts.active_models)
    result = g.prediction_service.predict_single(parsed.model, parsed.features)
    return jsonify(result)


@predict_bp.post("/predict/batch")
def predict_batch():
    _enforce_rate_limit()
    parsed = validate_batch_payload(_read_json_body(), g.artifacts.active_models)
    result = g.prediction_service.predict_batch(parsed.model, parsed.items)
    return jsonify(result)


@predict_bp.get("/predictions/history")
def get_prediction_history():
    parsed = validate_history_query(request.args, g.artifacts.active_models)
    result = g.prediction_service.get_history(
        limit=parsed.limit,
        offset=parsed.offset,
        risk_level=parsed.risk_level,
        model_key=parsed.model,
    )
    return jsonify(result)
