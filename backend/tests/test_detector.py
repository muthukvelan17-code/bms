"""Tests for booking URL validation and modular HTML availability detection."""

import pytest
from monitoring.detector import (
    STATUS_ACCESS_BLOCKED,
    STATUS_CLOSED,
    STATUS_NO_SHOWS,
    STATUS_OPEN,
    STATUS_UNKNOWN,
    detect_booking_status,
)
from services.url_validator import URLValidationError, validate_booking_url


def test_valid_bookmyshow_urls():
    url = "https://in.bookmyshow.com/movies/chennai/example-movie/ET00123456"
    district_url = "https://www.district.in/movies/vettri-theatres-rgb-laser-chrompet-chennai-CD4891"
    assert validate_booking_url(url) == url
    assert validate_booking_url(district_url) == district_url
    assert validate_booking_url("mock://closed", allow_mock=True) == "mock://closed"


@pytest.mark.parametrize(
    "bad_url",
    [
        "",
        "not-a-url",
        "ftp://in.bookmyshow.com/movies/test",
        "javascript:alert(1)",
        "https://evil.com/bookmyshow.com/movies/test",
        "https://in.bookmyshow.com/",
        "https://user:pass@in.bookmyshow.com/movies/test",
    ],
)
def test_invalid_urls_rejected(bad_url):
    with pytest.raises(URLValidationError):
        validate_booking_url(bad_url, allow_mock=True)


def test_detect_booking_closed_state():
    html = """
    <html><body>
      <h1>Upcoming Movie</h1>
      <p>Bookings not yet open. Coming soon! Notify me when tickets go live.</p>
    </body></html>
    """
    result = detect_booking_status(html, status_code=200)
    assert result.status == STATUS_CLOSED
    assert result.detected_showtimes == []


def test_detect_booking_open_state_with_dates_and_times():
    html = """
    <html><body>
      <main data-booking-open="true">
        <h1>Upcoming Movie</h1>
        <button>Book Tickets</button>
        <div data-date="2026-12-08">Dec 08, 2026</div>
        <div class="theatre">Sathyam Cinemas</div>
        <div class="showtime-pill" data-showtime="10:30 AM">10:30 AM</div>
        <div class="showtime-pill" data-showtime="07:45 PM">07:45 PM</div>
      </main>
    </body></html>
    """
    result = detect_booking_status(html, status_code=200, theatre_filter="Sathyam Cinemas")
    assert result.status == STATUS_OPEN
    assert "2026-12-08" in result.detected_dates
    assert "10:30 AM" in result.detected_showtimes
    assert "07:45 PM" in result.detected_showtimes
    assert result.matched_theatre is True


def test_detect_no_shows_available():
    html = "<html><body><h1>Movie</h1><p>Currently no shows available in this city.</p></body></html>"
    result = detect_booking_status(html, status_code=200)
    assert result.status == STATUS_NO_SHOWS


def test_detect_access_blocked_never_assumes_open():
    html = "<html><title>Attention Required! | Cloudflare</title><body>Verify you are human</body></html>"
    res_403 = detect_booking_status(html, status_code=403)
    res_200_challenge = detect_booking_status(html, status_code=200)
    assert res_403.status == STATUS_ACCESS_BLOCKED
    assert res_200_challenge.status == STATUS_ACCESS_BLOCKED


def test_detect_unknown_when_no_indicators():
    html = "<html><body><h1>Movie Synopsis</h1><p>Directed by Someone.</p></body></html>"
    result = detect_booking_status(html, status_code=200)
    assert result.status == STATUS_UNKNOWN


def test_detect_bookmyshow_date_strip_ignores_disabled_dates():
    html = """
    <html><body>
      <div role="button" tabindex="0" aria-pressed="true">Mon 07 Dec</div>
      <div role="button" tabindex="0" aria-pressed="false">Tue 08 Dec</div>
      <div role="button" tabindex="0" aria-pressed="false">Wed 09 Dec</div>
      <div role="button" tabindex="-1" aria-disabled="true">Thu 10 Dec</div>
      <div role="button" tabindex="-1" aria-disabled="true">Fri 11 Dec</div>
      <div>10:10 PM</div>
    </body></html>
    """
    result = detect_booking_status(
        html,
        status_code=200,
        url="https://in.bookmyshow.com/cinemas/CHEN/rakki-cinemas-omr-kelambakkam/buytickets/RAKK/20261207",
    )
    assert result.status == STATUS_OPEN
    assert result.detected_dates == ["2026-12-07", "2026-12-08", "2026-12-09"]
    assert "2026-12-10" not in result.detected_dates
    assert "2026-12-11" not in result.detected_dates


def test_detect_district_next_data_dates_and_sessions():
    html = """
    <html><body>
      <p>No shows playing at the moment</p>
      <script id="__NEXT_DATA__" type="application/json">
      {
        "props": {
          "pageProps": {
            "data": {
              "serverState": {
                "4891": {
                  "meta": {"cinema": {"name": "Vettri Theatres RGB Laser, Chrompet, Chennai"}},
                  "data": {"sessionDates": ["2026-12-07", "2026-12-08", "2026-12-12"]},
                  "pageData": {
                    "sessions": [
                      {"showDate": "2026-12-07", "showTimeText": "10:30 PM"}
                    ]
                  }
                }
              }
            }
          }
        }
      }
      </script>
    </body></html>
    """
    result = detect_booking_status(
        html,
        status_code=200,
        url="https://www.district.in/movies/vettri-theatres-rgb-laser-chrompet-chennai-CD4891",
        theatre_filter="Vettri Theatres",
    )
    assert result.status == STATUS_OPEN
    assert result.detected_dates == ["2026-12-07", "2026-12-08", "2026-12-12"]
    assert result.detected_showtimes == ["10:30 PM"]
    assert result.matched_theatre is True
