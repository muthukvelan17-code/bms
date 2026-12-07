"""Business logic helpers for Movie CRUD and filtering."""

import re
from flask import current_app
from sqlalchemy import or_
from database.db import db
from models import Movie
from .url_validator import URLValidationError, validate_booking_url

VALID_PREFERENCES = {"telegram", "email", "both", "none"}
DATE_STR_PATTERN = re.compile(r"^20\d{2}-\d{2}-\d{2}$")


class MovieValidationError(ValueError):
    """Raised when movie input payload is invalid."""


def _validate_preference(pref: str | None) -> str:
    value = (pref or "telegram").strip().lower()
    if value not in VALID_PREFERENCES:
        raise MovieValidationError(
            "Notification preference must be one of: telegram, email, both, none."
        )
    return value


def _validate_watch_after_date(raw_date: str | None) -> str | None:
    cleaned = (raw_date or "").strip()
    if not cleaned:
        return None
    if not DATE_STR_PATTERN.match(cleaned):
        raise MovieValidationError(
            "Watch-after date must be in YYYY-MM-DD format (e.g. 2026-12-09)."
        )
    return cleaned


def list_movies(
    search: str | None = None,
    status: str | None = None,
    city: str | None = None,
) -> list[Movie]:
    """Return movies ordered by creation time descending, with optional filters."""
    query = Movie.query

    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Movie.movie_name.ilike(term),
                Movie.city.ilike(term),
                Movie.theatre.ilike(term),
                Movie.booking_url.ilike(term),
            )
        )

    if status and status.strip() and status.strip().upper() != "ALL":
        query = query.filter(Movie.current_status == status.strip().upper())

    if city and city.strip() and city.strip().upper() != "ALL":
        query = query.filter(Movie.city.ilike(city.strip()))

    return query.order_by(Movie.created_at.desc(), Movie.id.desc()).all()


def create_movie(payload: dict) -> Movie:
    """Validate payload and persist a new Movie row."""
    movie_name = (payload.get("movie_name") or "").strip()
    city = (payload.get("city") or "").strip()
    theatre = (payload.get("theatre") or "").strip() or None
    raw_url = payload.get("booking_url") or ""

    if not movie_name:
        raise MovieValidationError("Movie name is required.")
    if not city:
        raise MovieValidationError("City is required.")

    allow_mock = bool(current_app.config.get("ALLOW_MOCK_URLS", True))
    try:
        booking_url = validate_booking_url(raw_url, allow_mock=allow_mock)
    except URLValidationError as exc:
        raise MovieValidationError(str(exc)) from exc

    if Movie.query.filter_by(booking_url=booking_url).first():
        raise MovieValidationError("This booking URL is already being monitored.")

    preference = _validate_preference(payload.get("notification_preference"))
    watch_after_date = _validate_watch_after_date(payload.get("watch_after_date"))

    movie = Movie(
        movie_name=movie_name,
        booking_url=booking_url,
        city=city,
        theatre=theatre,
        notification_preference=preference,
        watch_after_date=watch_after_date,
        is_monitoring=bool(payload.get("is_monitoring", True)),
        current_status="UNKNOWN",
    )
    db.session.add(movie)
    db.session.commit()
    return movie


def update_movie(movie: Movie, payload: dict) -> Movie:
    """Update editable fields on an existing Movie row safely."""
    if "movie_name" in payload:
        name = (payload.get("movie_name") or "").strip()
        if not name:
            raise MovieValidationError("Movie name cannot be empty.")
        movie.movie_name = name

    if "city" in payload:
        city = (payload.get("city") or "").strip()
        if not city:
            raise MovieValidationError("City cannot be empty.")
        movie.city = city

    if "theatre" in payload:
        movie.theatre = (payload.get("theatre") or "").strip() or None

    if "booking_url" in payload:
        allow_mock = bool(current_app.config.get("ALLOW_MOCK_URLS", True))
        try:
            new_url = validate_booking_url(payload.get("booking_url") or "", allow_mock=allow_mock)
        except URLValidationError as exc:
            raise MovieValidationError(str(exc)) from exc

        existing = Movie.query.filter(
            Movie.booking_url == new_url, Movie.id != movie.id
        ).first()
        if existing:
            raise MovieValidationError("Another movie is already using this booking URL.")
        movie.booking_url = new_url

    if "notification_preference" in payload:
        movie.notification_preference = _validate_preference(
            payload.get("notification_preference")
        )

    if "watch_after_date" in payload:
        movie.watch_after_date = _validate_watch_after_date(
            payload.get("watch_after_date")
        )

    if "is_monitoring" in payload:
        movie.is_monitoring = bool(payload.get("is_monitoring"))

    db.session.commit()
    return movie
