"""Movie CRUD, pause/resume, and manual check endpoints."""

from flask import Blueprint, jsonify, request
from database.db import db
from models import Movie
from monitoring.checker import check_booking_availability, monitor_all_movies
from monitoring.scheduler import sync_scheduler_interval
from services.movie_service import (
    MovieValidationError,
    create_movie,
    list_movies,
    update_movie,
)
from services.url_metadata import extract_url_metadata
from services.url_validator import URLValidationError
from .auth import require_api_key_if_configured

movies_bp = Blueprint("movies", __name__, url_prefix="/api/movies")


@movies_bp.get("")
def get_movies():
    """List monitored movies with optional search, status, and city filters."""
    search = request.args.get("search")
    status = request.args.get("status")
    city = request.args.get("city")
    movies = list_movies(search=search, status=status, city=city)
    return jsonify({"movies": [m.to_dict() for m in movies]})


@movies_bp.post("/inspect-url")
def inspect_booking_url():
    """Auto-extract movie/cinema name, city, theatre, and live status from any supported URL."""
    payload = request.get_json(silent=True) or {}
    raw_url = payload.get("booking_url") or ""
    try:
        info = extract_url_metadata(raw_url, fetch_live=True)
    except URLValidationError as exc:
        return jsonify({"error": str(exc)}), 400
    return jsonify({"metadata": info.to_dict()})


@movies_bp.post("")
@require_api_key_if_configured
def add_movie():
    """Add a new movie URL to monitor and optionally run an initial check."""
    payload = request.get_json(silent=True) or {}
    try:
        movie = create_movie(payload)
    except MovieValidationError as exc:
        return jsonify({"error": str(exc)}), 400

    sync_scheduler_interval()

    check_result = None
    if payload.get("check_immediately", True):
        check_result = check_booking_availability(movie)

    return (
        jsonify(
            {
                "movie": movie.to_dict(),
                "check_result": check_result,
            }
        ),
        201,
    )


@movies_bp.put("/<int:movie_id>")
@require_api_key_if_configured
def edit_movie(movie_id: int):
    """Edit an existing movie's details or notification preference."""
    movie = db.session.get(Movie, movie_id)
    if not movie:
        return jsonify({"error": "Movie not found."}), 404

    payload = request.get_json(silent=True) or {}
    try:
        updated = update_movie(movie, payload)
    except MovieValidationError as exc:
        return jsonify({"error": str(exc)}), 400

    sync_scheduler_interval()
    return jsonify({"movie": updated.to_dict()})


@movies_bp.delete("/<int:movie_id>")
@require_api_key_if_configured
def delete_movie(movie_id: int):
    """Delete a movie and its associated history/notifications."""
    movie = db.session.get(Movie, movie_id)
    if not movie:
        return jsonify({"error": "Movie not found."}), 404

    db.session.delete(movie)
    db.session.commit()
    sync_scheduler_interval()
    return jsonify({"deleted": True, "id": movie_id})


@movies_bp.post("/<int:movie_id>/pause")
@require_api_key_if_configured
def pause_movie(movie_id: int):
    """Pause periodic monitoring for a movie."""
    movie = db.session.get(Movie, movie_id)
    if not movie:
        return jsonify({"error": "Movie not found."}), 404

    movie.is_monitoring = False
    db.session.commit()
    sync_scheduler_interval()
    return jsonify({"movie": movie.to_dict()})


@movies_bp.post("/<int:movie_id>/resume")
@require_api_key_if_configured
def resume_movie(movie_id: int):
    """Resume periodic monitoring for a movie."""
    movie = db.session.get(Movie, movie_id)
    if not movie:
        return jsonify({"error": "Movie not found."}), 404

    movie.is_monitoring = True
    db.session.commit()
    sync_scheduler_interval()
    return jsonify({"movie": movie.to_dict()})


@movies_bp.post("/<int:movie_id>/check")
@require_api_key_if_configured
def trigger_single_check(movie_id: int):
    """Manually trigger an immediate availability check for one movie."""
    movie = db.session.get(Movie, movie_id)
    if not movie:
        return jsonify({"error": "Movie not found."}), 404

    result = check_booking_availability(movie)
    return jsonify({"movie": movie.to_dict(), "check_result": result})


@movies_bp.post("/check-all")
@require_api_key_if_configured
def trigger_all_checks():
    """Manually trigger an availability check across all active monitored movies."""
    results = monitor_all_movies()
    return jsonify({"checked_count": len(results), "results": results})
