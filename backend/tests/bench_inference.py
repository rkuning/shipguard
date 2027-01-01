from __future__ import annotations

import json
import sys
import time
from pathlib import Path

from shipguard.ml.inference import predict_one
from shipguard.ml.loader import ArtifactStore

BACKEND_DIR = Path(__file__).resolve().parents[1]
SINGLE_BUDGET_MS = 2.0
BATCH_100_BUDGET_MS = 8.0


def main() -> int:
    artifacts = ArtifactStore.load(BACKEND_DIR / "artifacts")
    golden = json.loads((BACKEND_DIR / "tests" / "fixtures" / "parity_golden_set.json").read_text(encoding="utf-8"))
    batch_100 = [row["features"] for row in golden["samples"][:100]]

    for model_key in artifacts.active_models:
        runs: list[float] = []
        for _ in range(25):
            t0 = time.perf_counter()
            for item in batch_100:
                predict_one(model_key, item, artifacts.inference_models)
            runs.append((time.perf_counter() - t0) * 1000.0)

        avg_batch_ms = sum(runs) / len(runs)
        avg_single_ms = avg_batch_ms / len(batch_100)
        p99_batch_ms = sorted(runs)[int(0.99 * (len(runs) - 1))]
        print(
            f"{model_key:14s} | single_avg={avg_single_ms:.4f} ms | "
            f"batch_100_avg={avg_batch_ms:.3f} ms | batch_100_p99={p99_batch_ms:.3f} ms"
        )
        if avg_single_ms >= SINGLE_BUDGET_MS or avg_batch_ms >= BATCH_100_BUDGET_MS:
            print(f"FAIL: {model_key} exceeded edge CPU latency budget", file=sys.stderr)
            return 1

    print("PASS: All edge models within Cloudflare Workers CPU latency budget.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
