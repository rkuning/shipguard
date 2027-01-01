from __future__ import annotations

import asyncio
import sqlite3
from pathlib import Path
from typing import Any

import pytest

from shipguard.ml.inference import PredictionOutcome
from shipguard.ml.loader import ArtifactStore
from shipguard.repositories.d1_repo import D1PredictionRepository
from shipguard.repositories.sqlite_repo import SQLitePredictionRepository

BACKEND_DIR = Path(__file__).resolve().parents[1]
MIGRATION_PATH = BACKEND_DIR / "migrations" / "001_initial_schema.sql"

SAMPLE_FEATURES = {
    "Warehouse_block": "F",
    "Mode_of_Shipment": "Ship",
    "Customer_care_calls": 4,
    "Customer_rating": 2,
    "Cost_of_the_Product": 245.0,
    "Prior_purchases": 3,
    "Product_importance": "medium",
    "Gender": "M",
    "Discount_offered": 35.0,
    "Weight_in_gms": 1850.0,
}


def _outcome(model_key: str, code: int, p_late: float, risk: str) -> PredictionOutcome:
    return PredictionOutcome(
        model_used=model_key,
        prediction_code=code,
        prediction_label="Berisiko Terlambat" if code == 1 else "Diprediksi Tepat Waktu",
        prob_terlambat=p_late,
        prob_tepat_waktu=round(1.0 - p_late, 4),
        risk_level=risk,
        recommendation="Rekomendasi operasional gudang.",
    )


class _FakeD1Result:
    def __init__(self, rows: list[dict[str, Any]]) -> None:
        self.results = rows


class _FakeD1Statement:
    def __init__(self, conn: sqlite3.Connection, sql: str) -> None:
        self._conn = conn
        self._sql = sql
        self._params: tuple[Any, ...] = ()

    def bind(self, *params: Any) -> _FakeD1Statement:
        self._params = params
        return self

    async def all(self) -> _FakeD1Result:
        cur = self._conn.execute(self._sql, self._params)
        cols = [d[0] for d in cur.description] if cur.description else []
        return _FakeD1Result([dict(zip(cols, row)) for row in cur.fetchall()])

    async def run(self) -> _FakeD1Result:
        self._conn.execute(self._sql, self._params)
        self._conn.commit()
        return _FakeD1Result([])


class _FakeD1Database:
    def __init__(self, schema_sql: str) -> None:
        self.conn = sqlite3.connect(":memory:")
        self.conn.execute("PRAGMA foreign_keys = ON;")
        self.conn.executescript(schema_sql)

    def prepare(self, sql: str) -> _FakeD1Statement:
        return _FakeD1Statement(self.conn, sql)


def test_sqlite_repo_3nf_save_filter_paginate_and_cascade(tmp_path: Path) -> None:
    artifacts = ArtifactStore.load(BACKEND_DIR / "artifacts")
    repo = SQLitePredictionRepository(str(tmp_path / "test.db"), MIGRATION_PATH)
    repo.ensure_model_artifacts(artifacts.inference_models)
    repo.ensure_model_artifacts(artifacts.inference_models)

    batch_1, rec_ids_1 = repo.save_prediction_batch(
        "random_forest",
        "single",
        [(SAMPLE_FEATURES, _outcome("random_forest", 1, 0.92, "Tinggi"))],
    )
    assert len(rec_ids_1) == 1

    batch_2, rec_ids_2 = repo.save_prediction_batch(
        "decision_tree",
        "batch_csv",
        [
            (SAMPLE_FEATURES, _outcome("decision_tree", 0, 0.42, "Rendah")),
            (SAMPLE_FEATURES, _outcome("decision_tree", 1, 0.58, "Sedang")),
        ],
    )
    assert len(rec_ids_2) == 2

    page = repo.list_history(limit=2, offset=0, risk_level=None, model_key=None)
    assert page["meta"] == {"total": 3, "limit": 2, "offset": 0, "has_next": True}
    assert len(page["items"]) == 2

    filtered = repo.list_history(limit=10, offset=0, risk_level="Tinggi", model_key="random_forest")
    assert filtered["meta"]["total"] == 1
    assert filtered["items"][0]["batch_id"] == batch_1

    summary = repo.get_summary()
    assert summary == {
        "total_records": 3,
        "terlambat_count": 2,
        "tepat_waktu_count": 1,
        "high_risk_count": 1,
        "medium_risk_count": 1,
        "low_risk_count": 1,
    }

    with sqlite3.connect(tmp_path / "test.db") as conn:
        conn.execute("PRAGMA foreign_keys = ON;")
        conn.execute("DELETE FROM prediction_batches WHERE id = ?", (batch_2,))
        conn.commit()
    assert repo.get_summary()["total_records"] == 1


def test_sqlite_schema_enforces_check_constraints_and_sqli_safety(tmp_path: Path) -> None:
    artifacts = ArtifactStore.load(BACKEND_DIR / "artifacts")
    repo = SQLitePredictionRepository(str(tmp_path / "check.db"), MIGRATION_PATH)
    repo.ensure_model_artifacts(artifacts.inference_models)

    malicious_filter = "Tinggi'; DROP TABLE prediction_records; --"
    res = repo.list_history(limit=10, offset=0, risk_level=malicious_filter, model_key=None)
    assert res["meta"]["total"] == 0

    with sqlite3.connect(tmp_path / "check.db") as conn:
        conn.execute("PRAGMA foreign_keys = ON;")
        with pytest.raises(sqlite3.IntegrityError):
            conn.execute(
                "INSERT INTO prediction_batches VALUES (?, ?, ?, ?, ?, ?, ?)",
                ("b-bad", 1, "single", 101, 101, 0, "2027-01-01T00:00:00Z"),
            )


class _FakeD1BatchDatabase(_FakeD1Database):
    async def batch(self, statements: list[_FakeD1Statement]) -> list[_FakeD1Result]:
        return [await stmt.run() for stmt in statements]


def test_d1_repository_adapter_works_with_async_binding() -> None:
    artifacts = ArtifactStore.load(BACKEND_DIR / "artifacts")
    fake_d1 = _FakeD1BatchDatabase(MIGRATION_PATH.read_text(encoding="utf-8"))
    repo = D1PredictionRepository(fake_d1, sync_runner=asyncio.run)
    repo.ensure_model_artifacts(artifacts.inference_models)

    batch_id, record_ids = repo.save_prediction_batch(
        "naive_bayes",
        "single",
        [(SAMPLE_FEATURES, _outcome("naive_bayes", 1, 0.99, "Tinggi"))],
    )
    assert batch_id and len(record_ids) == 1

    history = repo.list_history(limit=10, offset=0, risk_level="Tinggi", model_key="naive_bayes")
    assert history["meta"]["total"] == 1
    assert history["items"][0]["record_id"] == record_ids[0]
    assert repo.get_summary()["terlambat_count"] == 1
