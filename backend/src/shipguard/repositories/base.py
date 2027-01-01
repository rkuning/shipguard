from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any, Protocol

from shipguard.ml.inference import PredictionOutcome


@dataclass(frozen=True)
class RateLimitResult:
    allowed: bool
    limit: int
    remaining: int
    retry_after: int = 0


class PredictionRepository(Protocol):
    backend_name: str

    def ensure_model_artifacts(self, inference_models: Mapping[str, Any]) -> None: ...

    def save_prediction_batch(
        self,
        model_key: str,
        source_type: str,
        items: list[tuple[Mapping[str, Any], PredictionOutcome]],
    ) -> tuple[str, list[str]]: ...

    def list_history(
        self,
        limit: int,
        offset: int,
        risk_level: str | None,
        model_key: str | None,
    ) -> dict[str, Any]: ...

    def get_summary(self) -> dict[str, int]: ...


class CacheStore(Protocol):
    backend_name: str
    prefix: str

    def get_json(self, domain: str, identifier: str) -> Any | None: ...

    def set_json(self, domain: str, identifier: str, value: Any, ttl_seconds: int) -> None: ...

    def delete(self, domain: str, identifier: str) -> None: ...

    def check_rate_limit(self, client_ip: str, limit: int, window_seconds: int = 60) -> RateLimitResult: ...
