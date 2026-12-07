"""
Notification dispatcher with duplicate prevention and multi-channel support.

Ensures notifications fire ONLY once when:
1. A movie's status changes into BOOKING_OPEN from a non-open state, OR
2. A movie already in BOOKING_OPEN gains newly opened booking dates that have
   not yet been notified.
"""

import json
import logging
from flask import current_app
from database.db import db
from models import Movie, Notification, Settings
from monitoring.detector import STATUS_OPEN
from .telegram_service import send_telegram_notification
from .email_service import send_email_notification

logger = logging.getLogger(__name__)


def build_availability_signature(status: str, detected_dates: list[str]) -> str:
    """Create a deterministic signature for status + sorted booking dates."""
    clean_dates = sorted({d.strip() for d in detected_dates if d and d.strip()})
    return json.dumps({"status": status, "dates": clean_dates}, sort_keys=True)


def _extract_dates_from_signature(signature: str | None) -> set[str]:
    if not signature:
        return set()
    try:
        data = json.loads(signature)
        return set(data.get("dates") or [])
    except (TypeError, json.JSONDecodeError):
        return set()


def should_send_notification(
    movie: Movie,
    previous_status: str | None,
    new_status: str,
    detected_dates: list[str],
) -> tuple[bool, bool]:
    """
    Determine whether an alert should be sent and whether it's for new dates.

    If `movie.watch_after_date` (YYYY-MM-DD) is set, alerts are suppressed until
    at least one detected date strictly greater than `watch_after_date` opens.

    Returns (should_notify, is_new_dates_update).
    """
    if new_status != STATUS_OPEN:
        return False, False

    watch_after = (getattr(movie, "watch_after_date", None) or "").strip()
    if watch_after:
        future_dates = sorted(
            {d.strip() for d in detected_dates if d and d.strip() > watch_after}
        )
        if not future_dates:
            return False, False

        current_sig = build_availability_signature(new_status, future_dates)
        previously_notified_dates = _extract_dates_from_signature(movie.last_notified_signature)
        newly_added_dates = set(future_dates) - previously_notified_dates
        if newly_added_dates and current_sig != movie.last_notified_signature:
            return True, True
        return False, False

    current_sig = build_availability_signature(new_status, detected_dates)

    # Case 1: Status transitioned into BOOKING_OPEN
    if previous_status != STATUS_OPEN:
        if movie.last_notified_status == STATUS_OPEN and movie.last_notified_signature == current_sig:
            return False, False
        return True, False

    # Case 2: Already BOOKING_OPEN, check if brand new dates opened since last alert
    previously_notified_dates = _extract_dates_from_signature(movie.last_notified_signature)
    current_dates = {d.strip() for d in detected_dates if d and d.strip()}
    newly_added_dates = current_dates - previously_notified_dates

    if newly_added_dates and current_sig != movie.last_notified_signature:
        return True, True

    return False, False


def format_telegram_message(
    movie: Movie,
    detected_dates: list[str],
    detected_showtimes: list[str],
    is_new_dates_update: bool = False,
) -> str:
    """Format the Telegram alert message."""
    headline = (
        "🎬 New Movie Booking Dates Available!"
        if is_new_dates_update
        else "🎬 Movie Booking Alert!"
    )
    lines = [
        headline,
        "",
        f"Movie: {movie.movie_name}",
        f"City: {movie.city}",
    ]
    if movie.theatre:
        lines.append(f"Theatre: {movie.theatre}")
    lines.append("Status: BOOKING OPEN")

    if detected_dates:
        lines.append(f"Available Dates: {', '.join(detected_dates[:6])}")
    if detected_showtimes:
        lines.append(f"Showtimes: {', '.join(detected_showtimes[:6])}")

    lines.extend([
        "",
        "Tickets are now available!"
        if not is_new_dates_update
        else "New booking dates/slots are now open!",
        "",
        f"Booking Link: {movie.booking_url}",
    ])
    return "\n".join(lines)


def _format_human_date(date_str: str) -> str:
    """Format YYYY-MM-DD into a readable date like 'December 12, 2026'."""
    from datetime import datetime

    try:
        return datetime.strptime(date_str.strip(), "%Y-%m-%d").strftime("%B %d, %Y")
    except ValueError:
        return date_str


def format_email_content(
    movie: Movie,
    detected_dates: list[str],
    detected_showtimes: list[str],
    is_new_dates_update: bool = False,
) -> tuple[str, str]:
    """Format email subject and plain-text body matching targeted or general alert style."""
    target_movie = (getattr(movie, "target_movie", None) or "").strip()
    target_date = (getattr(movie, "target_date", None) or "").strip()
    display_movie = target_movie or movie.movie_name
    display_theatre = movie.theatre or "Any Theatre"

    if target_date:
        date_text = _format_human_date(target_date)
    elif detected_dates:
        date_text = ", ".join(_format_human_date(d) for d in detected_dates[:6])
    else:
        date_text = "Check booking link"

    if target_movie or target_date:
        subject = f"Movie Booking Opened – {movie.theatre or movie.movie_name}"
        lines = [
            "Great news!",
            "",
            "The movie you wanted to watch is now available for booking.",
            "",
            f"Movie: {display_movie}",
            f"Theatre: {display_theatre}",
            f"City: {movie.city}",
            f"Date: {date_text}",
        ]
        if detected_showtimes:
            lines.append(f"Showtimes: {', '.join(detected_showtimes[:8])}")
        lines.extend(
            [
                "Status: Booking Open",
                "",
                "Your selected theatre has opened bookings for your preferred movie and date.",
                "",
                f"Booking Link: {movie.booking_url}",
            ]
        )
        return subject, "\n".join(lines)

    prefix = "New Booking Dates Open" if is_new_dates_update else "Booking Open"
    subject = f"[{prefix}] {movie.movie_name} ({movie.city})"
    body_lines = [
        f"Movie: {display_movie}",
        f"City: {movie.city}",
        f"Preferred Theatre: {display_theatre}",
        "Status: BOOKING OPEN",
        f"Available Dates: {', '.join(detected_dates) if detected_dates else 'Check booking link'}",
        f"Detected Showtimes: {', '.join(detected_showtimes) if detected_showtimes else 'Check booking link'}",
        "",
        f"Direct Booking URL: {movie.booking_url}",
    ]
    return subject, "\n".join(body_lines)


def dispatch_booking_notifications(
    movie: Movie,
    previous_status: str | None,
    new_status: str,
    detected_dates: list[str],
    detected_showtimes: list[str],
) -> list[dict]:
    """
    Send Telegram and/or Email alerts if status transition warrants notification,
    respecting global settings, per-movie preferences, and duplicate prevention.
    """
    notify, is_new_dates_update = should_send_notification(
        movie=movie,
        previous_status=previous_status,
        new_status=new_status,
        detected_dates=detected_dates,
    )
    if not notify:
        return []

    pref = (movie.notification_preference or "telegram").lower()
    if pref == "none":
        return []

    settings = Settings.get_or_create()
    results: list[dict] = []
    any_sent = False

    if pref in ("telegram", "both") and settings.telegram_enabled:
        msg_text = format_telegram_message(
            movie, detected_dates, detected_showtimes, is_new_dates_update
        )
        ok, detail = send_telegram_notification(msg_text)
        delivery_status = "sent" if ok else "failed"
        if ok:
            any_sent = True

        record = Notification(
            movie_id=movie.id,
            notification_type="telegram",
            message=msg_text,
            delivery_status=delivery_status,
        )
        db.session.add(record)
        results.append(
            {"type": "telegram", "status": delivery_status, "detail": detail}
        )

    if pref in ("email", "both") and settings.email_enabled:
        subject, body = format_email_content(
            movie, detected_dates, detected_showtimes, is_new_dates_update
        )
        ok, detail = send_email_notification(subject, body)
        delivery_status = "sent" if ok else "failed"
        if ok:
            any_sent = True

        record = Notification(
            movie_id=movie.id,
            notification_type="email",
            message=f"{subject}\n\n{body}",
            delivery_status=delivery_status,
        )
        db.session.add(record)
        results.append(
            {"type": "email", "status": delivery_status, "detail": detail}
        )

    # Record signature when at least one channel delivered, preventing duplicates.
    if any_sent:
        watch_after = (getattr(movie, "watch_after_date", None) or "").strip()
        sig_dates = (
            [d for d in detected_dates if d and d.strip() > watch_after]
            if watch_after
            else detected_dates
        )
        movie.last_notified_status = new_status
        movie.last_notified_signature = build_availability_signature(
            new_status, sig_dates
        )

    if results:
        db.session.flush()
        max_entries = max(1, int(current_app.config.get("MAX_HISTORY_ENTRIES", 20)))
        stale_notifs = (
            Notification.query.order_by(
                Notification.sent_at.desc(), Notification.id.desc()
            )
            .offset(max_entries)
            .all()
        )
        for item in stale_notifs:
            db.session.delete(item)

    return results
