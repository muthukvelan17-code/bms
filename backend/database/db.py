"""
SQLAlchemy database instance and initialization helpers.
"""

from pathlib import Path
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import inspect, text

db = SQLAlchemy()


def _ensure_sqlite_columns() -> None:
    """Safely add new optional columns and drop legacy unique index on booking_url."""
    inspector = inspect(db.engine)
    if "movies" in inspector.get_table_names():
        cols = {col["name"] for col in inspector.get_columns("movies")}
        for col_name, col_type in (
            ("watch_after_date", "VARCHAR(20)"),
            ("target_movie", "VARCHAR(200)"),
            ("target_date", "VARCHAR(20)"),
        ):
            if col_name not in cols:
                db.session.execute(
                    text(f"ALTER TABLE movies ADD COLUMN {col_name} {col_type}")
                )
        db.session.commit()

        # Check if legacy SQLite schema still enforces UNIQUE on booking_url alone
        indexes = inspector.get_unique_constraints("movies")
        has_legacy_url_unique = any(
            idx.get("column_names") == ["booking_url"] for idx in indexes
        )
        if not has_legacy_url_unique:
            for idx in inspector.get_indexes("movies"):
                if idx.get("unique") and idx.get("column_names") == ["booking_url"]:
                    has_legacy_url_unique = True
                    break
        if has_legacy_url_unique:
            # Rebuild table cleanly without unique constraint on booking_url
            db.session.execute(text("PRAGMA foreign_keys=OFF"))
            db.session.execute(
                text(
                    """
                    CREATE TABLE movies_new (
                        id INTEGER NOT NULL PRIMARY KEY,
                        movie_name VARCHAR(200) NOT NULL,
                        booking_url VARCHAR(500) NOT NULL,
                        city VARCHAR(100) NOT NULL,
                        theatre VARCHAR(200),
                        current_status VARCHAR(40) NOT NULL,
                        previous_status VARCHAR(40),
                        is_monitoring BOOLEAN NOT NULL,
                        notification_preference VARCHAR(20) NOT NULL,
                        detected_dates TEXT,
                        detected_showtimes TEXT,
                        watch_after_date VARCHAR(20),
                        target_movie VARCHAR(200),
                        target_date VARCHAR(20),
                        last_error TEXT,
                        last_notified_status VARCHAR(40),
                        last_notified_signature VARCHAR(500),
                        last_checked DATETIME,
                        created_at DATETIME NOT NULL,
                        updated_at DATETIME NOT NULL
                    )
                    """
                )
            )
            db.session.execute(
                text(
                    """
                    INSERT INTO movies_new (
                        id, movie_name, booking_url, city, theatre, current_status,
                        previous_status, is_monitoring, notification_preference,
                        detected_dates, detected_showtimes, watch_after_date,
                        target_movie, target_date, last_error, last_notified_status,
                        last_notified_signature, last_checked, created_at, updated_at
                    )
                    SELECT
                        id, movie_name, booking_url, city, theatre, current_status,
                        previous_status, is_monitoring, notification_preference,
                        detected_dates, detected_showtimes, watch_after_date,
                        target_movie, target_date, last_error, last_notified_status,
                        last_notified_signature, last_checked, created_at, updated_at
                    FROM movies
                    """
                )
            )
            db.session.execute(text("DROP TABLE movies"))
            db.session.execute(text("ALTER TABLE movies_new RENAME TO movies"))
            db.session.execute(text("PRAGMA foreign_keys=ON"))
            db.session.commit()


def _seed_initial_email_recipients(app) -> None:
    """Migrate EMAIL_TO from .env into email_recipients if the table is empty."""
    from models import EmailRecipient

    if EmailRecipient.query.count() > 0:
        return
    raw_to = (app.config.get("EMAIL_TO") or "").strip()
    if not raw_to:
        return
    for item in raw_to.split(","):
        addr = item.strip().lower()
        if addr and "@" in addr and not EmailRecipient.query.filter_by(email=addr).first():
            db.session.add(EmailRecipient(email=addr, label="Primary", is_active=True))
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
    from models import (  # noqa: F401
        EmailRecipient,
        Movie,
        MonitoringHistory,
        Notification,
        Settings,
    )

    with app.app_context():
        db.create_all()
        _ensure_sqlite_columns()
        Settings.get_or_create(
            default_interval=app.config.get("DEFAULT_CHECK_INTERVAL_MINUTES", 5)
        )
        _seed_initial_email_recipients(app)
