"""Tests for status transitions, new booking date alerts, duplicate prevention, and Telegram/Email delivery."""

from unittest.mock import patch
from database import db
from models import Movie, MonitoringHistory, Notification, Settings
from monitoring.adapter import set_mock_scenario
from monitoring.checker import check_booking_availability
from monitoring.detector import STATUS_CLOSED, STATUS_OPEN


def test_closed_to_open_sends_telegram_once_and_prevents_duplicates(app):
    app.config["TELEGRAM_BOT_TOKEN"] = "test-token"
    app.config["TELEGRAM_CHAT_ID"] = "123456"

    movie = Movie(
        movie_name="Example Movie",
        booking_url="mock://closed",
        city="Chennai",
        theatre="Sathyam Cinemas",
        notification_preference="telegram",
    )
    db.session.add(movie)
    db.session.commit()

    with patch("notifications.dispatcher.send_telegram_notification") as mock_tg:
        mock_tg.return_value = (True, "Telegram notification sent.")

        # 1. Initial check: CLOSED -> no notification
        res1 = check_booking_availability(movie)
        assert res1["current_status"] == STATUS_CLOSED
        assert mock_tg.call_count == 0

        # 2. Switch fixture to OPEN -> CLOSED -> OPEN triggers 1 Telegram message
        set_mock_scenario("mock://closed", "open")
        res2 = check_booking_availability(movie)
        assert res2["previous_status"] == STATUS_CLOSED
        assert res2["current_status"] == STATUS_OPEN
        assert mock_tg.call_count == 1
        sent_msg = mock_tg.call_args[0][0]
        assert "Example Movie" in sent_msg
        assert "Chennai" in sent_msg
        assert "BOOKING OPEN" in sent_msg

        # 3. Subsequent check still OPEN with same dates -> NO duplicate alert
        res3 = check_booking_availability(movie)
        assert res3["current_status"] == STATUS_OPEN
        assert mock_tg.call_count == 1

    notifications = Notification.query.filter_by(movie_id=movie.id).all()
    assert len(notifications) == 1
    assert notifications[0].delivery_status == "sent"

    history = MonitoringHistory.query.filter_by(movie_id=movie.id).all()
    assert len(history) == 3


def test_new_booking_dates_trigger_once_when_new_slot_opens(app):
    movie = Movie(
        movie_name="Date Expansion Movie",
        booking_url="mock://dec8-only",
        city="Bengaluru",
        notification_preference="both",
    )
    db.session.add(movie)
    settings = Settings.get_or_create()
    settings.telegram_enabled = True
    settings.email_enabled = True
    db.session.commit()

    with patch("notifications.dispatcher.send_telegram_notification") as mock_tg, patch(
        "notifications.dispatcher.send_email_notification"
    ) as mock_email:
        mock_tg.return_value = (True, "Sent")
        mock_email.return_value = (True, "Sent")

        # Day 1: Dec 8 only -> notifies once on both channels
        check_booking_availability(movie)
        assert mock_tg.call_count == 1
        assert mock_email.call_count == 1

        # Re-check Day 1 same dates -> no duplicate
        check_booking_availability(movie)
        assert mock_tg.call_count == 1
        assert mock_email.call_count == 1

        # Day 2: Dec 8 + Dec 9 open -> notifies once ONLY with newly opened Dec 9
        set_mock_scenario("mock://dec8-only", "dec8-and-dec9")
        check_booking_availability(movie)
        assert mock_tg.call_count == 2
        assert mock_email.call_count == 2
        email_body = mock_email.call_args[0][1]
        assert "09 Dec" in email_body
        assert "08 Dec" not in email_body
        assert "2026-12-08" not in email_body
        tg_body = mock_tg.call_args[0][0]
        assert "2026-12-09" in tg_body
        assert "2026-12-08" not in tg_body

        # Re-check Day 2 -> no duplicate
        check_booking_availability(movie)
        assert mock_tg.call_count == 2
        assert mock_email.call_count == 2


def test_watch_after_date_only_notifies_when_dec10_or_later_opens(app):
    from monitoring.adapter import AdapterResponse, BookingDataAdapter

    class DynamicCinemaAdapter(BookingDataAdapter):
        def __init__(self):
            self.dec10_open = False

        def fetch(self, url: str, timeout: int = 15) -> AdapterResponse:
            dec10_attr = (
                'tabindex="0" aria-pressed="false"'
                if self.dec10_open
                else 'tabindex="-1" aria-disabled="true"'
            )
            html = f"""
            <html><body>
              <div role="button" tabindex="0" aria-pressed="true">Mon 07 Dec</div>
              <div role="button" tabindex="0" aria-pressed="false">Tue 08 Dec</div>
              <div role="button" tabindex="0" aria-pressed="false">Wed 09 Dec</div>
              <div role="button" {dec10_attr}>Thu 10 Dec</div>
              <div>10:10 PM</div>
            </body></html>
            """
            return AdapterResponse(ok=True, status_code=200, html=html, source="test")

    movie = Movie(
        movie_name="Rakki Cinemas: OMR, Kelambakkam",
        booking_url="https://in.bookmyshow.com/cinemas/CHEN/rakki-cinemas-omr-kelambakkam/buytickets/RAKK/20261207",
        city="Chennai",
        theatre="Rakki Cinemas: OMR, Kelambakkam",
        notification_preference="telegram",
        watch_after_date="2026-12-09",
    )
    db.session.add(movie)
    db.session.commit()

    adapter = DynamicCinemaAdapter()

    with patch("notifications.dispatcher.send_telegram_notification") as mock_tg:
        mock_tg.return_value = (True, "Sent")

        # Currently only Dec 7-9 open -> NO notification
        res1 = check_booking_availability(movie, adapter=adapter)
        assert res1["detected_dates"] == ["2026-12-07", "2026-12-08", "2026-12-09"]
        assert mock_tg.call_count == 0

        # Dec 10 opens -> sends notification ONCE
        adapter.dec10_open = True
        res2 = check_booking_availability(movie, adapter=adapter)
        assert "2026-12-10" in res2["detected_dates"]
        assert mock_tg.call_count == 1

        # Subsequent check with Dec 10 still open -> NO duplicate notification
        check_booking_availability(movie, adapter=adapter)
        assert mock_tg.call_count == 1


def test_notify_new_shows_alerts_once_when_new_showtime_opens_on_same_date(app):
    from monitoring.adapter import AdapterResponse, BookingDataAdapter
    from notifications.dispatcher import build_availability_signature, expand_show_slots

    class DynamicShowAdapter(BookingDataAdapter):
        def __init__(self):
            self.extra_shows = False

        def fetch(self, url: str, timeout: int = 15) -> AdapterResponse:
            extra_block = (
                """
                <div><span>Avengers: Doomsday (UA16+)</span><span>English</span><span>, 3D</span></div>
                <div><span>12:01 AM</span><span>09:30 AM</span></div>
                <div><span>Ramayana (U)</span><span>Tamil</span><span>, 3D</span></div>
                <div><span>06:15 PM</span></div>
                """
                if self.extra_shows
                else """
                <div><span>Avengers: Doomsday (UA16+)</span><span>English</span><span>, 3D</span></div>
                <div><span>12:01 AM</span></div>
                """
            )
            html = f"""
            <html><body>
              <div role="button" tabindex="0" aria-pressed="true">Thu 17 Dec</div>
              <div>SUBTITLES LANGUAGE</div>
              {extra_block}
              <div><span>Home</span><span>Cinemas in Chennai</span></div>
            </body></html>
            """
            return AdapterResponse(ok=True, status_code=200, html=html, source="test")

    settings = Settings.get_or_create()
    settings.email_enabled = True
    settings.telegram_enabled = False
    movie = Movie(
        movie_name="Rakki Cinemas: OMR, Kelambakkam (17 Dec)",
        booking_url="https://in.bookmyshow.com/cinemas/CHEN/rakki-cinemas-omr-kelambakkam/buytickets/RAKK/20261217",
        city="Chennai",
        theatre="Rakki Cinemas: OMR, Kelambakkam",
        notification_preference="email",
        notify_new_shows=True,
        current_status=STATUS_OPEN,
        last_notified_status=STATUS_OPEN,
        last_notified_signature=build_availability_signature(
            STATUS_OPEN,
            ["2026-12-17"],
            expand_show_slots(["Avengers: Doomsday (UA16+) (English, 3D): 12:01 AM"]),
        ),
    )
    db.session.add(movie)
    db.session.commit()

    adapter = DynamicShowAdapter()
    with patch("notifications.dispatcher.send_email_notification") as mock_email:
        mock_email.return_value = (True, "Sent")

        # 1. Baseline 12:01 AM only -> no duplicate mail
        check_booking_availability(movie, adapter=adapter)
        assert mock_email.call_count == 0

        # 2. New showtimes 09:30 AM + Ramayana 06:15 PM open -> sends 1 email with ONLY the newly opened slots
        adapter.extra_shows = True
        check_booking_availability(movie, adapter=adapter)
        assert mock_email.call_count == 1
        body = mock_email.call_args[0][1]
        assert "17 Dec" in body
        assert "09:30 AM" in body
        assert "Ramayana" in body
        assert "12:01 AM" not in body

        # 3. Subsequent check -> no duplicate mail
        check_booking_availability(movie, adapter=adapter)
        assert mock_email.call_count == 1
