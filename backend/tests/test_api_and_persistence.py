"""Tests for Flask API routes, SQLite persistence, and restart recovery."""

from pathlib import Path
import tempfile
from app import create_app
from config import Config
from database import db
from monitoring.scheduler import get_scheduler_status, init_scheduler, shutdown_scheduler


def test_movie_crud_pause_resume_and_history_api(client):
    # Invalid URL rejected
    bad_resp = client.post(
        "/api/movies",
        json={
            "movie_name": "Bad Movie",
            "booking_url": "https://notbookmyshow.com/movie/1",
            "city": "Mumbai",
        },
    )
    assert bad_resp.status_code == 400

    # Valid mock movie created and checked immediately
    create_resp = client.post(
        "/api/movies",
        json={
            "movie_name": "Leo",
            "booking_url": "mock://closed",
            "city": "Chennai",
            "theatre": "AGS Cinemas",
            "notification_preference": "telegram",
            "check_immediately": True,
        },
    )
    assert create_resp.status_code == 201
    movie = create_resp.get_json()["movie"]
    movie_id = movie["id"]
    assert movie["current_status"] == "BOOKING_CLOSED"

    # Pause and Resume
    pause_resp = client.post(f"/api/movies/{movie_id}/pause")
    assert pause_resp.status_code == 200
    assert pause_resp.get_json()["movie"]["is_monitoring"] is False

    resume_resp = client.post(f"/api/movies/{movie_id}/resume")
    assert resume_resp.status_code == 200
    assert resume_resp.get_json()["movie"]["is_monitoring"] is True

    # Edit movie
    edit_resp = client.put(
        f"/api/movies/{movie_id}",
        json={"theatre": "PVR Palazzo"},
    )
    assert edit_resp.status_code == 200
    assert edit_resp.get_json()["movie"]["theatre"] == "PVR Palazzo"

    # Dashboard summary reflects counts
    dash_resp = client.get("/api/dashboard")
    assert dash_resp.status_code == 200
    dash = dash_resp.get_json()
    assert dash["total_movies"] == 1
    assert dash["closed_bookings"] == 1

    # History endpoint has check entry
    hist_resp = client.get(f"/api/history?movie_id={movie_id}")
    assert hist_resp.status_code == 200
    assert len(hist_resp.get_json()["history"]) == 1

    # Delete movie
    del_resp = client.delete(f"/api/movies/{movie_id}")
    assert del_resp.status_code == 200
    assert client.get("/api/movies").get_json()["movies"] == []


def test_inspect_url_and_auto_populate_movie_from_url_only(client):
    inspect_resp = client.post(
        "/api/movies/inspect-url",
        json={"booking_url": "mock://dec8-only"},
    )
    assert inspect_resp.status_code == 200
    meta = inspect_resp.get_json()["metadata"]
    assert meta["current_status"] == "BOOKING_OPEN"
    assert meta["detected_dates"] == ["2026-12-08"]
    assert meta["suggested_watch_after_date"] == "2026-12-08"

    # Submit ONLY booking_url + watch_only_future_dates without manual name/city
    auto_create = client.post(
        "/api/movies",
        json={
            "booking_url": "mock://dec8-only",
            "watch_only_future_dates": True,
            "notification_preference": "none",
        },
    )
    assert auto_create.status_code == 201
    created_movie = auto_create.get_json()["movie"]
    assert created_movie["movie_name"]
    assert created_movie["city"] == "Chennai"
    assert created_movie["watch_after_date"] == ""
    assert created_movie["last_notified_status"] == "BOOKING_OPEN"
    assert created_movie["current_status"] == "BOOKING_OPEN"


def test_history_prunes_automatically_to_max_20_entries(client):
    create_resp = client.post(
        "/api/movies",
        json={
            "movie_name": "Prune Test",
            "booking_url": "mock://closed",
            "city": "Chennai",
            "notification_preference": "none",
            "check_immediately": False,
        },
    )
    movie_id = create_resp.get_json()["movie"]["id"]

    # Trigger 25 checks -> database retains only latest 20 entries
    for _ in range(25):
        resp = client.post(f"/api/movies/{movie_id}/check")
        assert resp.status_code == 200

    hist_resp = client.get("/api/history?limit=100")
    assert len(hist_resp.get_json()["history"]) == 20

    # Manual clear endpoint works as well
    del_resp = client.delete("/api/history")
    assert del_resp.status_code == 200
    assert del_resp.get_json()["deleted"] == 20
    assert client.get("/api/history").get_json()["history"] == []


def test_sqlite_persistence_and_scheduler_recovery_after_restart():
    with tempfile.TemporaryDirectory() as tmpdir:
        db_path = Path(tmpdir) / "persist_test.db"

        class PersistConfig(Config):
            TESTING = False
            SQLALCHEMY_DATABASE_URI = f"sqlite:///{db_path.as_posix()}"
            ALLOW_MOCK_URLS = True

        # Boot 1: add a movie and update check interval to 12 minutes
        app1 = create_app(config_class=PersistConfig, start_scheduler=False)
        client1 = app1.test_client()
        client1.post(
            "/api/movies",
            json={
                "movie_name": "Persisted Movie",
                "booking_url": "mock://closed",
                "city": "Hyderabad",
                "check_immediately": True,
            },
        )
        client1.put("/api/settings", json={"check_interval": 12})

        # Boot 2 (simulated restart): verify movie + interval + single scheduler job recovered
        app2 = create_app(config_class=PersistConfig, start_scheduler=False)
        try:
            scheduler = init_scheduler(app2)
            jobs = scheduler.get_jobs()
            assert len(jobs) == 1
            assert get_scheduler_status()["running"] is True

            # Calling init_scheduler again must NOT create duplicate jobs
            init_scheduler(app2)
            assert len(scheduler.get_jobs()) == 1

            client2 = app2.test_client()
            movies = client2.get("/api/movies").get_json()["movies"]
            assert len(movies) == 1
            assert movies[0]["movie_name"] == "Persisted Movie"
            settings = client2.get("/api/settings").get_json()["settings"]
            assert settings["check_interval"] == 12
        finally:
            shutdown_scheduler()
            with app2.app_context():
                db.session.remove()
                db.engine.dispose()
            with app1.app_context():
                db.session.remove()
                db.engine.dispose()


def test_per_movie_custom_check_interval_only_runs_due_movies(app):
    from datetime import datetime, timedelta, timezone
    from monitoring.checker import monitor_due_movies
    from models import Movie, Settings
    from database import db

    client = app.test_client()
    r1 = client.post(
        "/api/movies",
        json={
            "movie_name": "Fast Theatre",
            "booking_url": "mock://closed",
            "city": "Chennai",
            "check_interval_minutes": 1,
            "check_immediately": True,
        },
    )
    assert r1.status_code == 201
    assert r1.get_json()["movie"]["check_interval_minutes"] == 1

    r2 = client.post(
        "/api/movies",
        json={
            "movie_name": "Default Theatre",
            "booking_url": "mock://open",
            "city": "Chennai",
            "check_immediately": True,
        },
    )
    assert r2.status_code == 201
    assert r2.get_json()["movie"]["check_interval_minutes"] is None

    with app.app_context():
        settings = Settings.get_or_create()
        settings.check_interval = 3
        fast_m = db.session.get(Movie, r1.get_json()["movie"]["id"])
        default_m = db.session.get(Movie, r2.get_json()["movie"]["id"])
        # Simulate 65 seconds elapsed since both were checked
        past = datetime.now(timezone.utc) - timedelta(seconds=65)
        fast_m.last_checked = past
        default_m.last_checked = past
        db.session.commit()

        due_results = monitor_due_movies(app)
        checked_ids = [item["movie_id"] for item in due_results]
        assert fast_m.id in checked_ids
        assert default_m.id not in checked_ids

        # Second-level interval: 20s movie runs after 22s while 1m & 3m movies wait
        r3 = client.post(
            "/api/movies",
            json={
                "movie_name": "Turbo 20s Theatre",
                "booking_url": "mock://dec8-only",
                "city": "Chennai",
                "check_interval_seconds": 20,
                "check_immediately": True,
            },
        )
        assert r3.status_code == 201
        turbo_m = db.session.get(Movie, r3.get_json()["movie"]["id"])
        recent_22s = datetime.now(timezone.utc) - timedelta(seconds=22)
        turbo_m.last_checked = recent_22s
        fast_m.last_checked = recent_22s
        default_m.last_checked = recent_22s
        db.session.commit()

        due_22s = [item["movie_id"] for item in monitor_due_movies(app)]
        assert turbo_m.id in due_22s
        assert fast_m.id not in due_22s
        assert default_m.id not in due_22s
