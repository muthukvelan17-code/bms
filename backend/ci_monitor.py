"""
Standalone 24/7 monitoring runner for GitHub Actions (or any cron environment).

Reuses the core adapter, detector, and email notification modules without
requiring a running Flask web server or SQLite database across ephemeral runners.
"""

from datetime import datetime, timezone
import json
import logging
import os
from pathlib import Path
import sys

BACKEND_ROOT = Path(__file__).resolve().parent
REPO_ROOT = BACKEND_ROOT.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from flask import Flask
from config import Config
from monitoring.adapter import get_adapter_for_url
from monitoring.detector import STATUS_ACCESS_BLOCKED, STATUS_OPEN, detect_booking_status
from notifications.dispatcher import build_availability_signature, format_date_short
from notifications.email_service import send_email_notification
from services.url_validator import validate_booking_url

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("ci_monitor")

DEFAULT_TARGETS_PATH = REPO_ROOT / "monitor_targets.json"
DEFAULT_STATE_PATH = BACKEND_ROOT / ".ci_state" / "monitor_state.json"


def load_state(state_path: Path) -> dict:
    if not state_path.exists():
        return {}
    try:
        data = json.loads(state_path.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except (OSError, json.JSONDecodeError):
        return {}


def save_state(state_path: Path, state: dict) -> None:
    state_path.parent.mkdir(parents=True, exist_ok=True)
    state_path.write_text(json.dumps(state, indent=2, sort_keys=True), encoding="utf-8")


def _extract_notified_dates(signature: str | None) -> set[str]:
    if not signature:
        return set()
    try:
        parsed = json.loads(signature)
        return set(parsed.get("dates") or [])
    except (TypeError, json.JSONDecodeError):
        return set()


def _create_mail_app() -> Flask:
    app = Flask("ci_monitor")
    app.config.from_object(Config)
    app.config["SMTP_HOST"] = os.getenv("SMTP_HOST", "smtp.gmail.com").strip()
    app.config["SMTP_PORT"] = int(os.getenv("SMTP_PORT", "587"))
    app.config["SMTP_USE_TLS"] = os.getenv("SMTP_USE_TLS", "true").lower() in {
        "1",
        "true",
        "yes",
    }
    app.config["SMTP_USERNAME"] = os.getenv("SMTP_USERNAME", "").strip()
    app.config["SMTP_PASSWORD"] = os.getenv("SMTP_PASSWORD", "").strip()
    app.config["EMAIL_FROM"] = (
        os.getenv("EMAIL_FROM", "").strip() or app.config["SMTP_USERNAME"]
    )
    app.config["EMAIL_TO"] = os.getenv("EMAIL_TO", "").strip()
    return app


def run_ci_monitor(
    targets_path: Path = DEFAULT_TARGETS_PATH,
    state_path: Path = DEFAULT_STATE_PATH,
    adapter_override=None,
) -> list[dict]:
    """Check all enabled targets in monitor_targets.json and email once on new openings."""
    if not targets_path.exists():
        raise FileNotFoundError(f"Targets file not found: {targets_path}")

    targets = json.loads(targets_path.read_text(encoding="utf-8"))
    state = load_state(state_path)
    app = _create_mail_app()
    results: list[dict] = []

    with app.app_context():
        for target in targets:
            if not target.get("enabled", True):
                continue

            url = validate_booking_url(target["booking_url"], allow_mock=True)
            movie_name = target.get("movie_name", url)
            city = target.get("city", "")
            theatre = target.get("theatre", "")
            watch_after = (target.get("watch_after_date") or "").strip()

            adapter = adapter_override or get_adapter_for_url(url, adapter_mode="http")
            fetch_res = adapter.fetch(url, timeout=15)

            if not fetch_res.ok and not fetch_res.html:
                logger.warning("Fetch failed for %s: %s", movie_name, fetch_res.error_message)
                results.append(
                    {
                        "movie_name": movie_name,
                        "status": "FETCH_ERROR",
                        "notified": False,
                        "error": fetch_res.error_message,
                    }
                )
                continue

            detection = detect_booking_status(
                html_content=fetch_res.html,
                status_code=fetch_res.status_code,
                url=url,
                theatre_filter=theatre or None,
            )

            prev_entry = state.get(url, {})
            prev_sig = prev_entry.get("last_notified_signature")
            prev_dates = _extract_notified_dates(prev_sig)

            should_notify = False
            dates_for_sig = detection.detected_dates
            newly_added_dates: list[str] = []

            if detection.status == STATUS_OPEN:
                if watch_after:
                    future_dates = sorted(
                        {d.strip() for d in detection.detected_dates if d and d.strip() > watch_after}
                    )
                    if future_dates:
                        dates_for_sig = sorted(prev_dates | set(future_dates))
                        newly_added_dates = sorted(set(future_dates) - prev_dates)
                        new_sig = build_availability_signature(STATUS_OPEN, dates_for_sig)
                        if newly_added_dates and new_sig != prev_sig:
                            should_notify = True
                else:
                    dates_for_sig = sorted(prev_dates | set(detection.detected_dates))
                    newly_added_dates = sorted(set(detection.detected_dates) - prev_dates)
                    new_sig = build_availability_signature(STATUS_OPEN, dates_for_sig)
                    if prev_entry.get("last_notified_status") != STATUS_OPEN or (
                        newly_added_dates and new_sig != prev_sig
                    ):
                        should_notify = True

            notified = False
            email_detail = None

            if should_notify:
                alert_dates = newly_added_dates if newly_added_dates else detection.detected_dates
                formatted_dates = [format_date_short(d) for d in alert_dates if d]
                subject = f"[Booking Open] {movie_name} ({city})"
                showtimes_block = (
                    ["Detected Showtimes:", *(f"  - {entry}" for entry in detection.detected_showtimes)]
                    if detection.detected_showtimes
                    else ["Detected Showtimes: Check link"]
                )
                body = "\n".join(
                    [
                        f"Movie / Cinema: {movie_name}",
                        f"City: {city}",
                        f"Theatre: {theatre or 'Any'}",
                        "Status: BOOKING OPEN",
                        f"Newly Available Dates: {', '.join(formatted_dates) if formatted_dates else 'Check link'}",
                        *showtimes_block,
                        "",
                        f"Direct Booking Link: {url}",
                    ]
                )
                ok, email_detail = send_email_notification(subject, body)
                notified = ok
                if ok:
                    prev_entry["last_notified_status"] = STATUS_OPEN
                    prev_entry["last_notified_signature"] = build_availability_signature(
                        STATUS_OPEN, dates_for_sig
                    )
                else:
                    logger.error("Email delivery failed for %s: %s", movie_name, email_detail)

            if detection.status == STATUS_ACCESS_BLOCKED:
                logger.warning("Access blocked by target site for %s: %s", movie_name, detection.reason)

            prev_entry.update(
                {
                    "last_status": detection.status,
                    "detected_dates": detection.detected_dates,
                    "last_checked": datetime.now(timezone.utc).isoformat(),
                }
            )
            state[url] = prev_entry

            results.append(
                {
                    "movie_name": movie_name,
                    "status": detection.status,
                    "detected_dates": detection.detected_dates,
                    "notified": notified,
                    "email_detail": email_detail,
                }
            )

    save_state(state_path, state)
    return results


if __name__ == "__main__":
    summary = run_ci_monitor()
    print(json.dumps(summary, indent=2))
