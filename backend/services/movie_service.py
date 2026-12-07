"""Business logic helpers for Movie CRUD and filtering."""

import re
from flask import current_app
from sqlalchemy import or_
from database.db import db
from models import Movie
from monitoring.detector import STATUS_OPEN
from notifications.dispatcher import build_availability_signature
from .url_metadata import extract_url_metadata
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


def _validate_iso_date(raw_date: str | None, field_label: str = "Date") -> str | None:
    cleaned = (raw_date or "").strip()
    if not cleaned:
        return None
    if not DATE_STR_PATTERN.match(cleaned):
        raise MovieValidationError(
            f"{field_label} must be in YYYY-MM-DD format (e.g. 2026-12-12)."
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
    """
    Validate payload and persist a new Movie row.
    If movie_name or city is omitted, automatically extracts metadata from the URL.
    """
    movie_name = (payload.get("movie_name") or "").strip()
    city = (payload.get("city") or "").strip()
    theatre = (payload.get("theatre") or "").strip() or None
    target_movie = (payload.get("target_movie") or "").strip() or None
    raw_url = payload.get("booking_url") or ""

    allow_mock = bool(current_app.config.get("ALLOW_MOCK_URLS", True))
    try:
        booking_url = validate_booking_url(raw_url, allow_mock=allow_mock)
    except URLValidationError as exc:
        raise MovieValidationError(str(exc)) from exc

    target_date = _validate_iso_date(payload.get("target_date"), "Target booking date")

    # Allow multiple movie+theatre+date combinations even on the same booking URL,
    # only rejecting exact duplicate (booking_url, target_movie, target_date, theatre).
    duplicate_candidates = Movie.query.filter_by(booking_url=booking_url).all()
    for dup in duplicate_candidates:
        if (
            (dup.target_movie or "").strip().lower() == (target_movie or "").lower()
            and (dup.target_date or "").strip() == (target_date or "")
            and (dup.theatre or "").strip().lower() == (theatre or "").lower()
        ):
            raise MovieValidationError(
                "This exact URL + movie + theatre + date combination is already being monitored."
            )

    watch_only_future = bool(payload.get("watch_only_future_dates", False))
    watch_after_date = _validate_iso_date(payload.get("watch_after_date"), "Watch-after date")
    baseline_dates: list[str] = []
    baseline_open = False

    # Auto-populate missing fields from URL + live page metadata
    if not movie_name or not city or (watch_only_future and not watch_after_date and not target_date):
        extracted = extract_url_metadata(booking_url, fetch_live=True)
        if not movie_name:
            movie_name = (
                f"{target_movie} — {extracted.theatre or extracted.movie_name}"
                if target_movie
                else extracted.movie_name
            )
        if not city:
            city = extracted.city
        if theatre is None and extracted.theatre:
            theatre = extracted.theatre
        if (
            watch_only_future
            and not watch_after_date
            and not target_date
            and not target_movie
            and extracted.current_status == STATUS_OPEN
        ):
            baseline_open = True
            baseline_dates = extracted.detected_dates

    if not movie_name:
        raise MovieValidationError("Movie name could not be determined.")
    if not city:
        raise MovieValidationError("City could not be determined.")

    preference = _validate_preference(payload.get("notification_preference"))

    movie = Movie(
        movie_name=movie_name,
        booking_url=booking_url,
        city=city,
        theatre=theatre,
        notification_preference=preference,
        watch_after_date=watch_after_date,
        target_movie=target_movie,
        target_date=target_date,
        is_monitoring=bool(payload.get("is_monitoring", True)),
        current_status="UNKNOWN",
    )
    if baseline_open:
        movie.last_notified_status = STATUS_OPEN
        movie.last_notified_signature = build_availability_signature(
            STATUS_OPEN, baseline_dates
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

        existing_candidates = Movie.query.filter(
            Movie.booking_url == new_url, Movie.id != movie.id
        ).all()
        t_movie = (
            (payload.get("target_movie") or "").strip()
            if "target_movie" in payload
            else (movie.target_movie or "")
        )
        t_date = (
            (payload.get("target_date") or "").strip()
            if "target_date" in payload
            else (movie.target_date or "")
        )
        t_theatre = (
            (payload.get("theatre") or "").strip()
            if "theatre" in payload
            else (movie.theatre or "")
        )
        for existing in existing_candidates:
            if (
                (existing.target_movie or "").strip().lower() == t_movie.lower()
                and (existing.target_date or "").strip() == t_date
                and (existing.theatre or "").strip().lower() == t_theatre.lower()
            ):
                raise MovieValidationError(
                    "Another monitoring entry already uses this exact URL, movie, theatre, and date."
                )
        movie.booking_url = new_url

    if "notification_preference" in payload:
        movie.notification_preference = _validate_preference(
            payload.get("notification_preference")
        )

    if "watch_after_date" in payload:
        movie.watch_after_date = _validate_iso_date(
            payload.get("watch_after_date"), "Watch-after date"
        )

    if "target_movie" in payload:
        movie.target_movie = (payload.get("target_movie") or "").strip() or None

    if "target_date" in payload:
        movie.target_date = _validate_iso_date(
            payload.get("target_date"), "Target booking date"
        )

    if "is_monitoring" in payload:
        movie.is_monitoring = bool(payload.get("is_monitoring"))

    if payload.get("seed_baseline") and movie.current_status == STATUS_OPEN:
        movie.last_notified_status = STATUS_OPEN
        movie.last_notified_signature = build_availability_signature(
            STATUS_OPEN, movie.get_detected_dates()
        )

    db.session.commit()
    return movie
