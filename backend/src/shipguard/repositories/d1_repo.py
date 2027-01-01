from __future__ import annotations

import uuid
from collections.abc import Callable, Mapping
from typing import Any

from shipguard.ml.inference import PredictionOutcome
from shipguard.repositories import sql_queries as q


def _default_run_sync(awaitable: Any) -> Any:
    # Cloudflare Python Workers bridges async JS D1 calls into sync WSGI via JSPI.
    from pyodide.ffi import run_sync  # type: ignore[import-not-found]

    return run_sync(awaitable)


def _extract_rows(d1_result: Any) -> list[dict[str, Any]]:
    raw = getattr(d1_result, "results", d1_result)
    if hasattr(raw, "to_py"):
        raw = raw.to_py()
    return [dict(item) for item in (raw or [])]


class D1PredictionRepository:
    backend_name = "d1"

    def __init__(self, db_binding: Any, sync_runner: Callable[[Any], Any] | None = None) -> None:
        self._db = db_binding
        self._run_sync = sync_runner or _default_run_sync

    def _run(self, sql: str, params: tuple[Any, ...]) -> None:
        stmt = self._db.prepare(sql).bind(*params)
        self._run_sync(stmt.run())

    def _all(self, sql: str, params: tuple[Any, ...] = ()) -> list[dict[str, Any]]:
        stmt = self._db.prepare(sql).bind(*params) if params else self._db.prepare(sql)
        return _extract_rows(self._run_sync(stmt.all()))

    def ensure_model_artifacts(self, inference_models: Mapping[str, Any]) -> None:
        now = q.utc_now_iso()
        schema_ver = str(inference_models["schema_version"])
        gen_at = str(inference_models["generated_at"])
        params_list = [
            (model_key, q.MODEL_DISPLAY_NAMES.get(model_key, model_key), schema_ver, gen_at, now)
            for model_key in inference_models["active_models"]
        ]
        if hasattr(self._db, "batch"):
            prepared = [self._db.prepare(q.UPSERT_MODEL_ARTIFACT).bind(*p) for p in params_list]
            self._run_sync(self._db.batch(prepared))
        else:
            for params in params_list:
                self._run(q.UPSERT_MODEL_ARTIFACT, params)

    def save_prediction_batch(
        self,
        model_key: str,
        source_type: str,
        items: list[tuple[Mapping[str, Any], PredictionOutcome]],
    ) -> tuple[str, list[str]]:
        rows = self._all(q.SELECT_MODEL_ARTIFACT_ID, (model_key,))
        if not rows:
            raise RuntimeError(f"Model artifact metadata not registered: {model_key}")
        artifact_id = int(rows[0]["id"])

        batch_id = str(uuid.uuid4())
        now = q.utc_now_iso()
        delayed = sum(1 for _, out in items if out.prediction_code == 1)
        on_time = len(items) - delayed

        statements: list[tuple[str, tuple[Any, ...]]] = [
            (q.INSERT_BATCH, (batch_id, artifact_id, source_type, len(items), delayed, on_time, now))
        ]
        record_ids: list[str] = []
        for idx, (feat, out) in enumerate(items):
            rec_id = str(uuid.uuid4())
            record_ids.append(rec_id)
            statements.append(
                (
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
            )

        if hasattr(self._db, "batch"):
            prepared = [self._db.prepare(sql).bind(*params) for sql, params in statements]
            self._run_sync(self._db.batch(prepared))
        else:
            for sql, params in statements:
                self._run(sql, params)
        return batch_id, record_ids

    def list_history(
        self,
        limit: int,
        offset: int,
        risk_level: str | None,
        model_key: str | None,
    ) -> dict[str, Any]:
        filter_params = (risk_level, risk_level, model_key, model_key)
        count_rows = self._all(q.COUNT_HISTORY, filter_params)
        total = int(count_rows[0]["total"]) if count_rows else 0
        rows = self._all(q.SELECT_HISTORY, (*filter_params, limit, offset))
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
        rows = self._all(q.SELECT_SUMMARY)
        return q.row_to_summary(rows[0] if rows else None)
