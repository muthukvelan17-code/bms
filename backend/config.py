"""
Application configuration loaded from environment variables.

All sensitive credentials (Telegram bot token, SMTP password, API keys)
remain strictly on the backend and are never exposed to the React frontend.
"""

import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")


def _as_bool(value: str | None, default: bool = False) -> bool:
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


class Config:
    """Base configuration class for the Flask backend."""

    BASE_DIR = BASE_DIR
    SECRET_KEY = os.getenv("SECRET_KEY", "dev-secret-key-change-in-production")
    API_HOST = os.getenv("API_HOST", "127.0.0.1")
    API_PORT = int(os.getenv("API_PORT", "5000"))
    FLASK_DEBUG = _as_bool(os.getenv("FLASK_DEBUG"), default=False)

    # Optional API key for backend protection
    API_AUTH_KEY = os.getenv("API_AUTH_KEY", "").strip()

    # SQLite database path inside backend/database/ by default
    DEFAULT_DB_PATH = BASE_DIR / "database" / "movie_monitor.db"
    SQLALCHEMY_DATABASE_URI = os.getenv(
        "DATABASE_URL", f"sqlite:///{DEFAULT_DB_PATH.as_posix()}"
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # Monitoring configuration
    DEFAULT_CHECK_INTERVAL_MINUTES = max(
        1, int(os.getenv("DEFAULT_CHECK_INTERVAL_MINUTES", "5"))
    )
    MAX_HISTORY_ENTRIES = max(
        1, int(os.getenv("MAX_HISTORY_ENTRIES", "20"))
    )
    REQUEST_TIMEOUT_SECONDS = max(
        5, int(os.getenv("REQUEST_TIMEOUT_SECONDS", "15"))
    )
    # Adapter options: "auto", "http", "playwright", "mock"
    MONITORING_ADAPTER = os.getenv("MONITORING_ADAPTER", "auto").strip().lower()
    USE_PLAYWRIGHT = _as_bool(os.getenv("USE_PLAYWRIGHT"), default=False)
    ALLOW_MOCK_URLS = _as_bool(os.getenv("ALLOW_MOCK_URLS"), default=True)

    # CORS origins allowed for the React frontend
    CORS_ORIGINS = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if origin.strip()
    ]

    # Telegram Bot API secrets (kept server-side only)
    TELEGRAM_BOT_TOKEN = os.getenv("TELEGRAM_BOT_TOKEN", "").strip()
    TELEGRAM_CHAT_ID = os.getenv("TELEGRAM_CHAT_ID", "").strip()

    # Email SMTP configuration (kept server-side only)
    SMTP_HOST = os.getenv("SMTP_HOST", "").strip()
    SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
    SMTP_USERNAME = os.getenv("SMTP_USERNAME", "").strip()
    SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "").strip()
    SMTP_USE_TLS = _as_bool(os.getenv("SMTP_USE_TLS"), default=True)
    EMAIL_FROM = os.getenv("EMAIL_FROM", "").strip() or SMTP_USERNAME
    EMAIL_TO = os.getenv("EMAIL_TO", "").strip()

    # Allowed target domains for responsible monitoring
    ALLOWED_DOMAINS = (
        "bookmyshow.com",
        "in.bookmyshow.com",
        "district.in",
        "www.district.in",
    )


class TestConfig(Config):
    """Configuration overrides for automated unit and integration tests."""

    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    ALLOW_MOCK_URLS = True
    DEFAULT_CHECK_INTERVAL_MINUTES = 5
    TELEGRAM_BOT_TOKEN = ""
    TELEGRAM_CHAT_ID = ""
    SMTP_HOST = ""
    SMTP_USERNAME = ""
    SMTP_PASSWORD = ""
    EMAIL_FROM = ""
    EMAIL_TO = ""
