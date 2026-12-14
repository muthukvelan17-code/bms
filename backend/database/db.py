"""
SQLAlchemy database instance and initialization helpers.
"""

from pathlib import Path
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import event, inspect, text
from sqlalchemy.engine import Engine

db = SQLAlchemy()


@event.listens_for(Engine, "connect")
def _configure_sqlite_pragma(dbapi_connection, _connection_record):
    """Enable WAL mode and busy_timeout on SQLite so reads never block during checks."""
    cursor = dbapi_connection.cursor()
    try:
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA busy_timeout=30000")
    except Exception:
        pass
    finally:
        cursor.close()


def _ensure_sqlite_columns() -> None:
    """Safely add new optional columns to existing SQLite tables on upgrade."""
    inspector = inspect(db.engine)
    if "movies" in inspector.get_table_names():
        cols = {col["name"] for col in inspector.get_columns("movies")}
        if "watch_after_date" not in cols:
            db.session.execute(
                text("ALTER TABLE movies ADD COLUMN watch_after_date VARCHAR(20)")
            )
            db.session.commit()
        if "check_interval_minutes" not in cols:
            db.session.execute(
                text("ALTER TABLE movies ADD COLUMN check_interval_minutes INTEGER")
            )
            db.session.commit()
        if "check_interval_seconds" not in cols:
            db.session.execute(
                text("ALTER TABLE movies ADD COLUMN check_interval_seconds INTEGER")
            )
            db.session.commit()
        if "notify_new_shows" not in cols:
            db.session.execute(
                text("ALTER TABLE movies ADD COLUMN notify_new_shows BOOLEAN NOT NULL DEFAULT 0")
            )
            db.session.commit()


def init_db(app) -> None:
    """
    Create database directory/tables and ensure default settings exist.
    Safe to call on every application restart.
    """
    db_uri = app.config.get("SQLALCHEMY_DATABASE_URI", "")
    if db_uri.startswith("sqlite:///") and not db_uri.endswith(":memory:"):
        db_file = Path(db_uri.replace("sqlite:///", "", 1))
        db_file.parent.mkdir(parents=True, exist_ok=True)

    # Import models so SQLAlchemy registers metadata before create_all()
    from models import Movie, MonitoringHistory, Notification, Settings  # noqa: F401

    with app.app_context():
        db.create_all()
        _ensure_sqlite_columns()
        Settings.get_or_create(
            default_interval=app.config.get("DEFAULT_CHECK_INTERVAL_MINUTES", 5)
        )
