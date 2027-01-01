"""Unit tests for ml-notebooks/validate_artifacts.py."""

from __future__ import annotations

import copy
import json
import sys
import tempfile
import unittest
from pathlib import Path

ML_DIR = Path(__file__).resolve().parents[1]
if str(ML_DIR) not in sys.path:
    sys.path.insert(0, str(ML_DIR))

import validate_artifacts as va  # noqa: E402

VALID_FEATURE_ORDER = [
    "Customer_care_calls",
    "Customer_rating",
    "Cost_of_the_Product",
    "Prior_purchases",
    "Discount_offered",
    "Weight_in_gms",
    "Product_importance_ord",
    "Gender_bin",
    "Warehouse_block_A",
    "Warehouse_block_B",
    "Warehouse_block_C",
    "Warehouse_block_D",
    "Warehouse_block_F",
    "Mode_of_Shipment_Flight",
    "Mode_of_Shipment_Road",
    "Mode_of_Shipment_Ship",
]


def _make_valid_notebook() -> dict:
    code = "\n".join(
        [
            'DATASET_SHA256 = "dcdc3fd8f0507ec400174ef70d88d634321cc2ce8f4ea11bf4e8c847fdd325b3"',
            'ENCODING = "utf-8-sig"',
            "RANDOM_STATE = 42",
            "from sklearn.model_selection import train_test_split",
            "from sklearn.naive_bayes import GaussianNB",
            "from sklearn.tree import DecisionTreeClassifier",
            "from sklearn.neighbors import KNeighborsClassifier",
            "from sklearn.ensemble import RandomForestClassifier",
            "def split(X, y):",
            "    return train_test_split(X, y, test_size=0.20, random_state=42, stratify=y)",
        ]
    )
    return {
        "nbformat": 4,
        "nbformat_minor": 5,
        "metadata": {},
        "cells": [
            {"cell_type": "markdown", "metadata": {}, "source": ["# ShipGuard CRISP-DM"]},
            {
                "cell_type": "code",
                "metadata": {},
                "execution_count": None,
                "outputs": [],
                "source": [line + "\n" for line in code.splitlines()],
            },
        ],
    }


def _make_valid_eda() -> dict:
    num_features = [
        "Customer_care_calls",
        "Customer_rating",
        "Cost_of_the_Product",
        "Prior_purchases",
        "Discount_offered",
        "Weight_in_gms",
    ]
    corr_cols = num_features + [
        "Product_importance_ord",
        "Gender_bin",
        "Reached.on.Time_Y.N",
    ]
    return {
        "schema_version": "1.0.0",
        "generated_at": "2027-01-01T10:00:00Z",
        "dataset": {
            "name": "E-Commerce Shipping Data (Customer Analytics)",
            "source": "Kaggle (prachi13/customer-analytics)",
            "sha256": "dcdc3fd8f0507ec400174ef70d88d634321cc2ce8f4ea11bf4e8c847fdd325b3",
            "total_rows": 10999,
            "total_columns": 12,
            "predictor_count": 10,
            "missing_values": 0,
            "duplicate_rows_excluding_id": 0,
            "target_column": "Reached.on.Time_Y.N",
            "target_semantics": {"1": "Terlambat", "0": "Tepat Waktu"},
        },
        "target_distribution": {
            "terlambat": {"code": 1, "label": "Terlambat", "count": 6563, "pct": 59.67},
            "tepat_waktu": {"code": 0, "label": "Tepat Waktu", "count": 4436, "pct": 40.33},
        },
        "measurement_scales": [
            {"column": "Warehouse_block", "scale": "Nominal", "role": "Fitur", "description": "Blok gudang"}
        ],
        "numeric_summary": [
            {
                "feature": f,
                "unit": "unit",
                "min": 1.0,
                "q1": 2.0,
                "median": 3.0,
                "q3": 4.0,
                "max": 5.0,
                "mean": 3.0,
                "std": 1.0,
                "iqr": 2.0,
                "outlier_count_iqr": 0,
            }
            for f in num_features
        ],
        "breakdowns": {
            "by_mode_of_shipment": [{"category": "Ship", "total": 7462, "delayed": 4459, "on_time": 3003, "delay_rate_pct": 59.76}],
            "by_warehouse_block": [{"category": "F", "total": 3666, "delayed": 2194, "on_time": 1472, "delay_rate_pct": 59.85}],
            "by_product_importance": [{"category": "high", "total": 948, "delayed": 616, "on_time": 332, "delay_rate_pct": 64.98}],
            "by_customer_care_calls": [{"category": "2", "total": 638, "delayed": 416, "on_time": 222, "delay_rate_pct": 65.20}],
            "by_discount_bin": [{"bin": "1-5", "total": 3000, "delayed": 1400, "on_time": 1600, "delay_rate_pct": 46.67}],
            "by_weight_bin": [{"bin": "1000-1999", "total": 3241, "delayed": 2197, "on_time": 1044, "delay_rate_pct": 67.79}],
        },
        "correlations": {
            "columns": corr_cols,
            "matrix": [[1.0 if i == j else 0.0 for j in range(9)] for i in range(9)],
            "target_correlations": [
                {"feature": "Discount_offered", "pearson_r": 0.3971, "p_value": 0.0, "significant_alpha_0_05": True}
            ],
            "causality_note": "Asosiasi statistik bukan otomatis kausalitas tunggal.",
        },
        "key_findings": ["Diskon di atas 10 memiliki tingkat keterlambatan 100%."],
    }


def _make_model_entry(key: str, edge_enabled: bool, uses_scaler: bool) -> dict:
    return {
        "key": key,
        "name": key.replace("_", " ").title(),
        "family": "Klasifikasi",
        "uses_scaler": uses_scaler,
        "edge_enabled": edge_enabled,
        "edge_note": "Catatan edge",
        "best_params": {},
        "cv_scores": {"accuracy_mean": 0.68, "f1_mean": 0.70, "roc_auc_mean": 0.74},
        "test_metrics": {
            "accuracy": 0.68,
            "precision": 0.80,
            "recall": 0.62,
            "f1_score": 0.70,
            "roc_auc": 0.74,
        },
        "confusion_matrix": {"tn": 700, "fp": 187, "fn": 500, "tp": 813},
        "roc_curve": {"fpr": [0.0, 0.2, 1.0], "tpr": [0.0, 0.7, 1.0]},
    }


def _make_valid_eval() -> dict:
    return {
        "schema_version": "1.0.0",
        "generated_at": "2027-01-01T10:00:00Z",
        "split": {
            "strategy": "Stratified Train-Test Split 80:20",
            "train_rows": 8799,
            "test_rows": 2200,
            "cv_folds": 5,
            "random_state": 42,
            "scaler_policy": "StandardScaler fit on train only.",
        },
        "recommended_model": "random_forest",
        "selection_rationale": "Keseimbangan F1-Score, Recall kelas 1, dan ROC-AUC terbaik.",
        "models": [
            _make_model_entry("naive_bayes", True, True),
            _make_model_entry("decision_tree", True, False),
            _make_model_entry("knn", False, True),
            _make_model_entry("random_forest", True, False),
        ],
        "feature_importance": {
            "random_forest": [{"feature": "Discount_offered", "importance": 0.5}],
            "decision_tree": [{"feature": "Discount_offered", "importance": 0.6}],
        },
        "decision_tree_rules_summary": ["IF Discount_offered > 10.5 THEN Terlambat"],
        "parity_report": {
            "samples_tested": 2200,
            "label_mismatches": 0,
            "max_prob_diff": 1e-12,
            "single_latency_ms_avg": 0.35,
            "batch_100_latency_ms": 2.4,
        },
        "error_analysis": {
            "bayes_ceiling": {
                "id_leakage_boundary": 3136,
                "early_deterministic_rows": 3135,
                "late_stochastic_rows": 7864,
                "late_delay_rate_pct": 43.59,
                "theoretical_max_accuracy_pct": 68.83,
                "best_achieved_accuracy_pct": 68.59,
                "achieved_pct_of_ceiling": 99.65,
                "explanation": "Batas Bayes optimal tanpa leakage ID.",
            },
            "oof_threshold_sweep": [
                {"threshold": 0.50, "accuracy": 0.68, "precision": 0.89, "recall": 0.53, "f1_score": 0.67}
            ],
        },
    }


def _make_valid_tree() -> dict:
    return {
        "feature": [4, -2, -2],
        "threshold": [10.5, -2.0, -2.0],
        "children_left": [1, -1, -1],
        "children_right": [2, -1, -1],
        "probs": [[0.4, 0.6], [0.53, 0.47], [0.0, 1.0]],
    }


def _make_valid_inference() -> dict:
    tree = _make_valid_tree()
    return {
        "schema_version": "1.0.0",
        "generated_at": "2027-01-01T10:00:00Z",
        "recommended_model": "random_forest",
        "active_models": ["naive_bayes", "decision_tree", "random_forest"],
        "feature_order": list(VALID_FEATURE_ORDER),
        "encoding_spec": {
            "numeric_features": VALID_FEATURE_ORDER[:6],
            "ordinal_maps": {"Product_importance": {"low": 0, "medium": 1, "high": 2}},
            "binary_maps": {"Gender": {"F": 0, "M": 1}},
            "onehot_categories": {
                "Warehouse_block": ["A", "B", "C", "D", "F"],
                "Mode_of_Shipment": ["Flight", "Road", "Ship"],
            },
        },
        "target_labels": {"1": "Berisiko Terlambat", "0": "Diprediksi Tepat Waktu"},
        "models": {
            "naive_bayes": {
                "classes": [0, 1],
                "scaler": {"mean": [0.0] * 16, "scale": [1.0] * 16},
                "class_prior": [0.4033, 0.5967],
                "theta": [[0.0] * 16, [0.1] * 16],
                "var": [[1.0] * 16, [1.0] * 16],
            },
            "decision_tree": {"classes": [0, 1], **copy.deepcopy(tree)},
            "random_forest": {
                "classes": [0, 1],
                "n_estimators": 20,
                "trees": [copy.deepcopy(tree) for _ in range(20)],
            },
        },
    }


def _make_valid_golden(count: int = 250) -> dict:
    sample = {
        "id": 1,
        "features": {
            "Warehouse_block": "F",
            "Mode_of_Shipment": "Ship",
            "Customer_care_calls": 4,
            "Customer_rating": 3,
            "Cost_of_the_Product": 200,
            "Prior_purchases": 3,
            "Product_importance": "medium",
            "Gender": "M",
            "Discount_offered": 15,
            "Weight_in_gms": 2500,
        },
        "actual_target": 1,
        "expected": {
            "naive_bayes": {"prediction_code": 1, "prob_tepat_waktu": 0.1, "prob_terlambat": 0.9},
            "decision_tree": {"prediction_code": 1, "prob_tepat_waktu": 0.0, "prob_terlambat": 1.0},
            "random_forest": {"prediction_code": 1, "prob_tepat_waktu": 0.05, "prob_terlambat": 0.95},
        },
    }
    return {
        "schema_version": "1.0.0",
        "generated_at": "2027-01-01T10:00:00Z",
        "sample_count": count,
        "samples": [copy.deepcopy(sample) for _ in range(count)],
    }


class TestValidateArtifacts(unittest.TestCase):
    def test_validate_notebook_passes_valid_notebook(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            nb_path = Path(tmp) / "valid.ipynb"
            nb_path.write_text(json.dumps(_make_valid_notebook()), encoding="utf-8")
            self.assertEqual(va.validate_notebook(nb_path), [])

            nb_const = _make_valid_notebook()
            nb_const["cells"][1]["source"] = [
                line.replace("random_state=42", "random_state=RANDOM_STATE")
                for line in nb_const["cells"][1]["source"]
            ]
            nb_const_path = Path(tmp) / "valid_const.ipynb"
            nb_const_path.write_text(json.dumps(nb_const), encoding="utf-8")
            self.assertEqual(va.validate_notebook(nb_const_path), [])

    def test_validate_notebook_rejects_syntax_error_and_em_dash(self) -> None:
        nb = _make_valid_notebook()
        nb["cells"][0]["source"] = ["# Header \u2014 bad em dash"]
        nb["cells"][1]["source"] = ["def broken(:\n", "    pass\n"]
        with tempfile.TemporaryDirectory() as tmp:
            nb_path = Path(tmp) / "broken.ipynb"
            nb_path.write_text(json.dumps(nb), encoding="utf-8")
            errors = va.validate_notebook(nb_path)
            self.assertTrue(any("em dash" in e.lower() for e in errors))
            self.assertTrue(any("syntax" in e.lower() for e in errors))

    def test_validate_notebook_rejects_missing_guards(self) -> None:
        nb = _make_valid_notebook()
        nb["cells"][1]["source"] = ["x = 1\n"]
        with tempfile.TemporaryDirectory() as tmp:
            nb_path = Path(tmp) / "missing.ipynb"
            nb_path.write_text(json.dumps(nb), encoding="utf-8")
            errors = va.validate_notebook(nb_path)
            self.assertTrue(any("utf-8-sig" in e for e in errors))
            self.assertTrue(any("train_test_split" in e for e in errors))

    def test_validate_eda_summary_passes_and_rejects_wrong_target_counts(self) -> None:
        valid = _make_valid_eda()
        self.assertEqual(va.validate_eda_summary(valid), [])

        bad = copy.deepcopy(valid)
        bad["target_distribution"]["terlambat"]["count"] = 5000
        errors = va.validate_eda_summary(bad)
        self.assertTrue(any("6563" in e for e in errors))

    def test_validate_model_evaluation_passes_and_rejects_knn_edge_enabled(self) -> None:
        valid = _make_valid_eval()
        self.assertEqual(va.validate_model_evaluation(valid), [])

        bad = copy.deepcopy(valid)
        bad["models"][2]["edge_enabled"] = True
        errors = va.validate_model_evaluation(bad)
        self.assertTrue(any("knn" in e.lower() for e in errors))

    def test_validate_model_evaluation_rejects_bad_cm_and_parity_failure(self) -> None:
        bad = _make_valid_eval()
        bad["models"][0]["confusion_matrix"]["tp"] = 999
        bad["parity_report"]["label_mismatches"] = 2
        bad["parity_report"]["max_prob_diff"] = 1e-4
        errors = va.validate_model_evaluation(bad)
        self.assertTrue(any("2200" in e for e in errors))
        self.assertTrue(any("label_mismatches" in e for e in errors))
        self.assertTrue(any("max_prob_diff" in e for e in errors))

    def test_validate_inference_models_passes_and_rejects_oversize_or_bad_order(self) -> None:
        valid = _make_valid_inference()
        self.assertEqual(va.validate_inference_models(valid, 250_000), [])

        oversize_errors = va.validate_inference_models(valid, 1_048_576)
        self.assertTrue(any("1 MB" in e for e in oversize_errors))

        bad_order = copy.deepcopy(valid)
        bad_order["feature_order"] = list(reversed(VALID_FEATURE_ORDER))
        order_errors = va.validate_inference_models(bad_order, 250_000)
        self.assertTrue(any("feature_order" in e for e in order_errors))

    def test_validate_inference_models_rejects_nan_and_inverted_labels(self) -> None:
        bad = _make_valid_inference()
        bad["target_labels"]["1"] = "Diprediksi Tepat Waktu"
        bad["models"]["naive_bayes"]["theta"][0][0] = float("nan")
        errors = va.validate_inference_models(bad, 200_000)
        self.assertTrue(any("target_labels" in e for e in errors))
        self.assertTrue(any("NaN" in e or "Infinity" in e for e in errors))

    def test_validate_parity_golden_set_passes_and_rejects_under_200(self) -> None:
        self.assertEqual(va.validate_parity_golden_set(_make_valid_golden(250)), [])

        small = _make_valid_golden(100)
        errors = va.validate_parity_golden_set(small)
        self.assertTrue(any("200" in e for e in errors))

    def test_cli_notebook_and_artifacts_modes(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            nb_path = root / "nb.ipynb"
            nb_path.write_text(json.dumps(_make_valid_notebook()), encoding="utf-8")
            self.assertEqual(va.main(["--notebook", str(nb_path)]), 0)
            self.assertEqual(va.main(["--notebook", str(root / "missing.ipynb")]), 1)

            art_dir = root / "artifacts"
            fix_dir = root / "fixtures"
            art_dir.mkdir()
            fix_dir.mkdir()
            (art_dir / "eda_summary.json").write_text(json.dumps(_make_valid_eda()), encoding="utf-8")
            (art_dir / "model_evaluation.json").write_text(json.dumps(_make_valid_eval()), encoding="utf-8")
            (art_dir / "inference_models.json").write_text(json.dumps(_make_valid_inference()), encoding="utf-8")
            (fix_dir / "parity_golden_set.json").write_text(json.dumps(_make_valid_golden(250)), encoding="utf-8")
            self.assertEqual(
                va.main(["--artifacts-dir", str(art_dir), "--fixtures-dir", str(fix_dir)]),
                0,
            )


if __name__ == "__main__":
    unittest.main()
