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

_BMS_HEADER_END_TOKENS = {
    "subtitles language",
    "select show timings",
}
_BMS_FOOTER_START_TOKENS = {
    "home",
    "privacy policy",
    "terms & conditions",
    "movies now showing",
    "top cinemas in",
}
_FORMAT_TOKEN_RE = re.compile(
    r"^,\s*(?:2D|3D|4DX|IMAX|EPIQ|SCREENX|ICE|DOLBY|LASER|MX4D).*$",
    re.IGNORECASE,
)


def _normalize_show_time(raw_time: str) -> str:
    """Normalize showtime spacing/casing (e.g., '9:50 am' -> '09:50 AM')."""
    compact = re.sub(r"\s+", "", (raw_time or "").strip().upper())
    match = re.fullmatch(r"(0?[1-9]|1[0-2]):([0-5]\d)(AM|PM)", compact)
    if not match:
        return " ".join((raw_time or "").upper().split())
    return f"{int(match.group(1)):02d}:{match.group(2)} {match.group(3)}"


def _extract_bms_shows_with_names(soup: BeautifulSoup) -> list[str]:
    """
    Extract all BookMyShow movies/shows grouped with all AM & PM showtimes.

    Returns strings like:
      'Makkal Kaavalan (UA16+) (Tamil, 2D): 09:50 AM, 12:30 PM, 04:05 PM, 07:25 PM, 10:55 PM'
    """
    clean_soup = BeautifulSoup(str(soup), "html.parser")
    for tag in clean_soup(["script", "style", "noscript"]):
        tag.decompose()

    sep = "||BMS_TOK||"
    tokens = [
        " ".join(tok.split())
        for tok in clean_soup.get_text(sep, strip=True).split(sep)
        if tok.strip()
    ]
    if not tokens:
        return []

    start_idx = 0
    for idx, tok in enumerate(tokens):
        if tok.lower() in _BMS_HEADER_END_TOKENS:
            start_idx = idx + 1

    end_idx = len(tokens)
    for idx in range(start_idx, len(tokens)):
        lower_tok = tokens[idx].lower()
        if (
            lower_tok == "home"
            and idx + 1 < len(tokens)
            and "cinema" in tokens[idx + 1].lower()
        ):
            end_idx = idx
            break
        if any(
            lower_tok.startswith(prefix)
            for prefix in _BMS_FOOTER_START_TOKENS
            if prefix != "home"
        ):
            end_idx = idx
            break

    section = tokens[start_idx:end_idx]
    shows: list[tuple[str, list[str]]] = []
    label_index: dict[str, int] = {}
    current_idx: int | None = None

    for idx, tok in enumerate(section):
        if idx >= 2 and _FORMAT_TOKEN_RE.match(tok):
            movie_title = section[idx - 2].strip()
            language = section[idx - 1].strip()
            fmt = tok.lstrip(", ").strip()
            if (
                movie_title
                and language
                and fmt
                and not TIME_PATTERN.fullmatch(movie_title)
                and not TIME_PATTERN.fullmatch(language)
                and movie_title.lower()
                not in {
                    "available",
                    "fast filling",
                    "lan",
                    "subtitles language",
                    "cancellation available",
                }
            ):
                label = f"{movie_title} ({language}, {fmt})"
                if label in label_index:
                    current_idx = label_index[label]
                else:
                    current_idx = len(shows)
                    label_index[label] = current_idx
                    shows.append((label, []))
            continue

        if TIME_PATTERN.fullmatch(tok) and current_idx is not None:
            norm_time = _normalize_show_time(tok)
            if norm_time not in shows[current_idx][1]:
                shows[current_idx][1].append(norm_time)

    return [f"{label}: {', '.join(times)}" for label, times in shows if times]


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

    named_shows = _extract_bms_shows_with_names(soup)
    if named_shows:
        showtimes.extend(named_shows)
    else:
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

    if not named_shows:
        for match in TIME_PATTERN.findall(text):
            normalized = " ".join(match.upper().split())
            if normalized not in showtimes:
                showtimes.append(normalized)

    return dates[:15], showtimes


def _detect_district_next_data(
    soup: BeautifulSoup, url: str = "", theatre_filter: str | None = None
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
    fallback_times: list[str] = []
    arranged_groups: list[tuple[str, list[str]]] = []
    arranged_index: dict[str, int] = {}
    cinema_names: list[str] = []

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
                cinema_names.append(cinema_label.lower())

            for d in entry.get("data", {}).get("sessionDates") or []:
                d_str = str(d).strip()
                if d_str and d_str not in dates:
                    dates.append(d_str)

            for group in entry.get("arrangedSessions") or []:
                if not isinstance(group, dict):
                    continue
                g_data = group.get("data") or {}
                raw_name = str(g_data.get("name") or g_data.get("label") or "").strip()
                censor = str(g_data.get("censor") or "").strip()
                lang = str(g_data.get("lang") or "").strip()
                fmts = g_data.get("scrnFmt") or []
                fmt_str = (
                    ", ".join(str(f).strip() for f in fmts if str(f).strip())
                    if isinstance(fmts, list)
                    else str(fmts).strip()
                )
                title_part = f"{raw_name} ({censor})" if raw_name and censor else raw_name
                meta_parts = [p for p in (lang, fmt_str) if p]
                label = (
                    f"{title_part} ({', '.join(meta_parts)})"
                    if title_part and meta_parts
                    else title_part
                )

                group_times: list[str] = []
                for sess in group.get("sessions") or []:
                    if not isinstance(sess, dict):
                        continue
                    s_date = str(sess.get("showDate") or "").strip()
                    if s_date and s_date not in dates:
                        dates.append(s_date)
                    s_time_raw = str(sess.get("showTimeText") or "").strip()
                    if s_time_raw:
                        s_time = _normalize_show_time(s_time_raw)
                        if s_time not in group_times:
                            group_times.append(s_time)

                if label and group_times:
                    if label in arranged_index:
                        existing_times = arranged_groups[arranged_index[label]][1]
                        for t in group_times:
                            if t not in existing_times:
                                existing_times.append(t)
                    else:
                        arranged_index[label] = len(arranged_groups)
                        arranged_groups.append((label, group_times))

            for sess in entry.get("pageData", {}).get("sessions") or []:
                if not isinstance(sess, dict):
                    continue
                s_date = str(sess.get("showDate") or "").strip()
                if s_date and s_date not in dates:
                    dates.append(s_date)
                s_time = str(sess.get("showTimeText") or "").strip().upper()
                if s_time and s_time not in fallback_times:
                    fallback_times.append(s_time)

    dates = sorted(dates)[:15]
    showtimes = (
        [f"{label}: {', '.join(times)}" for label, times in arranged_groups]
        if arranged_groups
        else fallback_times
    )

    matched_theatre: bool | None = None
    if theatre_filter and theatre_filter.strip():
        needle = theatre_filter.strip().lower()
        matched_theatre = any(needle in name for name in cinema_names)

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
        soup, url=url, theatre_filter=theatre_filter
    )
    if district_result is not None:
        return district_result

    # Remove script/style noise from visible text inspection (keep ld+json handled separately)
    visible_soup = BeautifulSoup(html_content, "html.parser")
    for tag in visible_soup(["script", "style", "noscript"]):
        tag.decompose()
    visible_text = " ".join(visible_soup.get_text(" ", strip=True).split())
    lower_text = visible_text.lower()

    dates, showtimes = _extract_dates_and_times(soup, visible_text, url=url)

    # Optional preferred theatre check
    matched_theatre: bool | None = None
    if theatre_filter and theatre_filter.strip():
        matched_theatre = theatre_filter.strip().lower() in lower_text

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
        # If user specified a preferred theatre and showtimes exist ONLY for other theatres,
        # we still record detected dates/times and note theatre match status.
        if theatre_filter and theatre_filter.strip() and matched_theatre is False:
            return DetectionResult(
                status=STATUS_OPEN,
                detected_dates=dates,
                detected_showtimes=showtimes,
                matched_theatre=False,
                reason=(
                    f"Bookings are open, though preferred theatre '{theatre_filter.strip()}' "
                    "was not matched in the parsed listing."
                ),
            )
        return DetectionResult(
            status=STATUS_OPEN,
            detected_dates=dates,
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
