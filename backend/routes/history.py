"""Monitoring history and notification log endpoints."""

from flask import Blueprint, jsonify, request
from database.db import db
from models import MonitoringHistory, Notification
from .auth import require_api_key_if_configured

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


@history_bp.delete("/history")
@require_api_key_if_configured
def clear_monitoring_history():
    """Delete monitoring history entries, optionally keeping the latest `keep` rows."""
    keep = request.args.get("keep", type=int)
    if keep is not None and keep >= 0:
        stale = (
            MonitoringHistory.query.order_by(
                MonitoringHistory.checked_at.desc(), MonitoringHistory.id.desc()
            )
            .offset(keep)
            .all()
        )
        for row in stale:
            db.session.delete(row)
        deleted = len(stale)
    else:
        deleted = MonitoringHistory.query.delete()
    db.session.commit()
    return jsonify({"deleted": deleted})


@history_bp.delete("/notifications")
@require_api_key_if_configured
def clear_notification_history():
    """Delete notification history entries, optionally keeping the latest `keep` rows."""
    keep = request.args.get("keep", type=int)
    if keep is not None and keep >= 0:
        stale = (
            Notification.query.order_by(
                Notification.sent_at.desc(), Notification.id.desc()
            )
            .offset(keep)
            .all()
        )
        for row in stale:
            db.session.delete(row)
        deleted = len(stale)
    else:
        deleted = Notification.query.delete()
    db.session.commit()
    return jsonify({"deleted": deleted})
