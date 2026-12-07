"""Tests for multi-recipient email forwarding and specific movie/theatre/date monitoring."""

from unittest.mock import MagicMock, patch
from database import db
from models import EmailRecipient, Movie, Settings
from monitoring.adapter import AdapterResponse, BookingDataAdapter
from monitoring.checker import check_booking_availability
from monitoring.detector import STATUS_CLOSED, STATUS_OPEN, detect_booking_status


def test_email_recipients_crud_and_multi_recipient_forwarding(client, app):
    # Add two email recipients via API
    r1 = client.post(
        "/api/settings/emails",
        json={"email": "user1@example.com", "label": "Primary"},
    )
    assert r1.status_code == 201
    r2 = client.post(
        "/api/settings/emails",
        json={"email": "friend@example.com", "label": "Friend"},
    )
    assert r2.status_code == 201
    rec2_id = r2.get_json()["recipient"]["id"]

    # Duplicate email rejected
    dup = client.post("/api/settings/emails", json={"email": "USER1@example.com"})
    assert dup.status_code == 400

    # Edit second recipient
    edit = client.put(
        f"/api/settings/emails/{rec2_id}",
        json={"email": "colleague@example.com", "label": "Colleague"},
    )
    assert edit.status_code == 200
    assert edit.get_json()["recipient"]["email"] == "colleague@example.com"

    # Configure SMTP settings in test app
    app.config["SMTP_HOST"] = "smtp.example.com"
    app.config["SMTP_PORT"] = 587
    app.config["EMAIL_FROM"] = "alerts@example.com"
    settings = Settings.get_or_create()
    settings.email_enabled = True
    settings.telegram_enabled = False
    db.session.commit()

    # Add a specific Movie + Theatre + Date monitoring request
    movie_resp = client.post(
        "/api/movies",
        json={
            "movie_name": "Avatar - PVR Cinemas",
            "booking_url": "mock://closed",
            "city": "Chennai",
            "theatre": "PVR Cinemas, Chennai",
            "target_movie": "Avatar",
            "target_date": "2026-12-12",
            "notification_preference": "email",
            "check_immediately": False,
        },
    )
    assert movie_resp.status_code == 201
    movie = db.session.get(Movie, movie_resp.get_json()["movie"]["id"])

    class DynamicAvatarAdapter(BookingDataAdapter):
        def __init__(self):
            self.open_now = False

        def fetch(self, url: str, timeout: int = 15) -> AdapterResponse:
            if not self.open_now:
                # Open for a DIFFERENT movie on Dec 12 -> must NOT trigger
                html = """
                <html><body>
                  <h1>PVR Cinemas</h1>
                  <div role="button" tabindex="0" aria-pressed="true">Sat 12 Dec</div>
                  <div>Select Show Timings</div>
                  <div>Other Movie (UA) 10:30 AM</div>
                  <div>Home Cinemas in Chennai</div>
                </body></html>
                """
            else:
                # Avatar opens at PVR Cinemas on Dec 12 -> MUST trigger to both recipients
                html = """
                <html><body>
                  <h1>PVR Cinemas</h1>
                  <div role="button" tabindex="0" aria-pressed="true">Sat 12 Dec</div>
                  <div>Select Show Timings</div>
                  <div>Avatar (UA) English, 3D 10:15 AM 06:30 PM</div>
                  <div>Home Cinemas in Chennai</div>
                </body></html>
                """
            return AdapterResponse(ok=True, status_code=200, html=html, source="test")

    adapter = DynamicAvatarAdapter()
    mock_smtp_instance = MagicMock()

    with patch("notifications.email_service.smtplib.SMTP") as mock_smtp:
        mock_smtp.return_value.__enter__.return_value = mock_smtp_instance

        # Check 1: Different movie playing -> stays CLOSED, 0 emails sent
        res1 = check_booking_availability(movie, adapter=adapter)
        assert res1["current_status"] == STATUS_CLOSED
        assert mock_smtp_instance.send_message.call_count == 0

        # Check 2: Avatar opens on Dec 12 -> sends to BOTH active recipients once
        adapter.open_now = True
        res2 = check_booking_availability(movie, adapter=adapter)
        assert res2["current_status"] == STATUS_OPEN
        assert mock_smtp_instance.send_message.call_count == 2
        sent_recipients = [
            call.args[0]["To"] for call in mock_smtp_instance.send_message.call_args_list
        ]
        assert sent_recipients == ["user1@example.com", "colleague@example.com"]
        sent_msg = mock_smtp_instance.send_message.call_args_list[0].args[0]
        assert "Movie Booking Opened" in sent_msg["Subject"]
        assert "December 12, 2026" in sent_msg.get_body(preferencelist=("plain",)).get_content()

        # Check 3: Subsequent check -> NO duplicate emails
        check_booking_availability(movie, adapter=adapter)
        assert mock_smtp_instance.send_message.call_count == 2

    # Delete a recipient
    del_rec = client.delete(f"/api/settings/emails/{rec2_id}")
    assert del_rec.status_code == 200
    remaining = client.get("/api/settings/emails").get_json()["recipients"]
    assert len(remaining) == 1
    assert remaining[0]["email"] == "user1@example.com"


def test_multiple_movie_theatre_date_combos_and_footer_isolation(client):
    # Two different movie+date rules sharing the SAME cinema URL must both be allowed
    r1 = client.post(
        "/api/movies",
        json={
            "movie_name": "Avatar @ PVR (Dec 12)",
            "booking_url": "https://in.bookmyshow.com/cinemas/CHEN/pvr-palazzo/buytickets/PVPZ/20261207",
            "city": "Chennai",
            "theatre": "PVR Palazzo",
            "target_movie": "Avatar",
            "target_date": "2026-12-12",
            "check_immediately": False,
        },
    )
    r2 = client.post(
        "/api/movies",
        json={
            "movie_name": "Dune @ PVR (Dec 17)",
            "booking_url": "https://in.bookmyshow.com/cinemas/CHEN/pvr-palazzo/buytickets/PVPZ/20261207",
            "city": "Chennai",
            "theatre": "PVR Palazzo",
            "target_movie": "Dune",
            "target_date": "2026-12-17",
            "check_immediately": False,
        },
    )
    assert r1.status_code == 201
    assert r2.status_code == 201

    # HTML where 'Avatar' ONLY appears in the footer ('Movies Now Showing') and NOT in active showtimes
    html_footer_only = """
    <html><body>
      <h1>PVR Palazzo</h1>
      <div role="button" tabindex="0" aria-pressed="true">Sat 12 Dec</div>
      <div>Select Show Timings</div>
      <div>Train (UA16+) 10:15 AM</div>
      <div>Movies Now Showing Avatar Dune</div>
    </body></html>
    """
    res = detect_booking_status(
        html_footer_only,
        status_code=200,
        theatre_filter="PVR Palazzo",
        target_movie="Avatar",
        target_date="2026-12-12",
    )
    assert res.status == STATUS_CLOSED
