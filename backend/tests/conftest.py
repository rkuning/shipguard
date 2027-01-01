from __future__ import annotations

from pathlib import Path

import pytest
from flask.testing import FlaskClient

from shipguard.app import create_app
from shipguard.config import Settings
from shipguard.repositories.redis_cache import NullCache
from shipguard.repositories.sqlite_repo import SQLitePredictionRepository

BACKEND_DIR = Path(__file__).resolve().parents[1]


@pytest.fixture
def client(tmp_path: Path) -> FlaskClient:
    settings = Settings.from_mapping(
        {
            "APP_ENV": "test",
            "CORS_ORIGINS": "http://localhost:5173,https://shipguard.pages.dev",
            "REDIS_KEY_PREFIX": "shipguard",
            "SQLITE_DB_PATH": str(tmp_path / "api_test.db"),
        }
    )
    repo = SQLitePredictionRepository(settings.sqlite_db_path, settings.migrations_dir / "001_initial_schema.sql")
    app = create_app(settings=settings, repository=repo, cache=NullCache(prefix="shipguard"))
    app.config["TESTING"] = True
    with app.test_client() as test_client:
        yield test_client
