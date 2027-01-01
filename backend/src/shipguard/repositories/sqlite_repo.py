from __future__ import annotations

import sqlite3
import uuid
from collections.abc import Iterator, Mapping
from contextlib import contextmanager
from pathlib import Path
from typing import Any

from shipguard.ml.inference import PredictionOutcome
from shipguard.repositories import sql_queries as q


class SQLitePredictionRepository:
    backend_name = "sqlite"

    def __init__(self, db_path: str, migration_path: Path) -> None:
        self._db_path = db_path
        self._shared_conn: sqlite3.Connection | None = None
        if db_path == ":memory:":
            self._shared_conn = self._open_connection()
        self._apply_migration(migration_path)

    def _open_connection(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self._db_path, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON;")
        return conn

    @contextmanager
    def _connection(self) -> Iterator[sqlite3.Connection]:
        if self._shared_conn is not None:
            yield self._shared_conn
            self._shared_conn.commit()
            return
        conn = self._open_connection()
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    def _apply_migration(self, migration_path: Path) -> None:
        ddl = migration_path.read_text(encoding="utf-8")
        with self._connection() as conn:
            conn.executescript(ddl)
            conn.execute("PRAGMA foreign_keys = ON;")

    def ensure_model_artifacts(self, inference_models: Mapping[str, Any]) -> None:
        now = q.utc_now_iso()
        schema_ver = str(inference_models["schema_version"])
        gen_at = str(inference_models["generated_at"])
        with self._connection() as conn:
            for model_key in inference_models["active_models"]:
                display = q.MODEL_DISPLAY_NAMES.get(model_key, model_key)
                conn.execute(q.UPSERT_MODEL_ARTIFACT, (model_key, display, schema_ver, gen_at, now))

    def save_prediction_batch(
        self,
        model_key: str,
        source_type: str,
        items: list[tuple[Mapping[str, Any], PredictionOutcome]],
    ) -> tuple[str, list[str]]:
        batch_id = str(uuid.uuid4())
        now = q.utc_now_iso()
        delayed = sum(1 for _, out in items if out.prediction_code == 1)
        on_time = len(items) - delayed
        record_ids: list[str] = []

        with self._connection() as conn:
            row = conn.execute(q.SELECT_MODEL_ARTIFACT_ID, (model_key,)).fetchone()
            if row is None:
                raise RuntimeError(f"Model artifact metadata not registered: {model_key}")
            artifact_id = int(row["id"])

            conn.execute(q.INSERT_BATCH, (batch_id, artifact_id, source_type, len(items), delayed, on_time, now))
            for idx, (feat, out) in enumerate(items):
                rec_id = str(uuid.uuid4())
                record_ids.append(rec_id)
                conn.execute(
                    q.INSERT_RECORD,
                    (
                        rec_id,
                        batch_id,
                        idx,
                        str(feat["Warehouse_block"]),
                        str(feat["Mode_of_Shipment"]),
                        int(feat["Customer_care_calls"]),
                        int(feat["Customer_rating"]),
                        float(feat["Cost_of_the_Product"]),
                        int(feat["Prior_purchases"]),
                        str(feat["Product_importance"]),
                        str(feat["Gender"]),
                        float(feat["Discount_offered"]),
                        float(feat["Weight_in_gms"]),
                        int(out.prediction_code),
                        out.prediction_label,
                        float(out.prob_terlambat),
                        float(out.prob_tepat_waktu),
                        out.risk_level,
                        out.recommendation,
                        now,
                    ),
                )
        return batch_id, record_ids

    def list_history(
        self,
        limit: int,
        offset: int,
        risk_level: str | None,
        model_key: str | None,
    ) -> dict[str, Any]:
        filter_params = (risk_level, risk_level, model_key, model_key)
        with self._connection() as conn:
            count_row = conn.execute(q.COUNT_HISTORY, filter_params).fetchone()
            total = int(count_row["total"]) if count_row else 0
            rows = conn.execute(q.SELECT_HISTORY, (*filter_params, limit, offset)).fetchall()

        items = [q.row_to_history_item(row) for row in rows]
        return {
            "items": items,
            "meta": {
                "total": total,
                "limit": limit,
                "offset": offset,
                "has_next": offset + len(items) < total,
            },
        }

    def get_summary(self) -> dict[str, int]:
        with self._connection() as conn:
            row = conn.execute(q.SELECT_SUMMARY).fetchone()
        return q.row_to_summary(row)
