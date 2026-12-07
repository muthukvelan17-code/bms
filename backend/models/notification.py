"""Notification ORM model logging every Telegram or Email alert attempt."""

from datetime import datetime, timezone
from database.db import db
from models.movie import format_utc_iso


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Notification(db.Model):
    """Tracks sent, failed, or skipped notifications per movie."""

    __tablename__ = "notifications"

    id = db.Column(db.Integer, primary_key=True)
    movie_id = db.Column(
        db.Integer, db.ForeignKey("movies.id", ondelete="CASCADE"), nullable=False, index=True
    )
    notification_type = db.Column(db.String(20), nullable=False)  # telegram | email
    message = db.Column(db.Text, nullable=False)
    sent_at = db.Column(
        db.DateTime(timezone=True), nullable=False, default=utcnow, index=True
    )
    delivery_status = db.Column(
        db.String(30), nullable=False
    )  # sent | failed | skipped

    movie = db.relationship("Movie", back_populates="notifications")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "movie_id": self.movie_id,
            "movie_name": self.movie.movie_name if self.movie else None,
            "notification_type": self.notification_type,
            "message": self.message,
            "sent_at": format_utc_iso(self.sent_at),
            "delivery_status": self.delivery_status,
        }
