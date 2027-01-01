from __future__ import annotations

import math
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any

from shipguard.ml.advisor import build_recommendation, classify_risk_level
from shipguard.ml.encoder import encode_features


@dataclass(frozen=True)
class PredictionOutcome:
    model_used: str
    prediction_code: int
    prediction_label: str
    prob_terlambat: float
    prob_tepat_waktu: float
    risk_level: str
    recommendation: str

    def to_public_dict(self) -> dict[str, Any]:
        return {
            "model_used": self.model_used,
            "prediction_code": self.prediction_code,
            "prediction_label": self.prediction_label,
            "probability": {
                "terlambat": round(self.prob_terlambat, 4),
                "tepat_waktu": round(self.prob_tepat_waktu, 4),
            },
            "risk_level": self.risk_level,
            "recommendation": self.recommendation,
        }


def _predict_naive_bayes(vec: list[float], model: Mapping[str, Any]) -> tuple[int, float, float]:
    mean = model["scaler"]["mean"]
    scale = model["scaler"]["scale"]
    scaled = [(vec[idx] - mean[idx]) / scale[idx] for idx in range(len(vec))]

    jll: list[float] = []
    for cls_idx in range(2):
        prior_log = math.log(model["class_prior"][cls_idx])
        theta = model["theta"][cls_idx]
        var = model["var"][cls_idx]
        log_det = -0.5 * sum(math.log(2.0 * math.pi * var[idx]) for idx in range(len(vec)))
        quad = -0.5 * sum(((scaled[idx] - theta[idx]) ** 2) / var[idx] for idx in range(len(vec)))
        jll.append(prior_log + log_det + quad)

    max_jll = max(jll[0], jll[1])
    exp0 = math.exp(jll[0] - max_jll)
    exp1 = math.exp(jll[1] - max_jll)
    denom = exp0 + exp1
    pred_code = 1 if jll[1] > jll[0] else 0
    return pred_code, exp0 / denom, exp1 / denom


def _traverse_tree(vec: list[float], tree: Mapping[str, Any]) -> tuple[float, float]:
    node = 0
    left = tree["children_left"]
    right = tree["children_right"]
    feature = tree["feature"]
    threshold = tree["threshold"]
    while left[node] != -1:
        node = left[node] if vec[feature[node]] <= threshold[node] else right[node]
    p0, p1 = tree["probs"][node]
    return float(p0), float(p1)


def predict_one(
    model_key: str,
    features: Mapping[str, Any],
    inference_models: Mapping[str, Any],
) -> PredictionOutcome:
    vec = encode_features(features, inference_models["encoding_spec"])
    model = inference_models["models"][model_key]

    if model_key == "naive_bayes":
        pred_code, p0, p1 = _predict_naive_bayes(vec, model)
    elif model_key == "decision_tree":
        p0, p1 = _traverse_tree(vec, model)
        pred_code = 1 if p1 > p0 else 0
    elif model_key == "random_forest":
        trees = model["trees"]
        sum_p0 = 0.0
        sum_p1 = 0.0
        for tree in trees:
            tp0, tp1 = _traverse_tree(vec, tree)
            sum_p0 += tp0
            sum_p1 += tp1
        count = len(trees)
        p0 = sum_p0 / count
        p1 = sum_p1 / count
        pred_code = 1 if p1 > p0 else 0
    else:
        raise ValueError(f"Unsupported edge model: {model_key}")

    # Reached.on.Time_Y.N uses inverted semantics: 1 is delayed, 0 is on time.
    target_labels = inference_models["target_labels"]
    label = str(target_labels[str(pred_code)])
    return PredictionOutcome(
        model_used=model_key,
        prediction_code=pred_code,
        prediction_label=label,
        prob_terlambat=p1,
        prob_tepat_waktu=p0,
        risk_level=classify_risk_level(p1),
        recommendation=build_recommendation(features, pred_code, p1),
    )
