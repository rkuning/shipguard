from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Any

from flask import Blueprint, g, jsonify

from shipguard import __version__

health_bp = Blueprint("health", __name__, url_prefix="/api")


@lru_cache(maxsize=2)
def _load_openapi_json(openapi_path: str) -> dict[str, Any]:
    return json.loads(Path(openapi_path).read_text(encoding="utf-8"))


@health_bp.get("/health")
def get_health():
    artifacts = g.artifacts
    repo = g.repository
    cache = g.cache
    return jsonify(
        {
            "status": "ok",
            "version": __version__,
            "active_models": list(artifacts.active_models),
            "recommended_model": artifacts.recommended_model,
            "artifact_generated_at": artifacts.generated_at,
            "storage": {
                "backend": repo.backend_name,
                "ready": True,
            },
            "cache": {
                "backend": cache.backend_name,
                "prefix": cache.prefix,
                "ready": cache.backend_name != "disabled",
            },
        }
    )


@health_bp.get("/openapi.json")
def get_openapi_spec():
    spec_path = str((g.settings.openapi_dir / "openapi.json").resolve())
    return jsonify(_load_openapi_json(spec_path))
