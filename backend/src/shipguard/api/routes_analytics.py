from __future__ import annotations

from flask import Blueprint, g, jsonify, request

from shipguard.errors import NotFoundError

analytics_bp = Blueprint("analytics", __name__, url_prefix="/api")


@analytics_bp.get("/eda")
def get_eda():
    data = g.prediction_service.get_eda()
    section = request.args.get("section", "").strip()
    if not section:
        return jsonify(data)
    if section not in data:
        raise NotFoundError(f"EDA section not found: {section}")
    return jsonify(data[section])


@analytics_bp.get("/models/evaluation")
def get_model_evaluation():
    return jsonify(g.prediction_service.get_evaluation())
