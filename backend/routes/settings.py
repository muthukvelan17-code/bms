"""Settings and test-notification endpoints (secrets never leave the backend)."""

from pathlib import Path
from flask import Blueprint, current_app, jsonify, request
from database.db import db
from models import EmailRecipient, Settings
from monitoring.scheduler import reschedule_monitor_job
from notifications import send_email_notification, send_telegram_notification
from notifications.email_service import get_active_email_recipients, is_valid_email
from .auth import require_api_key_if_configured

settings_bp = Blueprint("settings", __name__, url_prefix="/api/settings")


def _upsert_env_var(env_path: Path, key: str, value: str) -> None:
    """Safely update or append a single key=value line in backend/.env."""
    lines = env_path.read_text(encoding="utf-8").splitlines() if env_path.exists() else []
    prefix = f"{key}="
    updated = False
    new_lines = []
    for line in lines:
        if line.startswith(prefix):
            new_lines.append(f"{prefix}{value}")
            updated = True
        else:
            new_lines.append(line)
    if not updated:
        new_lines.append(f"{prefix}{value}")
    env_path.write_text("\n".join(new_lines) + "\n", encoding="utf-8")


def _build_settings_payload(settings: Settings) -> dict:
    cfg = current_app.config
    telegram_configured = bool(
        (cfg.get("TELEGRAM_BOT_TOKEN") or "").strip()
        and (cfg.get("TELEGRAM_CHAT_ID") or "").strip()
    )
    active_recipients = get_active_email_recipients()
    email_configured = bool(
        (cfg.get("SMTP_HOST") or "").strip()
        and (cfg.get("EMAIL_FROM") or cfg.get("SMTP_USERNAME") or "").strip()
        and len(active_recipients) > 0
    )
    data = settings.to_dict()
    data.update(
        {
            "telegram_configured": telegram_configured,
            "email_configured": email_configured,
            "email_recipient_count": len(active_recipients),
            "allow_mock_urls": bool(cfg.get("ALLOW_MOCK_URLS", True)),
            "adapter_mode": cfg.get("MONITORING_ADAPTER", "auto"),
        }
    )
    return data


@settings_bp.get("")
def get_settings():
    """Return persisted monitoring settings and server configuration flags."""
    settings = Settings.get_or_create(
        default_interval=current_app.config.get("DEFAULT_CHECK_INTERVAL_MINUTES", 5)
    )
    return jsonify({"settings": _build_settings_payload(settings)})


@settings_bp.put("")
@require_api_key_if_configured
def update_settings():
    """Update notification toggles and background check interval."""
    settings = Settings.get_or_create(
        default_interval=current_app.config.get("DEFAULT_CHECK_INTERVAL_MINUTES", 5)
    )
    payload = request.get_json(silent=True) or {}

    if "telegram_enabled" in payload:
        settings.telegram_enabled = bool(payload["telegram_enabled"])
    if "email_enabled" in payload:
        settings.email_enabled = bool(payload["email_enabled"])
    if "check_interval" in payload:
        try:
            interval = int(payload["check_interval"])
        except (TypeError, ValueError):
            return jsonify({"error": "Check interval must be an integer (minutes)."}), 400
        if interval < 1 or interval > 1440:
            return (
                jsonify({"error": "Check interval must be between 1 and 1440 minutes."}),
                400,
            )
        settings.check_interval = interval
        reschedule_monitor_job(interval)

    db.session.commit()
    return jsonify({"settings": _build_settings_payload(settings)})


@settings_bp.post("/test-notification")
@require_api_key_if_configured
def send_test_notification():
    """Send a test Telegram or Email alert using backend .env credentials."""
    payload = request.get_json(silent=True) or {}
    channel = (payload.get("channel") or "telegram").strip().lower()

    if channel == "telegram":
        ok, detail = send_telegram_notification(
            "🎬 Movie Booking Alert System — Test Notification\n\n"
            "Your Telegram bot integration is working correctly!"
        )
        return jsonify({"success": ok, "channel": "telegram", "detail": detail}), (
            200 if ok else 400
        )

    if channel == "email":
        ok, detail = send_email_notification(
            subject="Movie Booking Alert System — Test Notification",
            body="Your SMTP email notification integration is working correctly!",
        )
        return jsonify({"success": ok, "channel": "email", "detail": detail}), (
            200 if ok else 400
        )

    return jsonify({"error": "Channel must be 'telegram' or 'email'."}), 400


@settings_bp.post("/email-credentials")
@require_api_key_if_configured
def save_email_credentials():
    """
    Write-only endpoint to store SMTP email settings into backend/.env and
    active Flask config. Passwords are never returned in any API response.
    """
    payload = request.get_json(silent=True) or {}
    smtp_password = (payload.get("smtp_password") or "").replace(" ", "").strip()
    email_from = (payload.get("email_from") or "").strip()
    email_to = (payload.get("email_to") or "").strip()

    env_path = Path(current_app.config["BASE_DIR"]) / ".env"

    if email_from:
        current_app.config["SMTP_USERNAME"] = email_from
        current_app.config["EMAIL_FROM"] = email_from
        if not current_app.config.get("TESTING", False):
            _upsert_env_var(env_path, "SMTP_USERNAME", email_from)
            _upsert_env_var(env_path, "EMAIL_FROM", email_from)

    if email_to:
        current_app.config["EMAIL_TO"] = email_to
        if not current_app.config.get("TESTING", False):
            _upsert_env_var(env_path, "EMAIL_TO", email_to)

    if smtp_password:
        current_app.config["SMTP_PASSWORD"] = smtp_password
        if not current_app.config.get("TESTING", False):
            _upsert_env_var(env_path, "SMTP_PASSWORD", smtp_password)

    settings = Settings.get_or_create(
        default_interval=current_app.config.get("DEFAULT_CHECK_INTERVAL_MINUTES", 5)
    )
    return jsonify({"saved": True, "settings": _build_settings_payload(settings)})


@settings_bp.get("/emails")
def list_email_recipients():
    """Return all configured forwarding email recipients."""
    rows = EmailRecipient.query.order_by(EmailRecipient.id.asc()).all()
    return jsonify({"recipients": [r.to_dict() for r in rows]})


@settings_bp.post("/emails")
@require_api_key_if_configured
def add_email_recipient():
    """Add a new forwarding email address."""
    payload = request.get_json(silent=True) or {}
    email = (payload.get("email") or "").strip().lower()
    label = (payload.get("label") or "").strip() or None
    is_active = bool(payload.get("is_active", True))

    if not is_valid_email(email):
        return jsonify({"error": "Please enter a valid email address."}), 400

    if EmailRecipient.query.filter_by(email=email).first():
        return jsonify({"error": "This email address is already in the list."}), 400

    row = EmailRecipient(email=email, label=label, is_active=is_active)
    db.session.add(row)
    db.session.commit()
    return jsonify({"recipient": row.to_dict()}), 201


@settings_bp.put("/emails/<int:recipient_id>")
@require_api_key_if_configured
def update_email_recipient(recipient_id: int):
    """Edit an existing forwarding email address, label, or active state."""
    row = db.session.get(EmailRecipient, recipient_id)
    if not row:
        return jsonify({"error": "Email recipient not found."}), 404

    payload = request.get_json(silent=True) or {}
    if "email" in payload:
        new_email = (payload.get("email") or "").strip().lower()
        if not is_valid_email(new_email):
            return jsonify({"error": "Please enter a valid email address."}), 400
        existing = EmailRecipient.query.filter(
            EmailRecipient.email == new_email, EmailRecipient.id != recipient_id
        ).first()
        if existing:
            return jsonify({"error": "Another entry already uses this email address."}), 400
        row.email = new_email

    if "label" in payload:
        row.label = (payload.get("label") or "").strip() or None

    if "is_active" in payload:
        row.is_active = bool(payload.get("is_active"))

    db.session.commit()
    return jsonify({"recipient": row.to_dict()})


@settings_bp.delete("/emails/<int:recipient_id>")
@require_api_key_if_configured
def delete_email_recipient(recipient_id: int):
    """Remove a forwarding email address."""
    row = db.session.get(EmailRecipient, recipient_id)
    if not row:
        return jsonify({"error": "Email recipient not found."}), 404

    db.session.delete(row)
    db.session.commit()
    return jsonify({"deleted": True, "id": recipient_id})
