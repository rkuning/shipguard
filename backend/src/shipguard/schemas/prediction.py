from __future__ import annotations

import math
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any

from shipguard.errors import ValidationError

ALLOWED_ENUMS: dict[str, tuple[str, ...]] = {
    "Warehouse_block": ("A", "B", "C", "D", "F"),
    "Mode_of_Shipment": ("Flight", "Road", "Ship"),
    "Product_importance": ("low", "medium", "high"),
    "Gender": ("F", "M"),
}

INT_BOUNDS: dict[str, tuple[int, int]] = {
    "Customer_care_calls": (1, 15),
    "Customer_rating": (1, 5),
    "Prior_purchases": (0, 100),
}

FLOAT_BOUNDS: dict[str, tuple[float, float]] = {
    "Cost_of_the_Product": (1.0, 10000.0),
    "Discount_offered": (0.0, 100.0),
    "Weight_in_gms": (1.0, 50000.0),
}

ALLOWED_RISK_LEVELS: tuple[str, ...] = ("Tinggi", "Sedang", "Rendah")
MAX_BATCH_ITEMS = 100


@dataclass(frozen=True)
class SinglePredictInput:
    model: str
    features: dict[str, Any]


@dataclass(frozen=True)
class BatchPredictInput:
    model: str
    items: tuple[dict[str, Any], ...]


@dataclass(frozen=True)
class HistoryQueryInput:
    limit: int
    offset: int
    risk_level: str | None
    model: str | None


def _validate_model_key(raw_model: Any, active_models: tuple[str, ...]) -> tuple[str | None, dict[str, str] | None]:
    if not isinstance(raw_model, str) or not raw_model.strip():
        return None, {"field": "model", "reason": f"Must be one of: {', '.join(active_models)}"}
    cleaned = raw_model.strip()
    if cleaned == "knn":
        return None, {
            "field": "model",
            "reason": (
                "Model knn dievaluasi offline di Colab (/api/models/evaluation) dan tidak "
                "dijalankan pada endpoint real-time untuk menjaga batas 10 ms CPU Cloudflare Workers."
            ),
        }
    if cleaned not in active_models:
        return None, {"field": "model", "reason": f"Must be one of: {', '.join(active_models)}"}
    return cleaned, None


def _validate_features_dict(raw: Any, prefix: str = "") -> tuple[dict[str, Any] | None, list[dict[str, str]]]:
    if not isinstance(raw, Mapping):
        field = prefix.rstrip(".") or "features"
        return None, [{"field": field, "reason": "Must be a JSON object with 10 required features."}]

    errors: list[dict[str, str]] = []
    cleaned: dict[str, Any] = {}

    for field, allowed in ALLOWED_ENUMS.items():
        val = raw.get(field)
        if not isinstance(val, str) or val not in allowed:
            errors.append({"field": f"{prefix}{field}", "reason": f"Must be one of: {', '.join(allowed)}"})
        else:
            cleaned[field] = val

    for field, (lo, hi) in INT_BOUNDS.items():
        val = raw.get(field)
        # In Python bool subclasses int, so booleans must be rejected explicitly.
        if isinstance(val, bool) or not isinstance(val, int) or not (lo <= val <= hi):
            errors.append({"field": f"{prefix}{field}", "reason": f"Must be an integer between {lo} and {hi}"})
        else:
            cleaned[field] = int(val)

    for field, (lo, hi) in FLOAT_BOUNDS.items():
        val = raw.get(field)
        if isinstance(val, bool) or not isinstance(val, (int, float)) or not math.isfinite(float(val)):
            errors.append({"field": f"{prefix}{field}", "reason": f"Must be a finite number between {lo:g} and {hi:g}"})
        elif not (lo <= float(val) <= hi):
            errors.append({"field": f"{prefix}{field}", "reason": f"Must be between {lo:g} and {hi:g}"})
        else:
            cleaned[field] = float(val)

    return (None, errors) if errors else (cleaned, [])


def validate_single_payload(payload: Any, active_models: tuple[str, ...]) -> SinglePredictInput:
    if not isinstance(payload, Mapping):
        raise ValidationError("Invalid input payload.", details=[{"field": "body", "reason": "Must be a JSON object."}])

    errors: list[dict[str, str]] = []
    model_key, model_err = _validate_model_key(payload.get("model"), active_models)
    if model_err:
        errors.append(model_err)

    features, feat_errs = _validate_features_dict(payload.get("features"))
    errors.extend(feat_errs)

    if errors or model_key is None or features is None:
        raise ValidationError("Invalid input payload.", details=errors)
    return SinglePredictInput(model=model_key, features=features)


def validate_batch_payload(
    payload: Any,
    active_models: tuple[str, ...],
    max_items: int = MAX_BATCH_ITEMS,
) -> BatchPredictInput:
    if not isinstance(payload, Mapping):
        raise ValidationError("Invalid input payload.", details=[{"field": "body", "reason": "Must be a JSON object."}])

    errors: list[dict[str, str]] = []
    model_key, model_err = _validate_model_key(payload.get("model"), active_models)
    if model_err:
        errors.append(model_err)

    raw_items = payload.get("items")
    if not isinstance(raw_items, list) or len(raw_items) == 0:
        errors.append({"field": "items", "reason": f"Must be a non-empty list of 1 to {max_items} shipments."})
        raise ValidationError("Invalid batch payload.", details=errors)

    if len(raw_items) > max_items:
        errors.append({"field": "items", "reason": f"Batch exceeds maximum limit of {max_items} rows."})
        raise ValidationError("Invalid batch payload.", details=errors)

    validated_items: list[dict[str, Any]] = []
    for idx, item in enumerate(raw_items):
        cleaned, item_errs = _validate_features_dict(item, prefix=f"items[{idx}].")
        if item_errs:
            errors.extend(item_errs)
            if len(errors) >= 20:
                break
        elif cleaned is not None:
            validated_items.append(cleaned)

    if errors or model_key is None:
        raise ValidationError("Invalid batch payload.", details=errors)
    return BatchPredictInput(model=model_key, items=tuple(validated_items))


def validate_history_query(args: Mapping[str, str], active_models: tuple[str, ...]) -> HistoryQueryInput:
    errors: list[dict[str, str]] = []

    raw_limit = args.get("limit", "20").strip()
    if not raw_limit.isdigit() or not (1 <= int(raw_limit) <= 100):
        errors.append({"field": "limit", "reason": "Must be an integer between 1 and 100"})
        limit = 20
    else:
        limit = int(raw_limit)

    raw_offset = args.get("offset", "0").strip()
    if not raw_offset.isdigit():
        errors.append({"field": "offset", "reason": "Must be an integer >= 0"})
        offset = 0
    else:
        offset = int(raw_offset)

    raw_risk = args.get("risk_level", "").strip()
    risk_level: str | None = None
    if raw_risk:
        if raw_risk not in ALLOWED_RISK_LEVELS:
            errors.append({"field": "risk_level", "reason": f"Must be one of: {', '.join(ALLOWED_RISK_LEVELS)}"})
        else:
            risk_level = raw_risk

    raw_model = args.get("model", "").strip()
    model_key: str | None = None
    if raw_model:
        if raw_model not in active_models:
            errors.append({"field": "model", "reason": f"Must be one of: {', '.join(active_models)}"})
        else:
            model_key = raw_model

    if errors:
        raise ValidationError("Invalid history query parameters.", details=errors)
    return HistoryQueryInput(limit=limit, offset=offset, risk_level=risk_level, model=model_key)
