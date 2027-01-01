"""Pure-Python contract validator for ShipGuard notebook and JSON artifacts."""

from __future__ import annotations

import argparse
import ast
import json
import math
import sys
from pathlib import Path
from typing import Any

DATASET_SHA256 = "dcdc3fd8f0507ec400174ef70d88d634321cc2ce8f4ea11bf4e8c847fdd325b3"
MAX_INFERENCE_BYTES = 1_048_576
EXPECTED_TOTAL_ROWS = 10_999
EXPECTED_DELAYED_COUNT = 6_563
EXPECTED_ON_TIME_COUNT = 4_436
EXPECTED_TRAIN_ROWS = 8_799
EXPECTED_TEST_ROWS = 2_200
MIN_PARITY_SAMPLES = 200
MAX_PARITY_PROB_DIFF = 1e-6

CANONICAL_FEATURE_ORDER: tuple[str, ...] = (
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
)

RAW_INPUT_FIELDS: tuple[str, ...] = (
    "Warehouse_block",
    "Mode_of_Shipment",
    "Customer_care_calls",
    "Customer_rating",
    "Cost_of_the_Product",
    "Prior_purchases",
    "Product_importance",
    "Gender",
    "Discount_offered",
    "Weight_in_gms",
)

EXPECTED_MODEL_KEYS: tuple[str, ...] = (
    "naive_bayes",
    "decision_tree",
    "knn",
    "random_forest",
)
EDGE_MODEL_KEYS: tuple[str, ...] = ("naive_bayes", "decision_tree", "random_forest")

REQUIRED_NOTEBOOK_MARKERS: tuple[str, ...] = (
    "utf-8-sig",
    DATASET_SHA256,
    "train_test_split",
    "stratify=",
    "GaussianNB",
    "DecisionTreeClassifier",
    "KNeighborsClassifier",
    "RandomForestClassifier",
)


def validate_no_nan_inf(obj: Any, path: str = "$") -> list[str]:
    """Reject NaN or Infinity anywhere in a JSON payload."""
    errors: list[str] = []
    if isinstance(obj, float) and (math.isnan(obj) or math.isinf(obj)):
        return [f"{path}: contains NaN or Infinity"]
    if isinstance(obj, dict):
        for key, value in obj.items():
            errors.extend(validate_no_nan_inf(value, f"{path}.{key}"))
    elif isinstance(obj, list):
        for idx, item in enumerate(obj):
            errors.extend(validate_no_nan_inf(item, f"{path}[{idx}]"))
    return errors


def validate_notebook(nb_path: Path) -> list[str]:
    """Check nbformat JSON, Python AST per code cell, required guards, and em dashes."""
    if not nb_path.exists():
        return [f"Notebook file not found: {nb_path}"]
    try:
        nb = json.loads(nb_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        return [f"Failed to parse notebook JSON: {exc}"]

    errors: list[str] = []
    if nb.get("nbformat") != 4:
        errors.append(f"Expected nbformat 4, got {nb.get('nbformat')}")
    cells = nb.get("cells")
    if not isinstance(cells, list) or not cells:
        return errors + ["Notebook must contain a non-empty cells list"]

    all_code: list[str] = []
    for idx, cell in enumerate(cells):
        src = "".join(cell.get("source", []))
        if "\u2014" in src:
            errors.append(f"Cell {idx}: forbidden em dash character found")
        if cell.get("cell_type") == "code":
            all_code.append(src)
            try:
                ast.parse(src)
            except SyntaxError as exc:
                errors.append(f"Cell {idx}: Python syntax error at line {exc.lineno}: {exc.msg}")

    joined_code = "\n".join(all_code)
    for marker in REQUIRED_NOTEBOOK_MARKERS:
        if marker not in joined_code:
            errors.append(f"Notebook missing required guard/symbol: {marker}")
    has_fixed_seed = "random_state=42" in joined_code or (
        "RANDOM_STATE = 42" in joined_code and "random_state=RANDOM_STATE" in joined_code
    )
    if not has_fixed_seed:
        errors.append("Notebook missing fixed seed guard (random_state=42 or RANDOM_STATE = 42)")
    return errors


def validate_eda_summary(data: dict[str, Any]) -> list[str]:
    """Validate eda_summary.json against the locked API contract."""
    errors = validate_no_nan_inf(data, "eda_summary")
    ds = data.get("dataset", {})
    if ds.get("total_rows") != EXPECTED_TOTAL_ROWS:
        errors.append(f"dataset.total_rows must be {EXPECTED_TOTAL_ROWS}")
    if ds.get("missing_values") != 0:
        errors.append("dataset.missing_values must be 0")
    if ds.get("sha256") != DATASET_SHA256:
        errors.append("dataset.sha256 mismatch")

    td = data.get("target_distribution", {})
    if td.get("terlambat", {}).get("count") != EXPECTED_DELAYED_COUNT:
        errors.append(f"target_distribution.terlambat.count must be {EXPECTED_DELAYED_COUNT}")
    if td.get("tepat_waktu", {}).get("count") != EXPECTED_ON_TIME_COUNT:
        errors.append(f"target_distribution.tepat_waktu.count must be {EXPECTED_ON_TIME_COUNT}")

    if len(data.get("numeric_summary", [])) != 6:
        errors.append("numeric_summary must have exactly 6 numeric features")

    required_breakdowns = (
        "by_mode_of_shipment",
        "by_warehouse_block",
        "by_product_importance",
        "by_customer_care_calls",
        "by_discount_bin",
        "by_weight_bin",
    )
    breakdowns = data.get("breakdowns", {})
    for key in required_breakdowns:
        if not breakdowns.get(key):
            errors.append(f"breakdowns.{key} must be non-empty")

    corr = data.get("correlations", {})
    matrix = corr.get("matrix", [])
    if len(corr.get("columns", [])) != 9 or len(matrix) != 9:
        errors.append("correlations must be a 9x9 matrix")
    if not corr.get("causality_note"):
        errors.append("correlations.causality_note must be non-empty")
    if not data.get("key_findings"):
        errors.append("key_findings must be non-empty")
    return errors


def validate_model_evaluation(data: dict[str, Any]) -> list[str]:
    """Validate model_evaluation.json metrics, split counts, KNN edge rule, and parity."""
    errors = validate_no_nan_inf(data, "model_evaluation")
    split = data.get("split", {})
    if split.get("train_rows") != EXPECTED_TRAIN_ROWS or split.get("test_rows") != EXPECTED_TEST_ROWS:
        errors.append(f"split must be {EXPECTED_TRAIN_ROWS}/{EXPECTED_TEST_ROWS}")
    if split.get("cv_folds") != 5 or split.get("random_state") != 42:
        errors.append("split must use 5-fold CV and random_state=42")
    if data.get("recommended_model") not in EDGE_MODEL_KEYS:
        errors.append("recommended_model must be an edge-enabled model")

    models = data.get("models", [])
    if tuple(m.get("key") for m in models) != EXPECTED_MODEL_KEYS:
        errors.append(f"models keys must match exact order {EXPECTED_MODEL_KEYS}")
    for model in models:
        key = model.get("key")
        if key == "knn" and model.get("edge_enabled") is not False:
            errors.append("knn must have edge_enabled=False")
        if key in EDGE_MODEL_KEYS and model.get("edge_enabled") is not True:
            errors.append(f"{key} must have edge_enabled=True")
        cm = model.get("confusion_matrix", {})
        cm_sum = sum(cm.get(k, -1) for k in ("tn", "fp", "fn", "tp"))
        if cm_sum != EXPECTED_TEST_ROWS:
            errors.append(f"{key}: confusion_matrix sum {cm_sum} != {EXPECTED_TEST_ROWS}")
        roc = model.get("roc_curve", {})
        if len(roc.get("fpr", [])) > 50 or len(roc.get("fpr", [])) != len(roc.get("tpr", [])):
            errors.append(f"{key}: roc_curve invalid or exceeds 50 points")

    parity = data.get("parity_report", {})
    if parity.get("label_mismatches") != 0:
        errors.append("parity_report.label_mismatches must be 0")
    if parity.get("max_prob_diff", 1.0) >= MAX_PARITY_PROB_DIFF:
        errors.append(f"parity_report.max_prob_diff must be < {MAX_PARITY_PROB_DIFF}")
    if parity.get("samples_tested", 0) < MIN_PARITY_SAMPLES:
        errors.append(f"parity_report.samples_tested must be >= {MIN_PARITY_SAMPLES}")

    if "error_analysis" in data:
        ea = data["error_analysis"]
        bc = ea.get("bayes_ceiling", {})
        if not bc.get("explanation") or bc.get("theoretical_max_accuracy_pct", 0) <= 0:
            errors.append("error_analysis.bayes_ceiling invalid")
        if not ea.get("oof_threshold_sweep"):
            errors.append("error_analysis.oof_threshold_sweep must be non-empty")
    return errors


def _validate_tree(tree: dict[str, Any], label: str) -> list[str]:
    """Check equal-length parallel arrays and valid probability pairs in a compact tree."""
    keys = ("feature", "threshold", "children_left", "children_right", "probs")
    lengths = [len(tree.get(k, [])) for k in keys]
    if lengths[0] == 0 or len(set(lengths)) != 1:
        return [f"{label}: inconsistent or empty tree node arrays"]
    n_nodes = lengths[0]
    for idx, prob_pair in enumerate(tree["probs"]):
        if len(prob_pair) != 2 or abs(sum(prob_pair) - 1.0) > 1e-4:
            return [f"{label}.probs[{idx}]: must be normalized [p0, p1]"]
    for side in ("children_left", "children_right"):
        for idx, child in enumerate(tree[side]):
            if child != -1 and not (0 <= child < n_nodes):
                return [f"{label}.{side}[{idx}]: out-of-range node index {child}"]
    return []


def validate_inference_models(data: dict[str, Any], raw_size_bytes: int) -> list[str]:
    """Validate inference_models.json size budget, feature_order, labels, and model blocks."""
    errors = validate_no_nan_inf(data, "inference_models")
    if raw_size_bytes >= MAX_INFERENCE_BYTES:
        errors.append(f"inference_models.json size {raw_size_bytes} bytes must be < 1 MB")
    if tuple(data.get("feature_order", [])) != CANONICAL_FEATURE_ORDER:
        errors.append("feature_order does not match canonical 16-feature contract")
    if data.get("target_labels") != {"1": "Berisiko Terlambat", "0": "Diprediksi Tepat Waktu"}:
        errors.append("target_labels must map 1->Berisiko Terlambat and 0->Diprediksi Tepat Waktu")

    models = data.get("models", {})
    nb = models.get("naive_bayes", {})
    scaler = nb.get("scaler", {})
    if len(scaler.get("mean", [])) != 16 or len(scaler.get("scale", [])) != 16:
        errors.append("naive_bayes.scaler mean/scale must each have length 16")
    theta = nb.get("theta", [])
    var = nb.get("var", [])
    if (
        len(nb.get("class_prior", [])) != 2
        or len(theta) != 2
        or len(var) != 2
        or any(len(row) != 16 for row in theta)
        or any(len(row) != 16 for row in var)
    ):
        errors.append("naive_bayes class_prior/theta/var must match [2] and [2, 16]")

    errors.extend(_validate_tree(models.get("decision_tree", {}), "decision_tree"))

    rf = models.get("random_forest", {})
    trees = rf.get("trees", [])
    n_est = rf.get("n_estimators", 0)
    if not (20 <= n_est <= 30) or len(trees) != n_est:
        errors.append("random_forest must have 20..30 trees matching n_estimators")
    for idx, tree in enumerate(trees):
        errors.extend(_validate_tree(tree, f"random_forest.trees[{idx}]"))
    return errors


def validate_parity_golden_set(data: dict[str, Any]) -> list[str]:
    """Validate parity_golden_set.json sample count, raw features, and expected outputs."""
    errors = validate_no_nan_inf(data, "parity_golden_set")
    samples = data.get("samples", [])
    count = data.get("sample_count", 0)
    if count < MIN_PARITY_SAMPLES or len(samples) != count:
        errors.append(f"parity_golden_set requires >= {MIN_PARITY_SAMPLES} matching samples")
        return errors

    for idx, sample in enumerate(samples):
        feats = sample.get("features", {})
        missing = [f for f in RAW_INPUT_FIELDS if f not in feats]
        if missing:
            errors.append(f"samples[{idx}] missing features: {missing}")
            break
        if sample.get("actual_target") not in (0, 1):
            errors.append(f"samples[{idx}].actual_target must be 0 or 1")
            break
        expected = sample.get("expected", {})
        for model_key in EDGE_MODEL_KEYS:
            entry = expected.get(model_key, {})
            if entry.get("prediction_code") not in (0, 1):
                errors.append(f"samples[{idx}].expected.{model_key} invalid")
                return errors
    return errors


def _load_json(path: Path) -> tuple[dict[str, Any] | None, int, str | None]:
    if not path.exists():
        return None, 0, f"Missing file: {path}"
    raw = path.read_bytes()
    try:
        # Reject NaN/Infinity tokens at parse time in addition to recursive checks.
        def _reject_constant(token: str) -> Any:
            raise ValueError(f"Forbidden JSON constant: {token}")

        parsed = json.loads(raw.decode("utf-8"), parse_constant=_reject_constant)
        return parsed, len(raw), None
    except (UnicodeDecodeError, json.JSONDecodeError, ValueError) as exc:
        return None, len(raw), f"Invalid JSON in {path}: {exc}"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Validate ShipGuard notebook and JSON artifacts.")
    parser.add_argument("--notebook", type=Path, help="Path to Colab .ipynb file to validate.")
    parser.add_argument("--artifacts-dir", type=Path, help="Directory holding the 3 production JSON files.")
    parser.add_argument("--fixtures-dir", type=Path, help="Directory holding parity_golden_set.json.")
    args = parser.parse_args(argv)

    if not any((args.notebook, args.artifacts_dir, args.fixtures_dir)):
        parser.error("Provide --notebook and/or --artifacts-dir / --fixtures-dir.")

    all_errors: list[str] = []
    if args.notebook:
        all_errors.extend(validate_notebook(args.notebook))

    if args.artifacts_dir:
        for fname, fn in (
            ("eda_summary.json", lambda d, _s: validate_eda_summary(d)),
            ("model_evaluation.json", lambda d, _s: validate_model_evaluation(d)),
            ("inference_models.json", validate_inference_models),
        ):
            data, size, load_err = _load_json(args.artifacts_dir / fname)
            if load_err:
                all_errors.append(load_err)
            elif data is not None:
                all_errors.extend(fn(data, size))

    if args.fixtures_dir:
        data, _size, load_err = _load_json(args.fixtures_dir / "parity_golden_set.json")
        if load_err:
            all_errors.append(load_err)
        elif data is not None:
            all_errors.extend(validate_parity_golden_set(data))

    if all_errors:
        for err in all_errors:
            print(f"FAIL: {err}", file=sys.stderr)
        return 1

    print("PASS: All requested ShipGuard validations succeeded.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
