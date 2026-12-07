"""MonitoringHistory ORM model storing every booking check result."""

import json
from datetime import datetime, timezone
from database.db import db
from models.movie import format_utc_iso


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class MonitoringHistory(db.Model):
    """Audit trail of every availability check executed for a movie."""

    __tablename__ = "monitoring_history"

    id = db.Column(db.Integer, primary_key=True)
    movie_id = db.Column(
        db.Integer, db.ForeignKey("movies.id", ondelete="CASCADE"), nullable=False, index=True
    )
    previous_status = db.Column(db.String(40), nullable=True)
    status = db.Column(db.String(40), nullable=False)
    detected_dates = db.Column(db.Text, nullable=True)
    detected_showtimes = db.Column(db.Text, nullable=True)
    checked_at = db.Column(
        db.DateTime(timezone=True), nullable=False, default=utcnow, index=True
    )
    error_message = db.Column(db.Text, nullable=True)

    movie = db.relationship("Movie", back_populates="history_entries")

    @staticmethod
    def _parse_json_list(raw: str | None) -> list[str]:
        if not raw:
            return []
        try:
            parsed = json.loads(raw)
            return parsed if isinstance(parsed, list) else []
        except (TypeError, json.JSONDecodeError):
            return []

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "movie_id": self.movie_id,
            "movie_name": self.movie.movie_name if self.movie else None,
            "city": self.movie.city if self.movie else None,
            "booking_url": self.movie.booking_url if self.movie else None,
            "previous_status": self.previous_status,
            "status": self.status,
            "detected_dates": self._parse_json_list(self.detected_dates),
            "detected_showtimes": self._parse_json_list(self.detected_showtimes),
            "checked_at": format_utc_iso(self.checked_at),
            "error_message": self.error_message,
        }
