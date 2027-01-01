from __future__ import annotations

import json
from pathlib import Path

import yaml
from flask.testing import FlaskClient

from shipguard.app import create_app
from shipguard.config import Settings
from shipguard.repositories.base import RateLimitResult
from shipguard.repositories.redis_cache import NullCache
from shipguard.repositories.sqlite_repo import SQLitePredictionRepository

BACKEND_DIR = Path(__file__).resolve().parents[1]

SAMPLE_FEATURES = {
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


class _BlockingRateLimitCache(NullCache):
    def check_rate_limit(self, client_ip: str, limit: int, window_seconds: int = 60) -> RateLimitResult:
        return RateLimitResult(allowed=False, limit=limit, remaining=0, retry_after=19)


def test_health_and_security_headers(client: FlaskClient) -> None:
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.headers["X-Content-Type-Options"] == "nosniff"
    assert resp.headers["X-Request-Id"]
    body = resp.get_json()
    assert body["status"] == "ok"
    assert body["recommended_model"] == "random_forest"
    assert body["active_models"] == ["naive_bayes", "decision_tree", "random_forest"]
    assert body["storage"]["ready"] is True
    assert body["cache"]["prefix"] == "shipguard"


def test_openapi_endpoint_matches_yaml_contract(client: FlaskClient) -> None:
    resp = client.get("/openapi.json")
    assert resp.status_code == 200
    served = resp.get_json()
    assert served["openapi"] == "3.1.0"
    yaml_doc = yaml.safe_load((BACKEND_DIR / "openapi" / "openapi.yaml").read_text(encoding="utf-8"))
    assert served == yaml_doc


def test_root_index_and_swagger_ui_docs(client: FlaskClient) -> None:
    root = client.get("/")
    assert root.status_code == 200
    body = root.get_json()
    assert body["docs"] == "/docs"
    assert body["openapi"] == "/openapi.json"
    assert body["health"] == "/health"

    docs = client.get("/docs")
    assert docs.status_code == 200
    assert "text/html" in docs.content_type
    html = docs.get_data(as_text=True)
    assert "swagger-ui-dist@5.18.2" in html
    assert 'url: "/openapi.json"' in html


def test_workers_bundled_json_matches_source_artifacts() -> None:
    bundled_dir = BACKEND_DIR / "src" / "shipguard" / "data"
    expected_pairs = [
        (BACKEND_DIR / "artifacts" / "eda_summary.json", bundled_dir / "eda_summary.json"),
        (BACKEND_DIR / "artifacts" / "model_evaluation.json", bundled_dir / "model_evaluation.json"),
        (BACKEND_DIR / "artifacts" / "inference_models.json", bundled_dir / "inference_models.json"),
        (BACKEND_DIR / "openapi" / "openapi.json", bundled_dir / "openapi.json"),
    ]
    for source_path, bundled_path in expected_pairs:
        assert bundled_path.read_bytes() == source_path.read_bytes(), f"Out of sync: {bundled_path.name}"


def test_eda_and_evaluation_endpoints(client: FlaskClient) -> None:
    eda_resp = client.get("/v1/eda")
    assert eda_resp.status_code == 200
    assert eda_resp.get_json()["dataset"]["total_rows"] == 10999

    sec_resp = client.get("/v1/eda?section=target_distribution")
    assert sec_resp.status_code == 200
    assert sec_resp.get_json()["terlambat"]["count"] == 6563

    missing_sec = client.get("/v1/eda?section=unknown_key")
    assert missing_sec.status_code == 404
    assert missing_sec.get_json()["error"]["code"] == "NOT_FOUND"

    eval_resp = client.get("/v1/models/evaluation")
    assert eval_resp.status_code == 200
    eval_data = eval_resp.get_json()
    assert len(eval_data["models"]) == 4
    knn = next(m for m in eval_data["models"] if m["key"] == "knn")
    assert knn["edge_enabled"] is False
    assert "error_analysis" in eval_data


def test_predict_single_batch_and_history_flow(client: FlaskClient) -> None:
    single = client.post("/v1/predict", json={"model": "random_forest", "features": SAMPLE_FEATURES})
    assert single.status_code == 200
    assert "X-RateLimit-Limit" in single.headers
    s_body = single.get_json()
    assert s_body["batch_id"] and s_body["record_id"]
    assert s_body["prediction_code"] == 1
    assert s_body["prediction_label"] == "Berisiko Terlambat"
    assert s_body["risk_level"] == "Tinggi"

    batch = client.post("/v1/predict/batch", json={"model": "decision_tree", "items": [SAMPLE_FEATURES] * 3})
    assert batch.status_code == 200
    b_body = batch.get_json()
    assert b_body["summary"]["total_items"] == 3
    assert len(b_body["results"]) == 3
    assert [r["row_index"] for r in b_body["results"]] == [0, 1, 2]

    history = client.get("/v1/predictions/history?limit=10&offset=0")
    assert history.status_code == 200
    h_body = history.get_json()
    assert h_body["meta"]["total"] == 4
    assert h_body["summary"]["total_records"] == 4

    filtered = client.get("/v1/predictions/history?model=random_forest&risk_level=Tinggi")
    assert filtered.status_code == 200
    assert filtered.get_json()["meta"]["total"] == 1


def test_predict_rejects_knn_invalid_json_and_oversized_batch(client: FlaskClient) -> None:
    knn_resp = client.post("/v1/predict", json={"model": "knn", "features": SAMPLE_FEATURES})
    assert knn_resp.status_code == 400
    assert knn_resp.get_json()["error"]["code"] == "VALIDATION_ERROR"

    malformed = client.post("/v1/predict", data="{bad json", content_type="application/json")
    assert malformed.status_code == 400
    assert malformed.get_json()["error"]["code"] == "VALIDATION_ERROR"

    over_batch = client.post("/v1/predict/batch", json={"model": "random_forest", "items": [SAMPLE_FEATURES] * 101})
    assert over_batch.status_code == 400
    assert over_batch.get_json()["error"]["code"] == "VALIDATION_ERROR"

    huge_body = '{"model":"random_forest","pad":"' + ("x" * (260 * 1024)) + '"}'
    too_large = client.post("/v1/predict", data=huge_body, content_type="application/json")
    assert too_large.status_code == 413
    assert too_large.get_json()["error"]["code"] == "PAYLOAD_TOO_LARGE"


def test_cors_allowlist_and_unknown_route(client: FlaskClient) -> None:
    preflight = client.options("/v1/predict", headers={"Origin": "http://localhost:5173"})
    assert preflight.status_code == 204
    assert preflight.headers["Access-Control-Allow-Origin"] == "http://localhost:5173"

    disallowed = client.get("/health", headers={"Origin": "https://evil.example"})
    assert disallowed.status_code == 200
    assert "Access-Control-Allow-Origin" not in disallowed.headers

    not_found = client.get("/v1/nonexistent")
    assert not_found.status_code == 404
    assert not_found.get_json()["error"]["code"] == "NOT_FOUND"
    assert client.get("/api/health").status_code == 404


def test_rate_limit_429_and_internal_error_hides_traceback(tmp_path: Path) -> None:
    settings = Settings.from_mapping({"SQLITE_DB_PATH": str(tmp_path / "rl.db")})
    repo = SQLitePredictionRepository(settings.sqlite_db_path, settings.migrations_dir / "001_initial_schema.sql")
    app = create_app(settings=settings, repository=repo, cache=_BlockingRateLimitCache())

    @app.get("/v1/_boom")
    def _boom() -> str:
        raise RuntimeError("sensitive internal stack message")

    with app.test_client() as test_client:
        rl_resp = test_client.post("/v1/predict", json={"model": "random_forest", "features": SAMPLE_FEATURES})
        assert rl_resp.status_code == 429
        assert rl_resp.headers["Retry-After"] == "19"
        assert rl_resp.get_json()["error"]["code"] == "RATE_LIMIT_EXCEEDED"

        boom_resp = test_client.get("/v1/_boom")
        assert boom_resp.status_code == 500
        raw_text = json.dumps(boom_resp.get_json())
        assert "sensitive internal stack message" not in raw_text
        assert boom_resp.get_json()["error"]["code"] == "INTERNAL_ERROR"


class _InMemoryCache(NullCache):
    backend_name = "memory_test"

    def __init__(self, prefix: str = "shipguard") -> None:
        super().__init__(prefix=prefix)
        self.data: dict[str, object] = {}
        self.seen_ips: list[str] = []

    def get_json(self, domain: str, identifier: str):
        return self.data.get(f"{domain}:{identifier}")

    def set_json(self, domain: str, identifier: str, value, ttl_seconds: int) -> None:
        self.data[f"{domain}:{identifier}"] = value

    def delete(self, domain: str, identifier: str) -> None:
        self.data.pop(f"{domain}:{identifier}", None)

    def check_rate_limit(self, client_ip: str, limit: int, window_seconds: int = 60) -> RateLimitResult:
        self.seen_ips.append(client_ip)
        return RateLimitResult(allowed=True, limit=limit, remaining=limit - 1, retry_after=0)


def test_cache_hits_invalidation_and_workers_env_headers(tmp_path: Path) -> None:
    cache = _InMemoryCache(prefix="shipguard")
    settings = Settings.from_mapping({"SQLITE_DB_PATH": str(tmp_path / "cache_test.db")})
    repo = SQLitePredictionRepository(settings.sqlite_db_path, settings.migrations_dir / "001_initial_schema.sql")
    app = create_app(settings=settings, repository=repo, cache=cache)

    with app.test_client() as test_client:
        assert test_client.get("/v1/eda").status_code == 200
        assert test_client.get("/v1/eda").status_code == 200
        assert test_client.get("/v1/models/evaluation").status_code == 200
        assert test_client.get("/v1/models/evaluation").status_code == 200
        assert test_client.get("/v1/predictions/history").status_code == 200
        assert "cache:history:summary" in cache.data

        pred = test_client.post(
            "/v1/predict",
            json={"model": "random_forest", "features": SAMPLE_FEATURES},
            headers={"CF-Connecting-IP": "198.51.100.24"},
        )
        assert pred.status_code == 200
        assert pred.headers["Cache-Control"] == "no-store"
        assert pred.headers["Referrer-Policy"] == "no-referrer"
        assert cache.seen_ips[-1] == "198.51.100.24"
        assert "cache:history:summary" not in cache.data

        class _WorkersEnv:
            APP_ENV = "production"
            CORS_ORIGINS = "https://shipguard.pages.dev"
            REDIS_KEY_PREFIX = "shipguard_cf"
            RATE_LIMIT_PER_MINUTE = "60"
            DB = None

        env_resp = test_client.get(
            "/health",
            environ_base={"workers.env": _WorkersEnv()},
            headers={"Origin": "https://shipguard.pages.dev"},
        )
        assert env_resp.status_code == 200
        assert env_resp.headers["Access-Control-Allow-Origin"] == "https://shipguard.pages.dev"
