"""EmailRecipient ORM model storing multiple forwarding addresses."""

from database.db import db
from models.movie import format_utc_iso, utcnow


class EmailRecipient(db.Model):
    """Stores email addresses that receive movie booking alert notifications."""

    __tablename__ = "email_recipients"

    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(255), nullable=False, unique=True, index=True)
    label = db.Column(db.String(120), nullable=True)
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = db.Column(
        db.DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "email": self.email,
            "label": self.label or "",
            "is_active": self.is_active,
            "created_at": format_utc_iso(self.created_at),
            "updated_at": format_utc_iso(self.updated_at),
        }
