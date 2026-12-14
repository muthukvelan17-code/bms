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
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse
from flask import current_app
from database.db import db
from models import Movie, MonitoringHistory
from notifications.dispatcher import dispatch_booking_notifications
from .adapter import BookingDataAdapter, get_adapter_for_url
from .detector import DetectionResult, STATUS_OPEN, STATUS_UNKNOWN, detect_booking_status

logger = logging.getLogger(__name__)

# Per-movie lock registry preventing overlapping checks for the same movie
_LOCKS_GUARD = threading.Lock()
_MOVIE_LOCKS: dict[int, threading.Lock] = {}


def _get_movie_lock(movie_id: int) -> threading.Lock:
    with _LOCKS_GUARD:
        if movie_id not in _MOVIE_LOCKS:
            _MOVIE_LOCKS[movie_id] = threading.Lock()
        return _MOVIE_LOCKS[movie_id]


def build_date_url(url: str, target_iso_date: str) -> str | None:
    """Build a date-specific BookMyShow or District URL for full-day showtime lookup."""
    if not url or not target_iso_date or not re.fullmatch(r"20\d{2}-\d{2}-\d{2}", target_iso_date):
        return None
    parsed = urlparse(url)
    host = (parsed.netloc or "").lower()
    if "bookmyshow.com" in host:
        compact_date = target_iso_date.replace("-", "")
        new_path, count = re.subn(r"/20\d{6}(?=/|$)", f"/{compact_date}", parsed.path, count=1)
        if count == 0:
            return None
        return urlunparse(parsed._replace(path=new_path))
    if "district.in" in host:
        query_items = [(k, v) for k, v in parse_qsl(parsed.query, keep_blank_values=True) if k.lower() != "fromdate"]
        query_items.append(("fromdate", target_iso_date))
        return urlunparse(parsed._replace(query=urlencode(query_items)))
    return None


_AM_TIME_RE = re.compile(r"\b(?:0?[1-9]|1[0-2]):[0-5]\d\s?AM\b", re.IGNORECASE)


def enrich_full_day_showtimes(
    url: str,
    detection: DetectionResult,
    adapter: BookingDataAdapter,
    timeout: int = 15,
    theatre_filter: str | None = None,
) -> DetectionResult:
    """
    When today's page only has late PM shows left (no AM shows), inspect the nearest
    future open date so full-day AM + PM shows with movie names are populated.
    """
    if detection.status != STATUS_OPEN or not url.lower().startswith(("http://", "https://")):
        return detection
    if any(_AM_TIME_RE.search(s) for s in detection.detected_showtimes):
        return detection

    today_iso = datetime.now().strftime("%Y-%m-%d")

    # If the URL explicitly targets today or a future date (e.g. .../20261217),
    # keep that exact date's shows rather than replacing them with a different date.
    bms_date_match = re.search(r"/(20\d{2})(\d{2})(\d{2})(?=/|$)", url)
    if bms_date_match:
        explicit_iso = f"{bms_date_match.group(1)}-{bms_date_match.group(2)}-{bms_date_match.group(3)}"
        if explicit_iso >= today_iso:
            return detection
    for k, v in parse_qsl(urlparse(url).query, keep_blank_values=True):
        if k.lower() == "fromdate" and re.fullmatch(r"20\d{2}-\d{2}-\d{2}", v.strip()) and v.strip() >= today_iso:
            return detection

    future_dates = sorted(
        d
        for d in detection.detected_dates
        if re.fullmatch(r"20\d{2}-\d{2}-\d{2}", d) and d > today_iso
    )
    if not future_dates:
        return detection

    next_url = build_date_url(url, future_dates[0])
    if not next_url or next_url == url:
        return detection

    try:
        future_res = adapter.fetch(next_url, timeout=timeout)
        if not future_res.ok or not future_res.html:
            return detection
        future_det = detect_booking_status(
            html_content=future_res.html,
            status_code=future_res.status_code,
            url=next_url,
            theatre_filter=theatre_filter,
        )
        if future_det.detected_showtimes and (
            any(_AM_TIME_RE.search(s) for s in future_det.detected_showtimes)
            or len(future_det.detected_showtimes) > len(detection.detected_showtimes)
        ):
            detection.detected_showtimes = future_det.detected_showtimes
    except Exception as exc:
        logger.debug("Full-day showtime lookup skipped for %s: %s", next_url, exc)

    return detection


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

        active_adapter = adapter or get_adapter_for_url(
            movie.booking_url,
            adapter_mode=adapter_mode,
            use_playwright=use_playwright,
        )

        fetch_res = active_adapter.fetch(movie.booking_url, timeout=timeout)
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
                url=movie.booking_url,
                theatre_filter=movie.theatre,
            )
            detection = enrich_full_day_showtimes(
                url=movie.booking_url,
                detection=detection,
                adapter=active_adapter,
                timeout=timeout,
                theatre_filter=movie.theatre,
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


def monitor_due_movies(app=None) -> list[dict]:
    """Check only active movies whose per-movie or global interval has elapsed."""
    if app is not None:
        with app.app_context():
            return _run_due_active_checks()
    return _run_due_active_checks()


def _run_all_active_checks() -> list[dict]:
    active_movies = Movie.query.filter_by(is_monitoring=True).order_by(Movie.id.asc()).all()
    results: list[dict] = []
    for movie in active_movies:
        results.append(check_booking_availability(movie))
    return results


def _run_due_active_checks() -> list[dict]:
    from models import Settings

    settings = Settings.get_or_create()
    global_seconds = max(1, int(settings.check_interval or 5)) * 60
    now_utc = datetime.now(timezone.utc)
    active_movies = Movie.query.filter_by(is_monitoring=True).order_by(Movie.id.asc()).all()
    results: list[dict] = []
    for movie in active_movies:
        if movie.check_interval_seconds:
            interval_sec = max(10, int(movie.check_interval_seconds))
        elif movie.check_interval_minutes:
            interval_sec = max(1, int(movie.check_interval_minutes)) * 60
        else:
            interval_sec = global_seconds
        last = movie.last_checked
        if last is not None:
            if last.tzinfo is None:
                last = last.replace(tzinfo=timezone.utc)
            elapsed = (now_utc - last).total_seconds()
            if elapsed < max(1, interval_sec - 2):
                continue
        results.append(check_booking_availability(movie))
    return results
