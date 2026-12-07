"""
Background scheduler built with APScheduler.

Features:
- Configurable interval (default: 5 minutes) stored in SQLite Settings.
- Safe restart recovery: reads saved interval on boot and creates a single
  named job (`replace_existing=True`, `coalesce=True`, `max_instances=1`).
- Never creates duplicate scheduled jobs.
"""

import logging
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.interval import IntervalTrigger
from models import Settings
from .checker import monitor_all_movies

logger = logging.getLogger(__name__)

MONITOR_JOB_ID = "monitor_all_movies_job"

_scheduler: BackgroundScheduler | None = None
_flask_app = None


def init_scheduler(app) -> BackgroundScheduler:
    """Initialize and start the singleton background scheduler safely."""
    global _scheduler, _flask_app
    _flask_app = app

    if _scheduler is not None and _scheduler.running:
        return _scheduler

    _scheduler = BackgroundScheduler(
        job_defaults={
            "coalesce": True,
            "max_instances": 1,
            "misfire_grace_time": 60,
        }
    )

    with app.app_context():
        settings = Settings.get_or_create(
            default_interval=app.config.get("DEFAULT_CHECK_INTERVAL_MINUTES", 5)
        )
        interval_minutes = max(1, int(settings.check_interval or 5))

    _scheduler.add_job(
        func=lambda: monitor_all_movies(app),
        trigger=IntervalTrigger(minutes=interval_minutes),
        id=MONITOR_JOB_ID,
        name="Periodic BookMyShow Availability Monitor",
        replace_existing=True,
    )
    _scheduler.start()
    logger.info("Background scheduler started (interval=%s min).", interval_minutes)
    return _scheduler


def reschedule_monitor_job(interval_minutes: int) -> None:
    """Update the running scheduler job interval without duplicating jobs."""
    interval = max(1, int(interval_minutes))
    if _scheduler is None or not _scheduler.running or _flask_app is None:
        return

    _scheduler.add_job(
        func=lambda: monitor_all_movies(_flask_app),
        trigger=IntervalTrigger(minutes=interval),
        id=MONITOR_JOB_ID,
        name="Periodic BookMyShow Availability Monitor",
        replace_existing=True,
    )
    logger.info("Rescheduled monitoring job to every %s minute(s).", interval)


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
    global _scheduler
    if _scheduler is not None and _scheduler.running:
        _scheduler.shutdown(wait=False)
        logger.info("Background scheduler stopped.")
    _scheduler = None
