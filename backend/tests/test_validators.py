from __future__ import annotations

import math

import pytest

from shipguard.errors import ValidationError
from shipguard.schemas.prediction import (
    validate_batch_payload,
    validate_history_query,
    validate_single_payload,
)

ACTIVE_MODELS = ("naive_bayes", "decision_tree", "random_forest")

VALID_FEATURES = {
    "Warehouse_block": "F",
    "Mode_of_Shipment": "Ship",
    "Customer_care_calls": 4,
    "Customer_rating": 2,
    "Cost_of_the_Product": 245,
    "Prior_purchases": 3,
    "Product_importance": "medium",
    "Gender": "M",
    "Discount_offered": 35,
    "Weight_in_gms": 1850,
}


def test_validate_single_payload_accepts_valid_input() -> None:
    parsed = validate_single_payload({"model": "random_forest", "features": VALID_FEATURES}, ACTIVE_MODELS)
    assert parsed.model == "random_forest"
    assert parsed.features["Weight_in_gms"] == 1850.0


def test_validate_single_payload_rejects_knn_with_edge_explanation() -> None:
    with pytest.raises(ValidationError) as exc_info:
        validate_single_payload({"model": "knn", "features": VALID_FEATURES}, ACTIVE_MODELS)
    details = exc_info.value.details
    assert details[0]["field"] == "model"
    assert "10 ms" in details[0]["reason"]


def test_validate_single_payload_rejects_bool_nan_and_out_of_range() -> None:
    bad_features = {
        **VALID_FEATURES,
        "Customer_care_calls": True,
        "Discount_offered": math.nan,
        "Mode_of_Shipment": "Drone",
        "Weight_in_gms": -5,
    }
    with pytest.raises(ValidationError) as exc_info:
        validate_single_payload({"model": "naive_bayes", "features": bad_features}, ACTIVE_MODELS)
    fields = {d["field"] for d in exc_info.value.details}
    assert {"Customer_care_calls", "Discount_offered", "Mode_of_Shipment", "Weight_in_gms"}.issubset(fields)


def test_validate_single_payload_rejects_missing_fields_and_non_dict() -> None:
    with pytest.raises(ValidationError):
        validate_single_payload(["not", "a", "dict"], ACTIVE_MODELS)

    incomplete = dict(VALID_FEATURES)
    del incomplete["Gender"]
    with pytest.raises(ValidationError) as exc_info:
        validate_single_payload({"model": "decision_tree", "features": incomplete}, ACTIVE_MODELS)
    assert any(d["field"] == "Gender" for d in exc_info.value.details)


def test_validate_batch_payload_enforces_1_to_100_cap() -> None:
    ok = validate_batch_payload({"model": "random_forest", "items": [VALID_FEATURES, VALID_FEATURES]}, ACTIVE_MODELS)
    assert len(ok.items) == 2

    with pytest.raises(ValidationError):
        validate_batch_payload({"model": "random_forest", "items": []}, ACTIVE_MODELS)

    with pytest.raises(ValidationError) as exc_info:
        validate_batch_payload({"model": "random_forest", "items": [VALID_FEATURES] * 101}, ACTIVE_MODELS)
    assert any(d["field"] == "items" for d in exc_info.value.details)


def test_validate_history_query_valid_and_invalid() -> None:
    parsed = validate_history_query({"limit": "25", "offset": "10", "risk_level": "Tinggi", "model": "random_forest"}, ACTIVE_MODELS)
    assert parsed.limit == 25
    assert parsed.offset == 10
    assert parsed.risk_level == "Tinggi"
    assert parsed.model == "random_forest"

    defaults = validate_history_query({}, ACTIVE_MODELS)
    assert defaults.limit == 20 and defaults.offset == 0 and defaults.risk_level is None and defaults.model is None

    with pytest.raises(ValidationError):
        validate_history_query({"limit": "101", "offset": "-1", "risk_level": "Extreme", "model": "knn"}, ACTIVE_MODELS)
