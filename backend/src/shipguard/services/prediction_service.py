from __future__ import annotations

from collections.abc import Mapping
from typing import Any

from shipguard.ml.inference import PredictionOutcome, predict_one
from shipguard.ml.loader import ArtifactStore
from shipguard.repositories.base import CacheStore, PredictionRepository

ANALYTICS_CACHE_TTL_S = 3600
HISTORY_SUMMARY_TTL_S = 30


class PredictionService:
    def __init__(
        self,
        artifacts: ArtifactStore,
        repository: PredictionRepository,
        cache: CacheStore,
    ) -> None:
        self._artifacts = artifacts
        self._repo = repository
        self._cache = cache

    def get_eda(self) -> dict[str, Any]:
        cache_id = f"eda:{self._artifacts.generated_at}"
        cached = self._cache.get_json("cache", cache_id)
        if isinstance(cached, dict):
            return cached
        data = self._artifacts.eda_summary
        self._cache.set_json("cache", cache_id, data, ANALYTICS_CACHE_TTL_S)
        return data

    def get_evaluation(self) -> dict[str, Any]:
        cache_id = f"eval:{self._artifacts.generated_at}"
        cached = self._cache.get_json("cache", cache_id)
        if isinstance(cached, dict):
            return cached
        data = self._artifacts.model_evaluation
        self._cache.set_json("cache", cache_id, data, ANALYTICS_CACHE_TTL_S)
        return data

    def predict_single(self, model_key: str, features: Mapping[str, Any]) -> dict[str, Any]:
        outcome = predict_one(model_key, features, self._artifacts.inference_models)
        batch_id, record_ids = self._persist(model_key, "single", [(features, outcome)])
        payload = outcome.to_public_dict()
        payload["batch_id"] = batch_id
        payload["record_id"] = record_ids[0]
        return payload

    def predict_batch(self, model_key: str, items: tuple[dict[str, Any], ...]) -> dict[str, Any]:
        pairs: list[tuple[Mapping[str, Any], PredictionOutcome]] = [
            (item, predict_one(model_key, item, self._artifacts.inference_models)) for item in items
        ]
        batch_id, record_ids = self._persist(model_key, "batch_csv", pairs)

        delayed_count = sum(1 for _, out in pairs if out.prediction_code == 1)
        total = len(pairs)
        on_time_count = total - delayed_count
        results = []
        for idx, ((_, out), rec_id) in enumerate(zip(pairs, record_ids)):
            entry = out.to_public_dict()
            entry.pop("model_used", None)
            entry["record_id"] = rec_id
            entry["row_index"] = idx
            results.append(entry)

        return {
            "batch_id": batch_id,
            "model_used": model_key,
            "summary": {
                "total_items": total,
                "terlambat_count": delayed_count,
                "tepat_waktu_count": on_time_count,
                "terlambat_pct": round(delayed_count / total * 100.0, 2),
            },
            "results": results,
        }

    def get_history(
        self,
        limit: int,
        offset: int,
        risk_level: str | None,
        model_key: str | None,
    ) -> dict[str, Any]:
        page = self._repo.list_history(limit=limit, offset=offset, risk_level=risk_level, model_key=model_key)
        summary = self._cache.get_json("cache", "history:summary")
        if not isinstance(summary, dict):
            summary = self._repo.get_summary()
            self._cache.set_json("cache", "history:summary", summary, HISTORY_SUMMARY_TTL_S)
        return {
            "items": page["items"],
            "summary": summary,
            "meta": page["meta"],
        }

    def _persist(
        self,
        model_key: str,
        source_type: str,
        pairs: list[tuple[Mapping[str, Any], PredictionOutcome]],
    ) -> tuple[str, list[str]]:
        self._repo.ensure_model_artifacts(self._artifacts.inference_models)
        batch_id, record_ids = self._repo.save_prediction_batch(model_key, source_type, pairs)
        self._cache.delete("cache", "history:summary")
        return batch_id, record_ids
