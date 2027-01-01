from __future__ import annotations

import json
import logging
import time
import urllib.request
from collections.abc import Callable
from typing import Any

from shipguard.config import validate_redis_prefix
from shipguard.repositories.base import RateLimitResult

logger = logging.getLogger("shipguard.redis")

HttpTransport = Callable[[str, dict[str, str], Any, float], Any]


class RedisKeyBuilder:
    def __init__(self, prefix: str, env: str = "development") -> None:
        self.prefix = validate_redis_prefix(prefix)
        cleaned_env = env.strip().lower()
        if not cleaned_env or ":" in cleaned_env:
            raise ValueError("Invalid Redis environment segment.")
        self.env = cleaned_env

    def build(self, domain: str, identifier: str) -> str:
        clean_domain = domain.strip().lower()
        clean_id = identifier.strip()
        if not clean_domain or not clean_id:
            raise ValueError("Redis key domain and identifier must be non-empty.")
        return f"{self.prefix}:{self.env}:{clean_domain}:{clean_id}"


def _default_http_transport(url: str, headers: dict[str, str], payload: Any, timeout_s: float) -> Any:
    body = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    try:
        # Use JS fetch via JSPI when executing inside Cloudflare Python Workers.
        import js  # type: ignore[import-not-found]
        from pyodide.ffi import run_sync, to_js  # type: ignore[import-not-found]

        opts = to_js(
            {"method": "POST", "headers": headers, "body": body.decode("utf-8")},
            dict_converter=js.Object.fromEntries,
        )
        response = run_sync(js.fetch(url, opts))
        if int(response.status) >= 400:
            raise RuntimeError(f"Upstash HTTP {response.status}")
        raw_text = str(run_sync(response.text()))
        return json.loads(raw_text)
    except ImportError:
        req = urllib.request.Request(url, data=body, headers=headers, method="POST")
        with urllib.request.urlopen(req, timeout=timeout_s) as resp:
            if resp.status >= 400:
                raise RuntimeError(f"Upstash HTTP {resp.status}")
            return json.loads(resp.read().decode("utf-8"))


class NullCache:
    backend_name = "disabled"

    def __init__(self, prefix: str = "shipguard") -> None:
        self.prefix = validate_redis_prefix(prefix)

    def get_json(self, domain: str, identifier: str) -> Any | None:
        return None

    def set_json(self, domain: str, identifier: str, value: Any, ttl_seconds: int) -> None:
        return None

    def delete(self, domain: str, identifier: str) -> None:
        return None

    def check_rate_limit(self, client_ip: str, limit: int, window_seconds: int = 60) -> RateLimitResult:
        return RateLimitResult(allowed=True, limit=limit, remaining=limit, retry_after=0)


class UpstashRedisCache:
    backend_name = "upstash_rest"

    def __init__(
        self,
        rest_url: str,
        rest_token: str,
        key_builder: RedisKeyBuilder,
        timeout_s: float = 1.5,
        transport: HttpTransport | None = None,
    ) -> None:
        self._base_url = rest_url.rstrip("/")
        self._headers = {
            "Authorization": f"Bearer {rest_token}",
            "Content-Type": "application/json",
        }
        self._keys = key_builder
        self.prefix = key_builder.prefix
        self._timeout_s = timeout_s
        self._transport = transport or _default_http_transport

    def _log_failure(self, action: str, exc: Exception) -> None:
        logger.warning(json.dumps({"event": "redis_fallback", "action": action, "error": type(exc).__name__}))

    def get_json(self, domain: str, identifier: str) -> Any | None:
        key = self._keys.build(domain, identifier)
        try:
            resp = self._transport(self._base_url, self._headers, ["GET", key], self._timeout_s)
            raw = resp.get("result") if isinstance(resp, dict) else None
            if raw is None:
                return None
            return json.loads(raw) if isinstance(raw, str) else raw
        except Exception as exc:
            self._log_failure("get_json", exc)
            return None

    def set_json(self, domain: str, identifier: str, value: Any, ttl_seconds: int) -> None:
        key = self._keys.build(domain, identifier)
        try:
            encoded = json.dumps(value, allow_nan=False, separators=(",", ":"))
            self._transport(
                self._base_url,
                self._headers,
                ["SET", key, encoded, "EX", max(1, int(ttl_seconds))],
                self._timeout_s,
            )
        except Exception as exc:
            self._log_failure("set_json", exc)

    def delete(self, domain: str, identifier: str) -> None:
        key = self._keys.build(domain, identifier)
        try:
            self._transport(self._base_url, self._headers, ["DEL", key], self._timeout_s)
        except Exception as exc:
            self._log_failure("delete", exc)

    def check_rate_limit(self, client_ip: str, limit: int, window_seconds: int = 60) -> RateLimitResult:
        now = int(time.time())
        bucket = now // window_seconds
        retry_after = max(1, (bucket + 1) * window_seconds - now)
        safe_ip = (client_ip or "unknown").replace(":", "_")
        key = self._keys.build("ratelimit", f"{safe_ip}:{bucket}")

        try:
            pipeline = [["INCR", key], ["EXPIRE", key, window_seconds]]
            results = self._transport(f"{self._base_url}/pipeline", self._headers, pipeline, self._timeout_s)
            count = int(results[0]["result"])
            allowed = count <= limit
            remaining = max(0, limit - count)
            return RateLimitResult(
                allowed=allowed,
                limit=limit,
                remaining=remaining,
                retry_after=0 if allowed else retry_after,
            )
        except Exception as exc:
            # Shared Redis outages must fail open so predictions stay available.
            self._log_failure("check_rate_limit", exc)
            return RateLimitResult(allowed=True, limit=limit, remaining=limit, retry_after=0)
