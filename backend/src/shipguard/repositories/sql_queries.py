from __future__ import annotations

from collections.abc import Mapping
from datetime import datetime, timezone
from typing import Any

MODEL_DISPLAY_NAMES: dict[str, str] = {
    "naive_bayes": "Gaussian Naive Bayes",
    "decision_tree": "Decision Tree (CART)",
    "random_forest": "Random Forest",
}

UPSERT_MODEL_ARTIFACT = """
INSERT INTO model_artifacts (
    model_key, display_name, schema_version, artifact_generated_at, created_at
) VALUES (?, ?, ?, ?, ?)
ON CONFLICT(model_key) DO UPDATE SET
    display_name = excluded.display_name,
    schema_version = excluded.schema_version,
    artifact_generated_at = excluded.artifact_generated_at
"""

SELECT_MODEL_ARTIFACT_ID = "SELECT id FROM model_artifacts WHERE model_key = ?"

INSERT_BATCH = """
INSERT INTO prediction_batches (
    id, model_artifact_id, source_type, total_items, delayed_count, on_time_count, created_at
) VALUES (?, ?, ?, ?, ?, ?, ?)
"""

INSERT_RECORD = """
INSERT INTO prediction_records (
    id, batch_id, row_index,
    warehouse_block, mode_of_shipment, customer_care_calls, customer_rating,
    cost_of_the_product, prior_purchases, product_importance, gender,
    discount_offered, weight_in_gms,
    prediction_code, prediction_label, prob_terlambat, prob_tepat_waktu,
    risk_level, recommendation, created_at
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
"""

COUNT_HISTORY = """
SELECT COUNT(*) AS total
FROM prediction_records r
JOIN prediction_batches b ON b.id = r.batch_id
JOIN model_artifacts m ON m.id = b.model_artifact_id
WHERE (? IS NULL OR r.risk_level = ?)
  AND (? IS NULL OR m.model_key = ?)
"""

SELECT_HISTORY = """
SELECT
    r.id AS record_id,
    r.batch_id,
    b.source_type,
    m.model_key AS model_used,
    r.row_index,
    r.warehouse_block,
    r.mode_of_shipment,
    r.customer_care_calls,
    r.customer_rating,
    r.cost_of_the_product,
    r.prior_purchases,
    r.product_importance,
    r.gender,
    r.discount_offered,
    r.weight_in_gms,
    r.prediction_code,
    r.prediction_label,
    r.prob_terlambat,
    r.prob_tepat_waktu,
    r.risk_level,
    r.recommendation,
    r.created_at
FROM prediction_records r
JOIN prediction_batches b ON b.id = r.batch_id
JOIN model_artifacts m ON m.id = b.model_artifact_id
WHERE (? IS NULL OR r.risk_level = ?)
  AND (? IS NULL OR m.model_key = ?)
ORDER BY r.created_at DESC, r.row_index ASC
LIMIT ? OFFSET ?
"""

SELECT_SUMMARY = """
SELECT
    COUNT(*) AS total_records,
    COALESCE(SUM(CASE WHEN prediction_code = 1 THEN 1 ELSE 0 END), 0) AS terlambat_count,
    COALESCE(SUM(CASE WHEN prediction_code = 0 THEN 1 ELSE 0 END), 0) AS tepat_waktu_count,
    COALESCE(SUM(CASE WHEN risk_level = 'Tinggi' THEN 1 ELSE 0 END), 0) AS high_risk_count,
    COALESCE(SUM(CASE WHEN risk_level = 'Sedang' THEN 1 ELSE 0 END), 0) AS medium_risk_count,
    COALESCE(SUM(CASE WHEN risk_level = 'Rendah' THEN 1 ELSE 0 END), 0) AS low_risk_count
FROM prediction_records
"""


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%fZ")


def row_to_history_item(row: Mapping[str, Any]) -> dict[str, Any]:
    return {
        "record_id": str(row["record_id"]),
        "batch_id": str(row["batch_id"]),
        "source_type": str(row["source_type"]),
        "model_used": str(row["model_used"]),
        "row_index": int(row["row_index"]),
        "features": {
            "Warehouse_block": str(row["warehouse_block"]),
            "Mode_of_Shipment": str(row["mode_of_shipment"]),
            "Customer_care_calls": int(row["customer_care_calls"]),
            "Customer_rating": int(row["customer_rating"]),
            "Cost_of_the_Product": float(row["cost_of_the_product"]),
            "Prior_purchases": int(row["prior_purchases"]),
            "Product_importance": str(row["product_importance"]),
            "Gender": str(row["gender"]),
            "Discount_offered": float(row["discount_offered"]),
            "Weight_in_gms": float(row["weight_in_gms"]),
        },
        "prediction_code": int(row["prediction_code"]),
        "prediction_label": str(row["prediction_label"]),
        "probability": {
            "terlambat": round(float(row["prob_terlambat"]), 4),
            "tepat_waktu": round(float(row["prob_tepat_waktu"]), 4),
        },
        "risk_level": str(row["risk_level"]),
        "recommendation": str(row["recommendation"]),
        "created_at": str(row["created_at"]),
    }


def row_to_summary(row: Mapping[str, Any] | None) -> dict[str, int]:
    if not row:
        return {
            "total_records": 0,
            "terlambat_count": 0,
            "tepat_waktu_count": 0,
            "high_risk_count": 0,
            "medium_risk_count": 0,
            "low_risk_count": 0,
        }
    return {
        "total_records": int(row["total_records"] or 0),
        "terlambat_count": int(row["terlambat_count"] or 0),
        "tepat_waktu_count": int(row["tepat_waktu_count"] or 0),
        "high_risk_count": int(row["high_risk_count"] or 0),
        "medium_risk_count": int(row["medium_risk_count"] or 0),
        "low_risk_count": int(row["low_risk_count"] or 0),
    }
