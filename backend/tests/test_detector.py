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


def test_detect_bookmyshow_extracts_all_am_pm_shows_with_names():
    html = """
    <html><body>
      <div>SUBTITLES LANGUAGE</div>
      <div>Cancellation Available</div>
      <div>
        <div><span>Makkal Kaavalan (UA16+)</span><span>Tamil</span><span>, 2D</span></div>
        <div><span>09:50 AM</span><span>12:30 PM</span><span>07:25 PM</span><span>10:55 PM</span></div>
      </div>
      <div>
        <div><span>Hello Kadhal (UA16+)</span><span>Tamil</span><span>, 2D</span></div>
        <div><span>10:05 AM</span><span>ENG</span><span>04:00 PM</span><span>ENG</span></div>
      </div>
      <div><span>Home</span><span>Cinemas in Chennai</span></div>
    </body></html>
    """
    result = detect_booking_status(
        html,
        status_code=200,
        url="https://in.bookmyshow.com/cinemas/CHEN/pvr-palazzo/buytickets/PVPZ/20261210",
    )
    assert result.status == STATUS_OPEN
    assert result.detected_showtimes == [
        "Makkal Kaavalan (UA16+) (Tamil, 2D): 09:50 AM, 12:30 PM, 07:25 PM, 10:55 PM",
        "Hello Kadhal (UA16+) (Tamil, 2D): 10:05 AM, 04:00 PM",
    ]


def test_detect_district_arranged_sessions_groups_show_names_and_times():
    html = """
    <html><body>
      <script id="__NEXT_DATA__" type="application/json">
      {
        "props": {
          "pageProps": {
            "initialState": {
              "movies": {
                "cinemaSessions": {
                  "48912026-12-10": {
                    "meta": {"cinema": {"name": "Vettri Theatres"}},
                    "data": {"sessionDates": ["2026-12-09", "2026-12-10"]},
                    "arrangedSessions": [
                      {
                        "data": {"name": "Train", "censor": "UA16+", "lang": "Tamil", "scrnFmt": ["2D"]},
                        "sessions": [
                          {"showDate": "2026-12-10", "showTimeText": "10:30 AM"},
                          {"showDate": "2026-12-10", "showTimeText": "10:20 PM"}
                        ]
                      },
                      {
                        "data": {"name": "Makkal Kaavalan", "censor": "UA16+", "lang": "Tamil", "scrnFmt": ["2D"]},
                        "sessions": [
                          {"showDate": "2026-12-10", "showTimeText": "11:30 AM"},
                          {"showDate": "2026-12-10", "showTimeText": "07:00 PM"}
                        ]
                      }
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
    )
    assert result.status == STATUS_OPEN
    assert result.detected_dates == ["2026-12-09", "2026-12-10"]
    assert result.detected_showtimes == [
        "Train (UA16+) (Tamil, 2D): 10:30 AM, 10:20 PM",
        "Makkal Kaavalan (UA16+) (Tamil, 2D): 11:30 AM, 07:00 PM",
    ]


def test_enrich_full_day_showtimes_fetches_future_open_date_when_only_pm_left():
    from monitoring.adapter import AdapterResponse, BookingDataAdapter
    from monitoring.checker import DetectionResult, build_date_url, enrich_full_day_showtimes

    bms_url = "https://in.bookmyshow.com/cinemas/CHEN/pvr-palazzo/buytickets/PVPZ/20261207"
    future_url = build_date_url(bms_url, "2099-12-10")
    assert future_url == "https://in.bookmyshow.com/cinemas/CHEN/pvr-palazzo/buytickets/PVPZ/20991210"

    district_url = "https://www.district.in/movies/vettri-theatres-rgb-laser-chrompet-chennai-CD4891"
    assert build_date_url(district_url, "2099-12-10") == (
        "https://www.district.in/movies/vettri-theatres-rgb-laser-chrompet-chennai-CD4891?fromdate=2099-12-10"
    )

    class FutureStubAdapter(BookingDataAdapter):
        def fetch(self, url: str, timeout: int = 15) -> AdapterResponse:
            assert url == future_url
            html = """
            <html><body>
              <div>SUBTITLES LANGUAGE</div>
              <div><span>Makkal Kaavalan (UA16+)</span><span>Tamil</span><span>, 2D</span></div>
              <div><span>09:50 AM</span><span>10:55 PM</span></div>
              <div><span>Home</span><span>Cinemas in Chennai</span></div>
            </body></html>
            """
            return AdapterResponse(ok=True, status_code=200, html=html, source="test")

    initial = DetectionResult(
        status=STATUS_OPEN,
        detected_dates=["2026-12-09", "2099-12-10"],
        detected_showtimes=["Train (UA16+) (Tamil, 2D): 10:55 PM"],
    )
    enriched = enrich_full_day_showtimes(bms_url, initial, FutureStubAdapter())
    assert enriched.detected_showtimes == [
        "Makkal Kaavalan (UA16+) (Tamil, 2D): 09:50 AM, 10:55 PM"
    ]
