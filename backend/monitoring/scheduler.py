"""
Background scheduler built with APScheduler.

Features:
- Configurable interval (default: 5 minutes) stored in SQLite Settings.
- Safe restart recovery: reads saved interval on boot and creates a single
  named job (`replace_existing=True`, `coalesce=True`, `max_instances=1`).
- Never creates duplicate scheduled jobs.
"""

import logging
import os
from pathlib import Path
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.interval import IntervalTrigger
from models import Movie, Settings
from .checker import monitor_due_movies

logger = logging.getLogger(__name__)

MONITOR_JOB_ID = "monitor_all_movies_job"

_scheduler: BackgroundScheduler | None = None
_flask_app = None
_lock_file_handle = None


def _acquire_scheduler_process_lock(app) -> bool:
    """Prevent duplicate schedulers across multiple Python processes on the same machine."""
    global _lock_file_handle
    if app.config.get("TESTING", False):
        return True
    lock_path = Path(app.config["BASE_DIR"]) / ".scheduler.lock"
    try:
        fh = open(lock_path, "a+")
        if os.name == "nt":
            import msvcrt

            fh.seek(0)
            msvcrt.locking(fh.fileno(), msvcrt.LK_NBLCK, 1)
        _lock_file_handle = fh
        return True
    except OSError:
        logger.warning("Another scheduler instance already holds %s; skipping duplicate scheduler.", lock_path)
        return False


def _compute_effective_tick_minutes(default_global: int = 5) -> int:
    """Use the smallest active interval (global or per-movie override) for the scheduler heartbeat."""
    settings = Settings.get_or_create(default_interval=default_global)
    global_interval = max(1, int(settings.check_interval or 5))
    custom_rows = (
        Movie.query.filter(
            Movie.is_monitoring.is_(True),
            Movie.check_interval_minutes.isnot(None),
        )
        .with_entities(Movie.check_interval_minutes)
        .all()
    )
    custom_intervals = [max(1, int(r[0])) for r in custom_rows if r[0] is not None]
    return min([global_interval, *custom_intervals]) if custom_intervals else global_interval


def init_scheduler(app) -> BackgroundScheduler | None:
    """Initialize and start the singleton background scheduler safely."""
    global _scheduler, _flask_app
    _flask_app = app

    if _scheduler is not None and _scheduler.running:
        return _scheduler

    if not _acquire_scheduler_process_lock(app):
        return None

    _scheduler = BackgroundScheduler(
        job_defaults={
            "coalesce": True,
            "max_instances": 1,
            "misfire_grace_time": 60,
        }
    )

    with app.app_context():
        interval_minutes = _compute_effective_tick_minutes(
            default_global=app.config.get("DEFAULT_CHECK_INTERVAL_MINUTES", 5)
        )

    _scheduler.add_job(
        func=lambda: monitor_due_movies(app),
        trigger=IntervalTrigger(minutes=interval_minutes),
        id=MONITOR_JOB_ID,
        name="Periodic BookMyShow Availability Monitor",
        replace_existing=True,
    )
    _scheduler.start()
    logger.info("Background scheduler started (tick=%s min).", interval_minutes)
    return _scheduler


def sync_scheduler_interval() -> None:
    """Recompute the scheduler tick interval from global settings and per-movie overrides."""
    if _scheduler is None or not _scheduler.running or _flask_app is None:
        return
    tick_minutes = _compute_effective_tick_minutes(
        default_global=_flask_app.config.get("DEFAULT_CHECK_INTERVAL_MINUTES", 5)
    )
    _scheduler.add_job(
        func=lambda: monitor_due_movies(_flask_app),
        trigger=IntervalTrigger(minutes=tick_minutes),
        id=MONITOR_JOB_ID,
        name="Periodic BookMyShow Availability Monitor",
        replace_existing=True,
    )
    logger.info("Synced scheduler tick interval to every %s minute(s).", tick_minutes)


def reschedule_monitor_job(interval_minutes: int) -> None:
    """Update the running scheduler job interval without duplicating jobs."""
    _ = max(1, int(interval_minutes))
    sync_scheduler_interval()


def get_scheduler_status() -> dict:
    """Return scheduler running state and next scheduled run timestamp."""
    if _scheduler is None or not _scheduler.running:
        return {
            "running": False,
            "next_run_time": None,
            "job_id": MONITOR_JOB_ID,
        }

    job = _scheduler.get_job(MONITOR_JOB_ID)
    next_run = job.next_run_time.isoformat() if job and job.next_run_time else None
    return {
        "running": True,
        "next_run_time": next_run,
        "job_id": MONITOR_JOB_ID,
    }


def shutdown_scheduler() -> None:
    """Gracefully stop the background scheduler."""
    global _scheduler, _lock_file_handle
    if _scheduler is not None and _scheduler.running:
        _scheduler.shutdown(wait=False)
        logger.info("Background scheduler stopped.")
    _scheduler = None
    if _lock_file_handle is not None:
        try:
            _lock_file_handle.close()
        except OSError:
            pass
        _lock_file_handle = None
