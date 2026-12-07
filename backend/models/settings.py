"""Settings ORM model for global notification toggles and check interval."""

from datetime import datetime, timezone
from database.db import db
from models.movie import format_utc_iso


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Settings(db.Model):
    """Singleton configuration row stored in SQLite."""

    __tablename__ = "settings"

    id = db.Column(db.Integer, primary_key=True)
    telegram_enabled = db.Column(db.Boolean, nullable=False, default=True)
    email_enabled = db.Column(db.Boolean, nullable=False, default=False)
    check_interval = db.Column(db.Integer, nullable=False, default=5)  # minutes
    updated_at = db.Column(
        db.DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )

    @classmethod
    def get_or_create(cls, default_interval: int = 5) -> "Settings":
        """Fetch singleton settings row or create it with safe defaults."""
        settings = cls.query.first()
        if settings is None:
            settings = cls(
                telegram_enabled=True,
                email_enabled=False,
                check_interval=max(1, int(default_interval)),
            )
            db.session.add(settings)
            db.session.commit()
        return settings

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "telegram_enabled": self.telegram_enabled,
            "email_enabled": self.email_enabled,
            "check_interval": self.check_interval,
            "updated_at": format_utc_iso(self.updated_at),
        }
