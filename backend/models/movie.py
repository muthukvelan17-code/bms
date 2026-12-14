"""Movie ORM model representing a monitored BookMyShow movie URL."""

from datetime import datetime, timezone
import json
from database.db import db


def utcnow() -> datetime:
    """Return timezone-aware UTC timestamp stored consistently."""
    return datetime.now(timezone.utc)


def format_utc_iso(dt: datetime | None) -> str | None:
    """Ensure SQLite-loaded UTC datetimes always serialize with explicit UTC offset."""
    if dt is None:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.isoformat()


class Movie(db.Model):
    """Stores movie monitoring targets, current/previous status, and metadata."""

    __tablename__ = "movies"

    id = db.Column(db.Integer, primary_key=True)
    movie_name = db.Column(db.String(200), nullable=False)
    booking_url = db.Column(db.String(500), nullable=False, unique=True)
    city = db.Column(db.String(100), nullable=False)
    theatre = db.Column(db.String(200), nullable=True)

    # Booking statuses: BOOKING_OPEN, BOOKING_CLOSED, NO_SHOWS_AVAILABLE, UNKNOWN, ACCESS_BLOCKED
    current_status = db.Column(db.String(40), nullable=False, default="UNKNOWN")
    previous_status = db.Column(db.String(40), nullable=True)

    # Monitoring state & notification preferences
    is_monitoring = db.Column(db.Boolean, nullable=False, default=True)
    check_interval_minutes = db.Column(db.Integer, nullable=True)
    check_interval_seconds = db.Column(db.Integer, nullable=True)
    notify_new_shows = db.Column(db.Boolean, nullable=False, default=False)
    notification_preference = db.Column(
        db.String(20), nullable=False, default="telegram"
    )  # telegram | email | both | none

    # Detected availability details stored as JSON strings
    detected_dates = db.Column(db.Text, nullable=True)
    detected_showtimes = db.Column(db.Text, nullable=True)
    watch_after_date = db.Column(db.String(20), nullable=True)
    last_error = db.Column(db.Text, nullable=True)

    # Duplicate notification guard
    last_notified_status = db.Column(db.String(40), nullable=True)
    last_notified_signature = db.Column(db.String(500), nullable=True)

    last_checked = db.Column(db.DateTime(timezone=True), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = db.Column(
        db.DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )

    history_entries = db.relationship(
        "MonitoringHistory",
        back_populates="movie",
        cascade="all, delete-orphan",
        order_by="desc(MonitoringHistory.checked_at)",
    )
    notifications = db.relationship(
        "Notification",
        back_populates="movie",
        cascade="all, delete-orphan",
        order_by="desc(Notification.sent_at)",
    )

    @staticmethod
    def _parse_json_list(raw: str | None) -> list[str]:
        if not raw:
            return []
        try:
            parsed = json.loads(raw)
            return parsed if isinstance(parsed, list) else []
        except (TypeError, json.JSONDecodeError):
            return []

    def get_detected_dates(self) -> list[str]:
        return self._parse_json_list(self.detected_dates)

    def set_detected_dates(self, dates: list[str] | None) -> None:
        clean = sorted({str(d).strip() for d in (dates or []) if str(d).strip()})
        self.detected_dates = json.dumps(clean)

    def get_detected_showtimes(self) -> list[str]:
        return self._parse_json_list(self.detected_showtimes)

    def set_detected_showtimes(self, showtimes: list[str] | None) -> None:
        clean = []
        seen = set()
        for item in showtimes or []:
            text = str(item).strip()
            if text and text not in seen:
                seen.add(text)
                clean.append(text)
        self.detected_showtimes = json.dumps(clean)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "movie_name": self.movie_name,
            "booking_url": self.booking_url,
            "city": self.city,
            "theatre": self.theatre or "",
            "current_status": self.current_status,
            "previous_status": self.previous_status,
            "is_monitoring": self.is_monitoring,
            "check_interval_minutes": self.check_interval_minutes,
            "check_interval_seconds": self.check_interval_seconds,
            "notify_new_shows": bool(self.notify_new_shows),
            "notification_preference": self.notification_preference,
            "detected_dates": self.get_detected_dates(),
            "detected_showtimes": self.get_detected_showtimes(),
            "watch_after_date": self.watch_after_date or "",
            "last_error": self.last_error,
            "last_notified_status": self.last_notified_status,
            "last_checked": format_utc_iso(self.last_checked),
            "created_at": format_utc_iso(self.created_at),
            "updated_at": format_utc_iso(self.updated_at),
        }
