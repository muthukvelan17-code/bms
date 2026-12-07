"""
Data source adapters for retrieving permitted movie booking page content.

If BookMyShow restricts automated scraping, developers can implement a new
subclass of `BookingDataAdapter` (for example, calling an official partner
feed or RSS/webhook API) without modifying the monitoring or notification layers.
"""

from abc import ABC, abstractmethod
from dataclasses import dataclass
import logging
from urllib.parse import urlparse
import requests

logger = logging.getLogger(__name__)


@dataclass
class AdapterResponse:
    """Normalized fetch response passed to detect_booking_status()."""

    ok: bool
    status_code: int
    html: str = ""
    error_message: str | None = None
    source: str = "unknown"


class BookingDataAdapter(ABC):
    """Abstract adapter interface for fetching booking availability data."""

    @abstractmethod
    def fetch(self, url: str, timeout: int = 15) -> AdapterResponse:
        """Retrieve page content or API payload for the given URL."""


# Default HTML templates for mock:// URLs so users can test end-to-end safely
MOCK_HTML_SCENARIOS: dict[str, tuple[int, str]] = {
    "closed": (
        200,
        """
        <html>
          <head><title>Example Movie - BookMyShow Mock</title></head>
          <body>
            <main>
              <h1>Example Movie</h1>
              <p class="status">Bookings not yet open. Coming soon! Notify me when tickets go live.</p>
            </main>
          </body>
        </html>
        """,
    ),
    "open": (
        200,
        """
        <html>
          <head><title>Example Movie - BookMyShow Mock</title></head>
          <body>
            <main data-booking-open="true">
              <h1>Example Movie</h1>
              <button>Book Tickets</button>
              <div data-date="2026-12-08">Dec 08, 2026</div>
              <div class="theatre">PVR: VR Mall, Anna Nagar</div>
              <div class="showtime-pill" data-showtime="10:30 AM">10:30 AM</div>
              <div class="showtime-pill" data-showtime="02:15 PM">02:15 PM</div>
              <div class="showtime-pill" data-showtime="07:45 PM">07:45 PM</div>
            </main>
          </body>
        </html>
        """,
    ),
    "dec8-only": (
        200,
        """
        <html>
          <body>
            <main data-booking-open="true">
              <h1>Example Movie</h1>
              <button>Book Tickets</button>
              <div data-date="2026-12-08">2026-12-08</div>
              <div class="theatre">Sathyam Cinemas</div>
              <div class="showtime-pill" data-showtime="11:00 AM">11:00 AM</div>
            </main>
          </body>
        </html>
        """,
    ),
    "dec8-and-dec9": (
        200,
        """
        <html>
          <body>
            <main data-booking-open="true">
              <h1>Example Movie</h1>
              <button>Book Tickets</button>
              <div data-date="2026-12-08">2026-12-08</div>
              <div data-date="2026-12-09">2026-12-09</div>
              <div class="theatre">Sathyam Cinemas</div>
              <div class="showtime-pill" data-showtime="11:00 AM">11:00 AM</div>
              <div class="showtime-pill" data-showtime="04:00 PM">04:00 PM</div>
            </main>
          </body>
        </html>
        """,
    ),
    "no-shows": (
        200,
        """
        <html>
          <body>
            <main>
              <h1>Example Movie</h1>
              <p>Currently no shows available for your selected city.</p>
            </main>
          </body>
        </html>
        """,
    ),
    "blocked": (
        403,
        """
        <html>
          <head><title>Attention Required! | Cloudflare</title></head>
          <body><div class="cf-browser-verification">Verify you are human</div></body>
        </html>
        """,
    ),
    "unknown": (
        200,
        """
        <html>
          <body><main><h1>Example Movie</h1><p>Synopsis and cast info.</p></main></body>
        </html>
        """,
    ),
}

# Runtime mutable overrides for mock:// scenarios (useful for live interactive testing)
_MOCK_OVERRIDES: dict[str, tuple[int, str]] = {}


def set_mock_scenario(url: str, scenario: str) -> None:
    """Allow tests or local demo mode to switch a mock:// URL's returned fixture."""
    if scenario not in MOCK_HTML_SCENARIOS:
        raise ValueError(f"Unknown mock scenario: {scenario}")
    _MOCK_OVERRIDES[url] = MOCK_HTML_SCENARIOS[scenario]


def clear_mock_overrides() -> None:
    _MOCK_OVERRIDES.clear()


class MockFixtureAdapter(BookingDataAdapter):
    """Serves safe local HTML fixtures for mock:// URLs without hitting external sites."""

    def fetch(self, url: str, timeout: int = 15) -> AdapterResponse:
        if url in _MOCK_OVERRIDES:
            code, html = _MOCK_OVERRIDES[url]
            return AdapterResponse(ok=code < 400, status_code=code, html=html, source="mock")

        scenario = (urlparse(url).netloc or "unknown").lower()
        code, html = MOCK_HTML_SCENARIOS.get(scenario, MOCK_HTML_SCENARIOS["unknown"])
        return AdapterResponse(ok=code < 400, status_code=code, html=html, source="mock")


class BookMyShowHttpAdapter(BookingDataAdapter):
    """
    Polite HTTP adapter using requests.

    Does NOT bypass Cloudflare, CAPTCHAs, or rate limits. If the target website
    returns 403/429/503 or bot challenge markup, the detector reports ACCESS_BLOCKED.
    """

    def __init__(self) -> None:
        self._session = requests.Session()
        self._session.headers.update(
            {
                "User-Agent": (
                    "MovieBookingMonitor/1.0 (+responsible-personal-availability-checker)"
                ),
                "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                "Accept-Language": "en-US,en;q=0.9",
            }
        )

    def fetch(self, url: str, timeout: int = 15) -> AdapterResponse:
        try:
            response = self._session.get(url, timeout=timeout, allow_redirects=True)
            return AdapterResponse(
                ok=response.status_code < 400,
                status_code=response.status_code,
                html=response.text or "",
                source="http",
            )
        except requests.Timeout:
            return AdapterResponse(
                ok=False,
                status_code=0,
                error_message=f"Request timed out after {timeout}s.",
                source="http",
            )
        except requests.RequestException as exc:
            logger.warning("HTTP fetch error for %s: %s", url, exc)
            return AdapterResponse(
                ok=False,
                status_code=0,
                error_message=f"Network error while checking page: {exc}",
                source="http",
            )


class OptionalPlaywrightAdapter(BookingDataAdapter):
    """
    Optional read-only browser renderer for JS-rendered pages when USE_PLAYWRIGHT=true.
    Falls back cleanly if Playwright is unavailable and never solves/bypasses challenges.
    """

    def fetch(self, url: str, timeout: int = 15) -> AdapterResponse:
        try:
            from playwright.sync_api import sync_playwright  # type: ignore
        except ImportError:
            return AdapterResponse(
                ok=False,
                status_code=0,
                error_message="Playwright is not installed.",
                source="playwright",
            )

        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(headless=True)
                try:
                    page = browser.new_page()
                    resp = page.goto(url, wait_until="domcontentloaded", timeout=timeout * 1000)
                    status_code = resp.status if resp else 200
                    html = page.content()
                    return AdapterResponse(
                        ok=status_code < 400,
                        status_code=status_code,
                        html=html,
                        source="playwright",
                    )
                finally:
                    browser.close()
        except Exception as exc:
            logger.warning("Playwright fetch error for %s: %s", url, exc)
            return AdapterResponse(
                ok=False,
                status_code=0,
                error_message=f"Browser check failed: {exc}",
                source="playwright",
            )


def get_adapter_for_url(
    url: str,
    adapter_mode: str = "auto",
    use_playwright: bool = False,
) -> BookingDataAdapter:
    """Select the appropriate adapter for the target URL and configuration."""
    if url.startswith("mock://") or adapter_mode == "mock":
        return MockFixtureAdapter()
    if adapter_mode == "playwright" or (adapter_mode == "auto" and use_playwright):
        return OptionalPlaywrightAdapter()
    return BookMyShowHttpAdapter()
