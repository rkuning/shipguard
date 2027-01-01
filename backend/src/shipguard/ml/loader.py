from __future__ import annotations

import json
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any


def _load_json_strict(path: Path) -> dict[str, Any]:
    def _reject_constant(token: str) -> Any:
        raise ValueError(f"Forbidden JSON constant in {path.name}: {token}")

    return json.loads(path.read_text(encoding="utf-8"), parse_constant=_reject_constant)


@dataclass(frozen=True)
class ArtifactStore:
    eda_summary: dict[str, Any]
    model_evaluation: dict[str, Any]
    inference_models: dict[str, Any]

    @property
    def active_models(self) -> tuple[str, ...]:
        return tuple(self.inference_models["active_models"])

    @property
    def recommended_model(self) -> str:
        return str(self.inference_models["recommended_model"])

    @property
    def generated_at(self) -> str:
        return str(self.inference_models["generated_at"])

    @classmethod
    def load(cls, artifacts_dir: Path) -> ArtifactStore:
        return _load_cached(str(artifacts_dir.resolve()))


@lru_cache(maxsize=4)
def _load_cached(resolved_dir: str) -> ArtifactStore:
    base = Path(resolved_dir)
    return ArtifactStore(
        eda_summary=_load_json_strict(base / "eda_summary.json"),
        model_evaluation=_load_json_strict(base / "model_evaluation.json"),
        inference_models=_load_json_strict(base / "inference_models.json"),
    )
