from __future__ import annotations

import json
import logging
import uuid
from typing import Any

from flask import Flask, Response, g, jsonify, request
from werkzeug.exceptions import HTTPException

from shipguard.api.routes_analytics import analytics_bp
from shipguard.api.routes_health import health_bp
from shipguard.api.routes_predict import predict_bp
from shipguard.config import Settings
from shipguard.errors import ApiError, RateLimitError
from shipguard.ml.loader import ArtifactStore
from shipguard.repositories.base import CacheStore, PredictionRepository
from shipguard.repositories.d1_repo import D1PredictionRepository
from shipguard.repositories.redis_cache import NullCache, RedisKeyBuilder, UpstashRedisCache
from shipguard.services.prediction_service import PredictionService

logger = logging.getLogger("shipguard.app")


def _build_cache(settings: Settings) -> CacheStore:
    if settings.upstash_enabled and settings.upstash_redis_rest_url and settings.upstash_redis_rest_token:
        builder = RedisKeyBuilder(prefix=settings.redis_key_prefix, env=settings.app_env)
        return UpstashRedisCache(
            rest_url=settings.upstash_redis_rest_url,
            rest_token=settings.upstash_redis_rest_token,
            key_builder=builder,
        )
    return NullCache(prefix=settings.redis_key_prefix)


def _apply_cors(response: Response, settings: Settings) -> None:
    origin = request.headers.get("Origin", "").strip()
    if origin and origin in settings.cors_origins:
        response.headers["Access-Control-Allow-Origin"] = origin
        response.headers["Vary"] = "Origin"
        response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
        response.headers["Access-Control-Allow-Headers"] = "Content-Type, X-Request-Id"


MAX_REQUEST_BODY_BYTES = 256 * 1024


def create_app(
    settings: Settings | None = None,
    repository: PredictionRepository | None = None,
    cache: CacheStore | None = None,
) -> Flask:
    app = Flask(__name__)
    app.json.sort_keys = False
    # Bound request bodies to protect the 128 MB Cloudflare Workers memory ceiling.
    app.config["MAX_CONTENT_LENGTH"] = MAX_REQUEST_BODY_BYTES

    base_settings = settings or Settings.from_mapping()
    artifacts = ArtifactStore.load(base_settings.artifacts_dir)
    fallback_repo_holder: dict[str, PredictionRepository] = {}

    def _get_local_sqlite_repo() -> PredictionRepository:
        if "repo" not in fallback_repo_holder:
            from shipguard.repositories.sqlite_repo import SQLitePredictionRepository

            migration = base_settings.migrations_dir / "001_initial_schema.sql"
            fallback_repo_holder["repo"] = SQLitePredictionRepository(base_settings.sqlite_db_path, migration)
        return fallback_repo_holder["repo"]

    app.register_blueprint(health_bp)
    app.register_blueprint(analytics_bp)
    app.register_blueprint(predict_bp)

    @app.before_request
    def _bind_request_context() -> Response | None:
        g.request_id = request.headers.get("X-Request-Id", "").strip() or str(uuid.uuid4())
        workers_env = request.environ.get("workers.env")

        # Resolve per-request bindings so Workers isolates never share request state.
        req_settings = Settings.from_mapping(workers_env) if workers_env is not None else base_settings
        g.settings = req_settings
        g.artifacts = artifacts

        if request.method == "OPTIONS":
            return Response(status=204)

        if repository is not None:
            g.repository = repository
        elif workers_env is not None and getattr(workers_env, "DB", None) is not None:
            g.repository = D1PredictionRepository(workers_env.DB)
        else:
            g.repository = _get_local_sqlite_repo()

        g.cache = cache if cache is not None else _build_cache(req_settings)
        g.prediction_service = PredictionService(artifacts=artifacts, repository=g.repository, cache=g.cache)
        return None

    @app.after_request
    def _attach_headers(response: Response) -> Response:
        response.headers["X-Request-Id"] = getattr(g, "request_id", str(uuid.uuid4()))
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "no-referrer"
        if request.path.startswith("/api/predict"):
            response.headers["Cache-Control"] = "no-store"
        _apply_cors(response, getattr(g, "settings", base_settings))

        rl = getattr(g, "rate_limit", None)
        if rl is not None:
            response.headers["X-RateLimit-Limit"] = str(rl.limit)
            response.headers["X-RateLimit-Remaining"] = str(rl.remaining)
        return response

    @app.errorhandler(ApiError)
    def _handle_api_error(exc: ApiError):
        resp = jsonify(exc.to_payload())
        resp.status_code = exc.status_code
        if isinstance(exc, RateLimitError):
            resp.headers["Retry-After"] = str(exc.retry_after)
        return resp

    @app.errorhandler(HTTPException)
    def _handle_http_exception(exc: HTTPException):
        code_map = {
            404: "NOT_FOUND",
            405: "METHOD_NOT_ALLOWED",
            413: "PAYLOAD_TOO_LARGE",
        }
        code = code_map.get(exc.code or 400, "HTTP_ERROR")
        resp = jsonify({"error": {"code": code, "message": exc.description or "Request error."}})
        resp.status_code = exc.code or 400
        return resp

    @app.errorhandler(Exception)
    def _handle_unexpected(exc: Exception):
        logger.error(
            json.dumps(
                {
                    "event": "unhandled_exception",
                    "request_id": getattr(g, "request_id", "unknown"),
                    "path": request.path,
                    "error_type": type(exc).__name__,
                }
            )
        )
        resp = jsonify({"error": {"code": "INTERNAL_ERROR", "message": "An internal error occurred."}})
        resp.status_code = 500
        return resp

    return app
