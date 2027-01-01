from __future__ import annotations

import json
from typing import Any

import pytest

from shipguard.repositories.redis_cache import NullCache, RedisKeyBuilder, UpstashRedisCache


class _FakeUpstashTransport:
    def __init__(self) -> None:
        self.store: dict[str, Any] = {}
        self.calls: list[tuple[str, dict[str, str], Any]] = []
        self.should_fail = False

    def __call__(self, url: str, headers: dict[str, str], payload: Any, timeout_s: float) -> Any:
        self.calls.append((url, headers, payload))
        if self.should_fail:
            raise TimeoutError("Simulated Redis timeout")

        if url.endswith("/pipeline"):
            return [self._exec(cmd) for cmd in payload]
        return self._exec(payload)

    def _exec(self, cmd: list[Any]) -> dict[str, Any]:
        op = str(cmd[0]).upper()
        key = str(cmd[1])
        if op == "GET":
            return {"result": self.store.get(key)}
        if op == "SET":
            self.store[key] = cmd[2]
            return {"result": "OK"}
        if op == "DEL":
            removed = 1 if key in self.store else 0
            self.store.pop(key, None)
            return {"result": removed}
        if op == "INCR":
            val = int(self.store.get(key, 0)) + 1
            self.store[key] = val
            return {"result": val}
        if op == "EXPIRE":
            return {"result": 1}
        raise AssertionError(f"Unexpected Redis command: {op}")


def test_key_builder_enforces_prefix_namespace() -> None:
    builder = RedisKeyBuilder(prefix="shipguard", env="production")
    assert builder.build("cache", "eda:v1") == "shipguard:production:cache:eda:v1"

    with pytest.raises(ValueError):
        RedisKeyBuilder(prefix="", env="production")
    with pytest.raises(ValueError):
        builder.build("cache", "")


def test_upstash_cache_prefixes_all_keys_and_bans_dangerous_ops() -> None:
    transport = _FakeUpstashTransport()
    builder = RedisKeyBuilder(prefix="shipguard", env="prod")
    cache = UpstashRedisCache(
        rest_url="https://example.upstash.io",
        rest_token="secret-token",
        key_builder=builder,
        transport=transport,
    )

    for forbidden in ("flushdb", "flushall", "keys", "scan"):
        assert not hasattr(cache, forbidden)

    cache.set_json("cache", "eda:2027", {"rows": 10999}, ttl_seconds=3600)
    assert cache.get_json("cache", "eda:2027") == {"rows": 10999}
    cache.delete("cache", "eda:2027")
    assert cache.get_json("cache", "eda:2027") is None

    for url, headers, payload in transport.calls:
        assert url.startswith("https://example.upstash.io")
        assert headers["Authorization"] == "Bearer secret-token"
        assert str(payload[1]).startswith("shipguard:prod:")


def test_upstash_rate_limiter_enforces_window_and_prefix() -> None:
    transport = _FakeUpstashTransport()
    cache = UpstashRedisCache(
        rest_url="https://example.upstash.io",
        rest_token="secret-token",
        key_builder=RedisKeyBuilder(prefix="shipguard", env="prod"),
        transport=transport,
    )

    first = cache.check_rate_limit("203.0.113.10", limit=2, window_seconds=60)
    second = cache.check_rate_limit("203.0.113.10", limit=2, window_seconds=60)
    third = cache.check_rate_limit("203.0.113.10", limit=2, window_seconds=60)

    assert first.allowed is True and first.remaining == 1
    assert second.allowed is True and second.remaining == 0
    assert third.allowed is False and third.remaining == 0 and third.retry_after >= 1

    last_url, _, last_payload = transport.calls[-1]
    assert last_url.endswith("/pipeline")
    assert str(last_payload[0][1]).startswith("shipguard:prod:ratelimit:")


def test_upstash_cache_fails_open_on_transport_error() -> None:
    transport = _FakeUpstashTransport()
    transport.should_fail = True
    cache = UpstashRedisCache(
        rest_url="https://example.upstash.io",
        rest_token="secret-token",
        key_builder=RedisKeyBuilder(prefix="shipguard", env="prod"),
        transport=transport,
    )

    cache.set_json("cache", "eval:v1", {"ok": True}, ttl_seconds=60)
    assert cache.get_json("cache", "eval:v1") is None
    cache.delete("cache", "eval:v1")
    rl = cache.check_rate_limit("127.0.0.1", limit=10, window_seconds=60)
    assert rl.allowed is True


def test_null_cache_defaults() -> None:
    cache = NullCache(prefix="shipguard")
    cache.set_json("cache", "k", {"a": 1}, ttl_seconds=10)
    assert cache.get_json("cache", "k") is None
    assert cache.check_rate_limit("127.0.0.1", limit=60).allowed is True
