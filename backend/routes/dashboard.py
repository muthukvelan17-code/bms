"""Dashboard summary and health check endpoints."""

from flask import Blueprint, jsonify
from sqlalchemy import func
from database.db import db
from models import Movie, Settings
from models.movie import format_utc_iso
from monitoring.detector import (
    STATUS_ACCESS_BLOCKED,
    STATUS_CLOSED,
    STATUS_NO_SHOWS,
    STATUS_OPEN,
    STATUS_UNKNOWN,
)
from monitoring.scheduler import get_scheduler_status

dashboard_bp = Blueprint("dashboard", __name__, url_prefix="/api")


@dashboard_bp.get("/health")
def health_check():
    """Lightweight health check endpoint."""
    return jsonify({"status": "ok", "service": "movie-booking-monitor"})


@dashboard_bp.get("/dashboard")
def get_dashboard_summary():
    """Return high-level metrics for the dashboard summary cards."""
    total_movies = Movie.query.count()
    active_monitoring = Movie.query.filter_by(is_monitoring=True).count()
    available_bookings = Movie.query.filter_by(current_status=STATUS_OPEN).count()
    closed_bookings = Movie.query.filter(
        Movie.current_status.in_([STATUS_CLOSED, STATUS_NO_SHOWS])
    ).count()
    unknown_bookings = Movie.query.filter(
        Movie.current_status.in_([STATUS_UNKNOWN, STATUS_ACCESS_BLOCKED])
    ).count()
    blocked_bookings = Movie.query.filter_by(current_status=STATUS_ACCESS_BLOCKED).count()

    last_checked_dt = db.session.query(func.max(Movie.last_checked)).scalar()
    settings = Settings.get_or_create()
    scheduler = get_scheduler_status()

    cities = [
        row[0]
        for row in db.session.query(Movie.city).distinct().order_by(Movie.city.asc()).all()
        if row[0]
    ]

    return jsonify(
        {
            "total_movies": total_movies,
            "active_monitoring": active_monitoring,
            "available_bookings": available_bookings,
            "closed_bookings": closed_bookings,
            "unknown_bookings": unknown_bookings,
            "blocked_bookings": blocked_bookings,
            "last_checked": format_utc_iso(last_checked_dt),
            "next_scheduled_check": scheduler.get("next_run_time"),
            "scheduler_running": scheduler.get("running", False),
            "check_interval": settings.check_interval,
            "cities": cities,
        }
    )
