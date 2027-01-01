from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Any

from flask import Blueprint, Response, g, jsonify

from shipguard import __version__

health_bp = Blueprint("health", __name__)

_SWAGGER_HTML = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>ShipGuard API Docs</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.18.2/swagger-ui.css">
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.18.2/swagger-ui-bundle.js"></script>
  <script>
    window.addEventListener("DOMContentLoaded", function () {
      window.SwaggerUIBundle({
        url: "/openapi.json",
        dom_id: "#swagger-ui",
        deepLinking: true,
        docExpansion: "list",
        defaultModelsExpandDepth: 2,
        tryItOutEnabled: true
      });
    });
  </script>
</body>
</html>
"""


@lru_cache(maxsize=2)
def _load_openapi_json(openapi_path: str) -> dict[str, Any]:
    return json.loads(Path(openapi_path).read_text(encoding="utf-8"))


@health_bp.get("/")
def get_service_index():
    return jsonify(
        {
            "service": "ShipGuard Delivery Classification API",
            "version": __version__,
            "docs": "/docs",
            "openapi": "/openapi.json",
            "health": "/health",
        }
    )


@health_bp.get("/docs")
def get_swagger_docs():
    return Response(_SWAGGER_HTML, mimetype="text/html")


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
