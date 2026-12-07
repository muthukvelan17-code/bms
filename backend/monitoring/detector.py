"""
Booking availability detection layer.

Website-specific HTML/JSON parsing is isolated in this module so that if
BookMyShow updates its markup or an authorized API payload is introduced,
detection rules can be updated independently of scheduling and notifications.
"""

from dataclasses import dataclass, field
from datetime import datetime
import json
import re
from bs4 import BeautifulSoup

# Canonical booking availability statuses
STATUS_OPEN = "BOOKING_OPEN"
STATUS_CLOSED = "BOOKING_CLOSED"
STATUS_NO_SHOWS = "NO_SHOWS_AVAILABLE"
STATUS_UNKNOWN = "UNKNOWN"
STATUS_ACCESS_BLOCKED = "ACCESS_BLOCKED"

VALID_STATUSES = {
    STATUS_OPEN,
    STATUS_CLOSED,
    STATUS_NO_SHOWS,
    STATUS_UNKNOWN,
    STATUS_ACCESS_BLOCKED,
}

# Indicators of automated access blocks / bot challenges (never bypass these)
ACCESS_BLOCKED_MARKERS = (
    "cf-browser-verification",
    "cf-challenge",
    "attention required! | cloudflare",
    "just a moment...",
    "verify you are human",
    "g-recaptcha",
    "hcaptcha",
    "captcha",
    "access denied",
    "bot protection",
    "unusual traffic",
    "request blocked",
)

# Explicit indicators that ticket booking is NOT open yet
CLOSED_MARKERS = (
    "bookings not open",
    "booking not yet open",
    "bookings opening soon",
    "tickets not available yet",
    "coming soon",
    "releasing on",
    "notify me when tickets",
    "interested",
    "stay tuned for bookings",
)

# Indicators that no shows are scheduled for the selected city/date
NO_SHOWS_MARKERS = (
    "no shows available",
    "currently no shows",
    "no shows found",
    "0 cinemas available",
    "sorry, no shows",
    "no theatres available",
)

# Positive booking-open markers (must be paired with absence of closed/blocked markers
# or concrete showtimes/booking CTA)
OPEN_CTA_MARKERS = (
    "book tickets",
    "select seats",
    "buy tickets",
    "available shows",
)

# Regex patterns for extracting showtimes and dates from permitted page text
TIME_PATTERN = re.compile(r"\b(?:0?[1-9]|1[0-2]):[0-5]\d\s?(?:AM|PM)\b", re.IGNORECASE)
ISO_DATE_PATTERN = re.compile(r"\b20\d{2}-\d{2}-\d{2}\b")
TEXT_DATE_PATTERN = re.compile(
    r"\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2}(?:,\s*20\d{2})?\b"
    r"|\b\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\b",
    re.IGNORECASE,
)
BMS_STRIP_DATE_PATTERN = re.compile(
    r"(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)?\s*(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b",
    re.IGNORECASE,
)
MONTH_MAP = {
    "jan": 1,
    "feb": 2,
    "mar": 3,
    "apr": 4,
    "may": 5,
    "jun": 6,
    "jul": 7,
    "aug": 8,
    "sep": 9,
    "oct": 10,
    "nov": 11,
    "dec": 12,
}


@dataclass
class DetectionResult:
    """Structured output returned by detect_booking_status()."""

    status: str
    detected_dates: list[str] = field(default_factory=list)
    detected_showtimes: list[str] = field(default_factory=list)
    matched_theatre: bool | None = None
    reason: str = ""
    error_message: str | None = None


def _infer_reference_year(url: str) -> int:
    match = re.search(r"/(20\d{2})\d{4}(?:[/?#]|$)", url or "")
    if match:
        return int(match.group(1))
    return datetime.now().year


def _normalize_bms_strip_date(day_str: str, month_str: str, ref_year: int) -> str:
    month_num = MONTH_MAP[month_str.lower()[:3]]
    day_num = int(day_str)
    # Handle December -> January year rollover cleanly
    now_month = datetime.now().month
    year = ref_year + 1 if (now_month == 12 and month_num == 1) else ref_year
    return f"{year:04d}-{month_num:02d}-{day_num:02d}"


def _normalize_phrase(text: str) -> str:
    """Normalize punctuation and whitespace for reliable movie/theatre matching."""
    return " ".join(re.sub(r"[^a-z0-9]+", " ", (text or "").lower()).split())


def _theatre_matches(theatre_filter: str | None, active_text: str) -> bool | None:
    if not theatre_filter or not theatre_filter.strip():
        return None
    norm_haystack = _normalize_phrase(active_text)
    norm_needle = _normalize_phrase(theatre_filter)
    if not norm_needle:
        return None
    if norm_needle in norm_haystack:
        return True
    # Also support "PVR Cinemas, Chennai" matching "PVR Cinemas" when city is appended
    if "," in theatre_filter:
        primary_part = _normalize_phrase(theatre_filter.split(",", 1)[0])
        if primary_part and primary_part in norm_haystack:
            return True
    return False


def _movie_matches(target_movie: str | None, active_text: str) -> bool | None:
    if not target_movie or not target_movie.strip():
        return None
    norm_haystack = _normalize_phrase(active_text)
    norm_needle = _normalize_phrase(target_movie)
    if not norm_needle:
        return None
    return norm_needle in norm_haystack


def _extract_active_listing_text(visible_text: str) -> str:
    """
    Strip global site footer sections (e.g. 'Movies Now Showing', 'Top Cinemas in')
    so footer links never cause false movie or theatre matches.
    """
    cut_markers = (
        "Home Cinemas in ",
        "Top Cinemas in ",
        "Movies Now Showing",
        "Upcoming Movies in ",
        "Frequently Asked Questions",
    )
    end_idx = len(visible_text)
    lower_text = visible_text.lower()
    for marker in cut_markers:
        idx = lower_text.find(marker.lower())
        if idx != -1 and idx < end_idx:
            end_idx = idx
    return visible_text[:end_idx]


def _extract_bms_pressed_date(soup: BeautifulSoup, ref_year: int) -> str | None:
    for btn in soup.select('[role="button"][aria-pressed="true"]'):
        btn_text = " ".join(btn.get_text(" ", strip=True).split())
        match = BMS_STRIP_DATE_PATTERN.search(btn_text)
        if match:
            return _normalize_bms_strip_date(match.group(1), match.group(2), ref_year)
    return None


def _extract_dates_and_times(
    soup: BeautifulSoup, text: str, url: str = ""
) -> tuple[list[str], list[str]]:
    """Extract candidate show dates and showtimes from structured attributes and text."""
    dates: list[str] = []
    showtimes: list[str] = []
    ref_year = _infer_reference_year(url)

    # 0. BookMyShow date-strip buttons: enabled dates have role="button" without aria-disabled="true"
    bms_date_buttons = []
    for btn in soup.select('[role="button"]'):
        btn_text = " ".join(btn.get_text(" ", strip=True).split())
        match = BMS_STRIP_DATE_PATTERN.search(btn_text)
        if match:
            bms_date_buttons.append((btn, match))

    if bms_date_buttons:
        for btn, match in bms_date_buttons:
            is_disabled = (
                str(btn.get("aria-disabled", "")).lower() == "true"
                or btn.has_attr("disabled")
                or str(btn.get("tabindex", "")).strip() == "-1"
            )
            if is_disabled:
                continue
            iso_date = _normalize_bms_strip_date(match.group(1), match.group(2), ref_year)
            if iso_date not in dates:
                dates.append(iso_date)

    # 1. Check structured data attributes if present (e.g. data-date, data-showtime)
    for el in soup.select("[data-date], [data-show-date]"):
        val = (el.get("data-date") or el.get("data-show-date") or "").strip()
        if val and val not in dates:
            dates.append(val)

    for el in soup.select("[data-showtime], .showtime-pill, .showtime"):
        val = (el.get("data-showtime") or el.get_text(" ", strip=True) or "").strip()
        for match in TIME_PATTERN.findall(val):
            normalized = match.upper()
            if normalized not in showtimes:
                showtimes.append(normalized)

    # 2. Check JSON-LD Event / ScreeningEvent schemas if present
    for script in soup.find_all("script", type="application/ld+json"):
        try:
            payload = json.loads(script.string or "")
        except (TypeError, json.JSONDecodeError):
            continue
        items = payload if isinstance(payload, list) else [payload]
        for item in items:
            if not isinstance(item, dict):
                continue
            start_date = str(item.get("startDate") or "").strip()
            if start_date:
                date_part = start_date[:10]
                if date_part not in dates:
                    dates.append(date_part)

    # 3. Fallback regex extraction on visible text ONLY when BookMyShow date buttons weren't found
    if not bms_date_buttons:
        for match in ISO_DATE_PATTERN.findall(text):
            if match not in dates:
                dates.append(match)
        for match in TEXT_DATE_PATTERN.findall(text):
            normalized = " ".join(match.split())
            if normalized not in dates:
                dates.append(normalized)

    for match in TIME_PATTERN.findall(text):
        normalized = " ".join(match.upper().split())
        if normalized not in showtimes:
            showtimes.append(normalized)

    return dates[:15], showtimes[:25]


def _detect_district_next_data(
    soup: BeautifulSoup,
    url: str = "",
    theatre_filter: str | None = None,
    target_movie: str | None = None,
    target_date: str | None = None,
) -> DetectionResult | None:
    """
    Parse District.in Next.js __NEXT_DATA__ JSON payload when present.
    Returns None if the page is not a District.in Next.js listing.
    """
    next_script = soup.find("script", id="__NEXT_DATA__")
    if not next_script or not next_script.string:
        return None
    if url and "district.in" not in url.lower():
        return None

    try:
        payload = json.loads(next_script.string)
    except (TypeError, json.JSONDecodeError):
        return None

    page_props = payload.get("props", {}).get("pageProps", {})
    if not isinstance(page_props, dict):
        return None

    server_state = page_props.get("data", {}).get("serverState")
    movies_state = page_props.get("initialState", {}).get("movies", {})
    candidate_maps = []
    for source in (
        server_state,
        movies_state.get("cinemaSessions") if isinstance(movies_state, dict) else None,
        movies_state.get("movieSessions") if isinstance(movies_state, dict) else None,
    ):
        if isinstance(source, dict) and source:
            candidate_maps.append(source)

    if not candidate_maps:
        return None

    dates: list[str] = []
    showtimes: list[str] = []
    cinema_names: list[str] = []
    arranged_items: list[dict] = []

    for state_map in candidate_maps:
        for entry in state_map.values():
            if not isinstance(entry, dict):
                continue

            cinema_label = (
                entry.get("meta", {}).get("cinema", {}).get("name")
                or entry.get("meta", {}).get("cinema", {}).get("label")
                or ""
            )
            if cinema_label:
                cinema_names.append(cinema_label)

            for d in entry.get("data", {}).get("sessionDates") or []:
                d_str = str(d).strip()
                if d_str and d_str not in dates:
                    dates.append(d_str)

            for item in entry.get("arrangedSessions") or []:
                if isinstance(item, dict):
                    arranged_items.append(item)

            for sess in entry.get("pageData", {}).get("sessions") or []:
                if not isinstance(sess, dict):
                    continue
                s_date = str(sess.get("showDate") or "").strip()
                if s_date and s_date not in dates:
                    dates.append(s_date)
                s_time = str(sess.get("showTimeText") or "").strip().upper()
                if s_time and s_time not in showtimes:
                    showtimes.append(s_time)

    dates = sorted(dates)[:15]
    showtimes = showtimes[:25]

    matched_theatre = _theatre_matches(theatre_filter, " ".join(cinema_names))
    clean_date = (target_date or "").strip()
    clean_movie = (target_movie or "").strip()

    if (clean_movie or clean_date) and theatre_filter and theatre_filter.strip() and matched_theatre is False:
        return DetectionResult(
            status=STATUS_CLOSED,
            detected_dates=[],
            detected_showtimes=[],
            matched_theatre=False,
            reason=f"Preferred theatre '{theatre_filter.strip()}' did not match this District listing.",
        )

    if clean_date and clean_date not in dates:
        return DetectionResult(
            status=STATUS_CLOSED,
            detected_dates=dates,
            detected_showtimes=[],
            matched_theatre=matched_theatre,
            reason=f"Bookings are not open yet for selected date {clean_date}.",
        )

    if clean_movie:
        matched_times: list[str] = []
        movie_found_on_page = False
        movie_found_for_date = False

        for item in arranged_items:
            m_data = item.get("data", {})
            m_name = m_data.get("name") or m_data.get("label") or ""
            if not _movie_matches(clean_movie, m_name):
                continue
            movie_found_on_page = True
            for sess in item.get("sessions") or []:
                s_date = str(sess.get("showDate") or "").strip()
                s_time = str(sess.get("showTimeText") or "").strip().upper()
                if not clean_date or s_date == clean_date:
                    movie_found_for_date = True
                    if s_time and s_time not in matched_times:
                        matched_times.append(s_time)

        if clean_date and not movie_found_for_date:
            return DetectionResult(
                status=STATUS_CLOSED,
                detected_dates=dates,
                detected_showtimes=[],
                matched_theatre=matched_theatre,
                reason=f"Movie '{clean_movie}' does not have open sessions for {clean_date} yet.",
            )
        if not clean_date and not movie_found_on_page:
            return DetectionResult(
                status=STATUS_CLOSED,
                detected_dates=dates,
                detected_showtimes=[],
                matched_theatre=matched_theatre,
                reason=f"Movie '{clean_movie}' is not currently open at this theatre.",
            )

        return DetectionResult(
            status=STATUS_OPEN,
            detected_dates=[clean_date] if clean_date else dates,
            detected_showtimes=matched_times or showtimes,
            matched_theatre=matched_theatre,
            reason=f"Bookings open for '{clean_movie}'" + (f" on {clean_date}." if clean_date else "."),
        )

    if clean_date:
        date_times = []
        for item in arranged_items:
            for sess in item.get("sessions") or []:
                if str(sess.get("showDate") or "").strip() == clean_date:
                    s_time = str(sess.get("showTimeText") or "").strip().upper()
                    if s_time and s_time not in date_times:
                        date_times.append(s_time)
        return DetectionResult(
            status=STATUS_OPEN,
            detected_dates=[clean_date],
            detected_showtimes=date_times or showtimes,
            matched_theatre=matched_theatre,
            reason=f"Bookings open on District.in for {clean_date}.",
        )

    if dates or showtimes:
        return DetectionResult(
            status=STATUS_OPEN,
            detected_dates=dates,
            detected_showtimes=showtimes,
            matched_theatre=matched_theatre,
            reason="Active District.in session dates/showtimes detected.",
        )

    return DetectionResult(
        status=STATUS_NO_SHOWS,
        detected_dates=[],
        detected_showtimes=[],
        matched_theatre=matched_theatre,
        reason="District.in reports no active show sessions.",
    )


def detect_booking_status(
    html_content: str,
    status_code: int = 200,
    url: str = "",
    theatre_filter: str | None = None,
    target_movie: str | None = None,
    target_date: str | None = None,
) -> DetectionResult:
    """
    Analyze permitted HTML/page content to determine movie ticket booking availability.

    Important: Never assumes HTTP 200 means booking is open. Explicitly inspects
    bot-block markers, closed/coming-soon markers, no-show indicators, and concrete
    showtime/booking triggers.
    """
    if status_code in (403, 429, 503):
        return DetectionResult(
            status=STATUS_ACCESS_BLOCKED,
            reason=f"Target site returned HTTP {status_code} (rate limited or access restricted).",
            error_message=(
                f"Automated access restricted (HTTP {status_code}). "
                "Use an authorized API adapter or mock fixture for testing."
            ),
        )

    if status_code >= 400:
        return DetectionResult(
            status=STATUS_UNKNOWN,
            reason=f"Unexpected HTTP status {status_code}.",
            error_message=f"Target page returned HTTP {status_code}.",
        )

    if not html_content or not html_content.strip():
        return DetectionResult(
            status=STATUS_UNKNOWN,
            reason="Empty response body received.",
            error_message="Empty HTML response received from target page.",
        )

    lower_html = html_content.lower()

    # Check access-block / anti-bot markers first; never attempt to bypass
    for marker in ACCESS_BLOCKED_MARKERS:
        if marker in lower_html:
            return DetectionResult(
                status=STATUS_ACCESS_BLOCKED,
                reason=f"Detected access restriction marker: '{marker}'.",
                error_message=(
                    "Automated access is blocked by anti-bot or CAPTCHA protection. "
                    "Monitoring paused for bypass safety; connect an authorized data source."
                ),
            )

    soup = BeautifulSoup(html_content, "html.parser")

    # District.in structured Next.js payload check
    district_result = _detect_district_next_data(
        soup,
        url=url,
        theatre_filter=theatre_filter,
        target_movie=target_movie,
        target_date=target_date,
    )
    if district_result is not None:
        return district_result

    # Remove script/style noise from visible text inspection (keep ld+json handled separately)
    visible_soup = BeautifulSoup(html_content, "html.parser")
    for tag in visible_soup(["script", "style", "noscript"]):
        tag.decompose()
    visible_text = " ".join(visible_soup.get_text(" ", strip=True).split())
    active_text = _extract_active_listing_text(visible_text)
    lower_text = active_text.lower()

    dates, showtimes = _extract_dates_and_times(soup, active_text, url=url)
    pressed_date = _extract_bms_pressed_date(soup, _infer_reference_year(url))

    # Preferred theatre check against active listing (excluding footer links)
    matched_theatre = _theatre_matches(theatre_filter, active_text)

    # Check explicit no-shows indicators
    if any(marker in lower_text for marker in NO_SHOWS_MARKERS) and not showtimes:
        return DetectionResult(
            status=STATUS_NO_SHOWS,
            detected_dates=dates,
            detected_showtimes=[],
            matched_theatre=matched_theatre,
            reason="Page indicates no shows are currently available.",
        )

    # Check explicit closed / coming-soon indicators when no active showtimes exist
    has_closed_marker = any(marker in lower_text for marker in CLOSED_MARKERS)
    has_open_cta = any(marker in lower_text for marker in OPEN_CTA_MARKERS)
    has_showtime_elements = bool(
        soup.select("[data-showtime], .showtime-pill, .showtime, [data-booking-open='true']")
    )

    if has_closed_marker and not showtimes and not has_showtime_elements:
        return DetectionResult(
            status=STATUS_CLOSED,
            detected_dates=dates,
            detected_showtimes=[],
            matched_theatre=matched_theatre,
            reason="Page indicates ticket bookings have not opened yet.",
        )

    # Booking is considered OPEN only when concrete showtimes/showtime elements exist,
    # OR an active booking CTA is present without closed/coming-soon markers.
    if showtimes or has_showtime_elements or (has_open_cta and not has_closed_marker):
        clean_date = (target_date or "").strip()
        clean_movie = (target_movie or "").strip()

        # 1. Strict theatre requirement when specific movie or date monitoring is active
        if (clean_movie or clean_date) and theatre_filter and theatre_filter.strip() and matched_theatre is False:
            return DetectionResult(
                status=STATUS_CLOSED,
                detected_dates=dates,
                detected_showtimes=[],
                matched_theatre=False,
                reason=(
                    f"Bookings are not open for selected theatre '{theatre_filter.strip()}'."
                ),
            )

        # 2. Strict date requirement when target_date is configured
        if clean_date:
            if clean_date not in dates:
                return DetectionResult(
                    status=STATUS_CLOSED,
                    detected_dates=dates,
                    detected_showtimes=[],
                    matched_theatre=matched_theatre,
                    reason=f"Bookings are not open yet for selected date {clean_date}.",
                )
            if pressed_date and pressed_date != clean_date:
                return DetectionResult(
                    status=STATUS_CLOSED,
                    detected_dates=dates,
                    detected_showtimes=[],
                    matched_theatre=matched_theatre,
                    reason=(
                        f"Selected date {clean_date} is not the active show date returned ({pressed_date})."
                    ),
                )

        # 3. Strict movie requirement when target_movie is configured
        if clean_movie:
            if not _movie_matches(clean_movie, active_text):
                return DetectionResult(
                    status=STATUS_CLOSED,
                    detected_dates=dates,
                    detected_showtimes=[],
                    matched_theatre=matched_theatre,
                    reason=(
                        f"Movie '{clean_movie}' is not open for booking at this theatre/date yet."
                    ),
                )

        return DetectionResult(
            status=STATUS_OPEN,
            detected_dates=[clean_date] if clean_date else dates,
            detected_showtimes=showtimes,
            matched_theatre=matched_theatre,
            reason="Active showtimes or booking CTA detected.",
        )

    if has_closed_marker:
        return DetectionResult(
            status=STATUS_CLOSED,
            detected_dates=dates,
            detected_showtimes=[],
            matched_theatre=matched_theatre,
            reason="Booking closed indicator detected.",
        )

    return DetectionResult(
        status=STATUS_UNKNOWN,
        detected_dates=dates,
        detected_showtimes=showtimes,
        matched_theatre=matched_theatre,
        reason="Page loaded, but no definitive booking open/closed indicators were found.",
    )
