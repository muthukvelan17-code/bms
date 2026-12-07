"""Pytest fixtures for isolated in-memory and temporary-SQLite testing."""

import sys
from pathlib import Path
import pytest

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app import create_app
from config import TestConfig
from database import db
from monitoring.adapter import clear_mock_overrides


@pytest.fixture()
def app():
    clear_mock_overrides()
    flask_app = create_app(config_class=TestConfig, start_scheduler=False)
    with flask_app.app_context():
        yield flask_app
        db.session.remove()
        db.drop_all()
    clear_mock_overrides()


@pytest.fixture()
def client(app):
    return app.test_client()
