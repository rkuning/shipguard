from __future__ import annotations

import json
from pathlib import Path

import pytest

from shipguard.ml.advisor import build_recommendation, classify_risk_level
from shipguard.ml.encoder import encode_features
from shipguard.ml.inference import predict_one
from shipguard.ml.loader import ArtifactStore

BACKEND_DIR = Path(__file__).resolve().parents[1]
GOLDEN_PATH = BACKEND_DIR / "tests" / "fixtures" / "parity_golden_set.json"


@pytest.fixture(scope="module")
def artifacts() -> ArtifactStore:
    return ArtifactStore.load(BACKEND_DIR / "artifacts")


@pytest.fixture(scope="module")
def golden_samples() -> list[dict]:
    payload = json.loads(GOLDEN_PATH.read_text(encoding="utf-8"))
    assert payload["sample_count"] >= 200
    return payload["samples"]


def test_encode_features_matches_canonical_order(artifacts: ArtifactStore) -> None:
    sample = {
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
    vec = encode_features(sample, artifacts.inference_models["encoding_spec"])
    assert len(vec) == 16
    assert vec == [4.0, 2.0, 245.0, 3.0, 35.0, 1850.0, 1.0, 1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 1.0]


@pytest.mark.parametrize("model_key", ["naive_bayes", "decision_tree", "random_forest"])
def test_pure_python_parity_against_sklearn_golden_set(
    artifacts: ArtifactStore, golden_samples: list[dict], model_key: str
) -> None:
    mismatches = 0
    max_diff = 0.0
    for row in golden_samples:
        outcome = predict_one(model_key, row["features"], artifacts.inference_models)
        expected = row["expected"][model_key]
        if outcome.prediction_code != expected["prediction_code"]:
            mismatches += 1
        diff = max(
            abs(outcome.prob_tepat_waktu - expected["prob_tepat_waktu"]),
            abs(outcome.prob_terlambat - expected["prob_terlambat"]),
        )
        if diff > max_diff:
            max_diff = diff

        if outcome.prediction_code == 1:
            assert outcome.prediction_label == "Berisiko Terlambat"
        else:
            assert outcome.prediction_label == "Diprediksi Tepat Waktu"

    assert mismatches == 0
    assert max_diff < 1e-6


@pytest.mark.parametrize(
    ("prob", "expected"),
    [(0.0, "Rendah"), (0.4999, "Rendah"), (0.50, "Sedang"), (0.6999, "Sedang"), (0.70, "Tinggi"), (1.0, "Tinggi")],
)
def test_classify_risk_level_boundaries(prob: float, expected: str) -> None:
    assert classify_risk_level(prob) == expected


def test_advisor_uses_empirical_risk_drivers() -> None:
    high_disc = {
        "Warehouse_block": "F",
        "Mode_of_Shipment": "Ship",
        "Customer_care_calls": 4,
        "Customer_rating": 3,
        "Cost_of_the_Product": 200,
        "Prior_purchases": 3,
        "Product_importance": "high",
        "Gender": "F",
        "Discount_offered": 25,
        "Weight_in_gms": 2500,
    }
    rec = build_recommendation(high_disc, prediction_code=1, prob_terlambat=0.95)
    assert "diskon" in rec.lower()
    assert "flight" not in rec.lower()

    safe_order = {**high_disc, "Discount_offered": 3, "Weight_in_gms": 4800, "Product_importance": "low"}
    rec_safe = build_recommendation(safe_order, prediction_code=0, prob_terlambat=0.41)
    assert "standar" in rec_safe.lower() or "reguler" in rec_safe.lower()
