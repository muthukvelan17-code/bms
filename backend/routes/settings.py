"""Settings and test-notification endpoints (secrets never leave the backend)."""

from pathlib import Path
import time
from flask import Blueprint, current_app, jsonify, request, send_file
from database.db import db
from models import Settings
from monitoring.scheduler import reschedule_monitor_job
from notifications import send_email_notification, send_telegram_notification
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


def _find_custom_backdrop() -> Path | None:
    inst_dir = Path(current_app.instance_path)
    for ext in ("png", "jpg", "jpeg", "webp"):
        candidate = inst_dir / f"custom_doom_backdrop.{ext}"
        if candidate.is_file():
            return candidate
    return None


def _build_settings_payload(settings: Settings) -> dict:
    cfg = current_app.config
    telegram_configured = bool(
        (cfg.get("TELEGRAM_BOT_TOKEN") or "").strip()
        and (cfg.get("TELEGRAM_CHAT_ID") or "").strip()
    )
    email_configured = bool(
        (cfg.get("SMTP_HOST") or "").strip()
        and (cfg.get("EMAIL_FROM") or cfg.get("SMTP_USERNAME") or "").strip()
        and (cfg.get("EMAIL_TO") or "").strip()
    )
    backdrop_file = _find_custom_backdrop()
    backdrop_url = (
        f"/api/settings/backdrop?v={int(backdrop_file.stat().st_mtime)}"
        if backdrop_file
        else ""
    )
    data = settings.to_dict()
    data.update(
        {
            "telegram_configured": telegram_configured,
            "email_configured": email_configured,
            "allow_mock_urls": bool(cfg.get("ALLOW_MOCK_URLS", True)),
            "adapter_mode": cfg.get("MONITORING_ADAPTER", "auto"),
            "custom_backdrop_url": backdrop_url,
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


@settings_bp.get("/backdrop")
def get_custom_backdrop():
    """Serve the user-uploaded trailer frame/wallpaper if present."""
    backdrop = _find_custom_backdrop()
    if not backdrop:
        return jsonify({"error": "No custom backdrop uploaded."}), 404
    return send_file(backdrop, max_age=0)


@settings_bp.post("/backdrop")
@require_api_key_if_configured
def upload_custom_backdrop():
    """Save an authentic trailer screenshot/wallpaper (PNG/JPG/WEBP) for the Doomsday backdrop."""
    upload = request.files.get("file")
    if not upload or not upload.filename:
        return jsonify({"error": "Please select an image file (PNG, JPG, or WEBP)."}), 400

    ext = upload.filename.rsplit(".", 1)[-1].lower() if "." in upload.filename else ""
    if ext not in {"png", "jpg", "jpeg", "webp"}:
        return jsonify({"error": "Unsupported format. Use PNG, JPG, or WEBP."}), 400

    raw = upload.read(10 * 1024 * 1024 + 1)
    if len(raw) > 10 * 1024 * 1024:
        return jsonify({"error": "Image file is too large (max 10 MB)."}), 400
    if not raw:
        return jsonify({"error": "Uploaded file is empty."}), 400

    inst_dir = Path(current_app.instance_path)
    inst_dir.mkdir(parents=True, exist_ok=True)
    for old_ext in ("png", "jpg", "jpeg", "webp"):
        old_file = inst_dir / f"custom_doom_backdrop.{old_ext}"
        if old_file.exists():
            old_file.unlink()

    target = inst_dir / f"custom_doom_backdrop.{ext}"
    target.write_bytes(raw)
    target.touch()
    # Bump mtime cleanly if overwriting inside same second
    now = time.time()
    import os
    os.utime(target, (now, now))

    settings = Settings.get_or_create(
        default_interval=current_app.config.get("DEFAULT_CHECK_INTERVAL_MINUTES", 5)
    )
    return jsonify({"saved": True, "settings": _build_settings_payload(settings)})


@settings_bp.delete("/backdrop")
@require_api_key_if_configured
def delete_custom_backdrop():
    """Remove any custom trailer backdrop and revert to the built-in Doomsday artwork."""
    inst_dir = Path(current_app.instance_path)
    for ext in ("png", "jpg", "jpeg", "webp"):
        candidate = inst_dir / f"custom_doom_backdrop.{ext}"
        if candidate.exists():
            candidate.unlink()

    settings = Settings.get_or_create(
        default_interval=current_app.config.get("DEFAULT_CHECK_INTERVAL_MINUTES", 5)
    )
    return jsonify({"deleted": True, "settings": _build_settings_payload(settings)})
