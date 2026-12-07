"""Monitoring history and notification log endpoints."""

from flask import Blueprint, jsonify, request
from models import MonitoringHistory, Notification

history_bp = Blueprint("history", __name__, url_prefix="/api")


@history_bp.get("/history")
def get_monitoring_history():
    """Return chronological monitoring check logs, optionally filtered by movie_id."""
    movie_id = request.args.get("movie_id", type=int)
    limit = min(max(request.args.get("limit", default=100, type=int), 1), 500)

    query = MonitoringHistory.query
    if movie_id is not None:
        query = query.filter_by(movie_id=movie_id)

    entries = (
        query.order_by(MonitoringHistory.checked_at.desc(), MonitoringHistory.id.desc())
        .limit(limit)
        .all()
    )
    return jsonify({"history": [entry.to_dict() for entry in entries]})


@history_bp.get("/notifications")
def get_notification_history():
    """Return sent/failed notification audit logs."""
    movie_id = request.args.get("movie_id", type=int)
    limit = min(max(request.args.get("limit", default=100, type=int), 1), 500)

    query = Notification.query
    if movie_id is not None:
        query = query.filter_by(movie_id=movie_id)

    items = (
        query.order_by(Notification.sent_at.desc(), Notification.id.desc())
        .limit(limit)
        .all()
    )
    return jsonify({"notifications": [item.to_dict() for item in items]})
