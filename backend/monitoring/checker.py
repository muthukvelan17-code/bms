"""
Core movie booking monitoring workflow.

Provides reusable functions:
- check_booking_availability()
- save_monitoring_history()
- monitor_all_movies()
"""

from datetime import datetime, timezone
import json
import logging
import re
import threading
from flask import current_app
from database.db import db
from models import Movie, MonitoringHistory
from notifications.dispatcher import dispatch_booking_notifications
from .adapter import BookingDataAdapter, get_adapter_for_url
from .detector import DetectionResult, STATUS_UNKNOWN, detect_booking_status

logger = logging.getLogger(__name__)

# Per-movie lock registry preventing overlapping checks for the same movie
_LOCKS_GUARD = threading.Lock()
_MOVIE_LOCKS: dict[int, threading.Lock] = {}


def _get_movie_lock(movie_id: int) -> threading.Lock:
    with _LOCKS_GUARD:
        if movie_id not in _MOVIE_LOCKS:
            _MOVIE_LOCKS[movie_id] = threading.Lock()
        return _MOVIE_LOCKS[movie_id]


def save_monitoring_history(
    movie: Movie,
    previous_status: str | None,
    result: DetectionResult,
    checked_at: datetime,
) -> MonitoringHistory:
    """Persist a single check result into the monitoring_history table."""
    entry = MonitoringHistory(
        movie_id=movie.id,
        previous_status=previous_status,
        status=result.status,
        detected_dates=json.dumps(result.detected_dates),
        detected_showtimes=json.dumps(result.detected_showtimes),
        checked_at=checked_at,
        error_message=result.error_message,
    )
    db.session.add(entry)
    return entry


def prune_monitoring_history(max_entries: int = 20) -> int:
    """Keep only the newest `max_entries` rows in monitoring_history."""
    limit = max(1, int(max_entries))
    stale_rows = (
        MonitoringHistory.query.order_by(
            MonitoringHistory.checked_at.desc(), MonitoringHistory.id.desc()
        )
        .offset(limit)
        .all()
    )
    for row in stale_rows:
        db.session.delete(row)
    return len(stale_rows)


def _build_target_fetch_url(booking_url: str, target_date: str | None) -> str:
    """
    If `target_date` (YYYY-MM-DD) is set on a BookMyShow /buytickets/.../YYYYMMDD URL,
    swap the date segment so we fetch that exact date's showtimes.
    """
    clean_date = (target_date or "").strip()
    if not clean_date or "bookmyshow.com" not in booking_url.lower():
        return booking_url
    compact = clean_date.replace("-", "")
    if re.search(r"/20\d{6}(?=[/?#]|$)", booking_url):
        return re.sub(r"/20\d{6}(?=[/?#]|$)", f"/{compact}", booking_url, count=1)
    return booking_url


def check_booking_availability(
    movie: Movie,
    adapter: BookingDataAdapter | None = None,
) -> dict:
    """
    Check booking availability for a single Movie record, save history,
    and trigger notifications on CLOSED -> OPEN (or newly opened dates).
    """
    lock = _get_movie_lock(movie.id)
    if not lock.acquire(blocking=False):
        logger.info("Skipping overlapping check for movie id=%s (%s)", movie.id, movie.movie_name)
        return {
            "movie_id": movie.id,
            "skipped": True,
            "reason": "Check already in progress for this movie.",
        }

    try:
        cfg = current_app.config
        timeout = int(cfg.get("REQUEST_TIMEOUT_SECONDS", 15))
        adapter_mode = cfg.get("MONITORING_ADAPTER", "auto")
        use_playwright = bool(cfg.get("USE_PLAYWRIGHT", False))

        fetch_url = _build_target_fetch_url(
            movie.booking_url, getattr(movie, "target_date", None)
        )
        active_adapter = adapter or get_adapter_for_url(
            fetch_url,
            adapter_mode=adapter_mode,
            use_playwright=use_playwright,
        )

        fetch_res = active_adapter.fetch(fetch_url, timeout=timeout)
        checked_at = datetime.now(timezone.utc)
        previous_status = movie.current_status

        if not fetch_res.ok and not fetch_res.html:
            detection = DetectionResult(
                status=STATUS_UNKNOWN,
                reason=fetch_res.error_message or "Failed to retrieve target page.",
                error_message=fetch_res.error_message,
            )
        else:
            detection = detect_booking_status(
                html_content=fetch_res.html,
                status_code=fetch_res.status_code,
                url=fetch_url,
                theatre_filter=movie.theatre,
                target_movie=getattr(movie, "target_movie", None),
                target_date=getattr(movie, "target_date", None),
            )

        movie.previous_status = previous_status
        movie.current_status = detection.status
        movie.set_detected_dates(detection.detected_dates)
        movie.set_detected_showtimes(detection.detected_showtimes)
        movie.last_error = detection.error_message
        movie.last_checked = checked_at

        save_monitoring_history(movie, previous_status, detection, checked_at)

        notification_results = dispatch_booking_notifications(
            movie=movie,
            previous_status=previous_status,
            new_status=detection.status,
            detected_dates=detection.detected_dates,
            detected_showtimes=detection.detected_showtimes,
        )

        db.session.flush()
        max_history = int(cfg.get("MAX_HISTORY_ENTRIES", 20))
        prune_monitoring_history(max_history)
        db.session.commit()

        logger.info(
            "Checked movie id=%s (%s): %s -> %s",
            movie.id,
            movie.movie_name,
            previous_status,
            detection.status,
        )
        return {
            "movie_id": movie.id,
            "movie_name": movie.movie_name,
            "previous_status": previous_status,
            "current_status": detection.status,
            "detected_dates": detection.detected_dates,
            "detected_showtimes": detection.detected_showtimes,
            "reason": detection.reason,
            "error_message": detection.error_message,
            "notifications": notification_results,
            "checked_at": checked_at.isoformat(),
            "skipped": False,
        }
    except Exception as exc:
        db.session.rollback()
        logger.exception("Unexpected error checking movie id=%s: %s", movie.id, exc)
        return {
            "movie_id": movie.id,
            "skipped": False,
            "error_message": str(exc),
        }
    finally:
        lock.release()


def monitor_all_movies(app=None) -> list[dict]:
    """Check all active (is_monitoring=True) movies sequentially."""
    if app is not None:
        with app.app_context():
            return _run_all_active_checks()
    return _run_all_active_checks()


def _run_all_active_checks() -> list[dict]:
    active_movies = Movie.query.filter_by(is_monitoring=True).order_by(Movie.id.asc()).all()
    results: list[dict] = []
    for movie in active_movies:
        results.append(check_booking_availability(movie))
    return results
