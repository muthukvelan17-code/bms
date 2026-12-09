"""
Automatic metadata & booking preview extraction for BookMyShow and District.in URLs.

Extracts movie/cinema name, city, preferred theatre, and live availability
details from any supported URL without requiring manual backend changes.
"""

from dataclasses import dataclass, field
import json
import re
from urllib.parse import urlparse
from bs4 import BeautifulSoup
from flask import current_app
from monitoring.adapter import get_adapter_for_url
from monitoring.detector import STATUS_OPEN, STATUS_UNKNOWN, detect_booking_status
from .url_validator import validate_booking_url

BMS_CITY_CODE_MAP = {
    "CHEN": "Chennai",
    "BANG": "Bengaluru",
    "BENG": "Bengaluru",
    "HYD": "Hyderabad",
    "MUMB": "Mumbai",
    "NCR": "Delhi-NCR",
    "DELH": "Delhi",
    "PUNE": "Pune",
    "KOLK": "Kolkata",
    "AHMD": "Ahmedabad",
    "COCH": "Kochi",
    "KOCH": "Kochi",
    "COIM": "Coimbatore",
    "MADU": "Madurai",
    "TRIC": "Trichy",
    "JAIP": "Jaipur",
    "CHAN": "Chandigarh",
    "LUCK": "Lucknow",
    "SURT": "Surat",
    "VIZG": "Visakhapatnam",
    "VIJW": "Vijayawada",
    "TRIV": "Thiruvananthapuram",
}


@dataclass
class ExtractedUrlInfo:
    """Auto-populated details extracted from a booking URL and its live page."""

    booking_url: str
    platform: str
    movie_name: str
    city: str
    theatre: str = ""
    current_status: str = STATUS_UNKNOWN
    detected_dates: list[str] = field(default_factory=list)
    detected_showtimes: list[str] = field(default_factory=list)
    suggested_watch_after_date: str = ""
    error_message: str | None = None

    def to_dict(self) -> dict:
        return {
            "booking_url": self.booking_url,
            "platform": self.platform,
            "movie_name": self.movie_name,
            "city": self.city,
            "theatre": self.theatre,
            "current_status": self.current_status,
            "detected_dates": self.detected_dates,
            "detected_showtimes": self.detected_showtimes,
            "suggested_watch_after_date": self.suggested_watch_after_date,
            "error_message": self.error_message,
        }


def _slug_to_title(slug: str) -> str:
    cleaned = re.sub(r"[-_]+", " ", (slug or "").strip())
    return " ".join(word.capitalize() for word in cleaned.split())


def _parse_url_fallback(url: str) -> tuple[str, str, str, str]:
    """
    Derive (platform, movie_name, city, theatre) purely from the URL structure
    so metadata still populates cleanly even if live fetch times out or blocks.
    """
    parsed = urlparse(url)
    host = (parsed.hostname or "").lower()
    parts = [p for p in parsed.path.split("/") if p]

    if parsed.scheme == "mock":
        scenario = (parsed.netloc or "demo").lower()
        return "Mock", f"Demo Movie ({scenario})", "Chennai", ""

    if "district.in" in host:
        platform = "District"
        city = "Chennai"
        name = "District Movie / Cinema"
        theatre = ""
        if len(parts) >= 2 and parts[0].lower() == "movies":
            slug = parts[1]
            # Cinema page: <cinema-slug>-<city>-CD<id>
            cd_match = re.match(r"^(.*?)-([a-zA-Z]+)-CD\d+$", slug, re.IGNORECASE)
            # Movie page: <movie-slug>-movie-tickets-in-<city>-MV<id>
            mv_match = re.match(
                r"^(.*?)-movie-tickets-in-([a-zA-Z-]+)-MV\d+$", slug, re.IGNORECASE
            )
            if cd_match:
                name = _slug_to_title(cd_match.group(1))
                city = _slug_to_title(cd_match.group(2))
                theatre = f"{name}, {city}"
            elif mv_match:
                name = _slug_to_title(mv_match.group(1))
                city = _slug_to_title(mv_match.group(2))
            else:
                stripped = re.sub(r"-(?:CD|MV)\d+$", "", slug, flags=re.IGNORECASE)
                name = _slug_to_title(stripped)
        return platform, name, city, theatre

    # BookMyShow URL patterns
    platform = "BookMyShow"
    city = "Chennai"
    name = "BookMyShow Listing"
    theatre = ""

    if len(parts) >= 4 and parts[0].lower() == "cinemas":
        city_code = parts[1].upper()
        city = BMS_CITY_CODE_MAP.get(city_code, _slug_to_title(parts[1]))
        cinema_name = _slug_to_title(parts[2])
        name = cinema_name
        theatre = cinema_name
    elif len(parts) >= 3 and parts[0].lower() == "movies":
        city = _slug_to_title(parts[1])
        name = _slug_to_title(parts[2])
    elif len(parts) >= 2 and parts[0].lower() == "buytickets":
        slug = parts[1]
        if "-" in slug:
            maybe_movie, maybe_city = slug.rsplit("-", 1)
            name = _slug_to_title(maybe_movie)
            city = _slug_to_title(maybe_city)
        else:
            name = _slug_to_title(slug)

    return platform, name, city, theatre


def _enrich_from_html(
    html: str,
    platform: str,
    fallback_name: str,
    fallback_city: str,
    fallback_theatre: str,
) -> tuple[str, str, str]:
    """Refine (movie_name, city, theatre) from fetched HTML / __NEXT_DATA__."""
    if not html or not html.strip():
        return fallback_name, fallback_city, fallback_theatre

    soup = BeautifulSoup(html, "html.parser")
    name = fallback_name
    city = fallback_city
    theatre = fallback_theatre

    if platform == "District":
        next_script = soup.find("script", id="__NEXT_DATA__")
        if next_script and next_script.string:
            try:
                nd = json.loads(next_script.string)
                pp = nd.get("props", {}).get("pageProps", {})
                data_obj = pp.get("data", {}) if isinstance(pp, dict) else {}
                city_label = (data_obj.get("cityLabel") or data_obj.get("cityName") or "").strip()
                if city_label:
                    city = city_label.title() if city_label.islower() else city_label

                server_state = data_obj.get("serverState")
                if isinstance(server_state, dict) and server_state:
                    first_entry = next(iter(server_state.values()))
                    if isinstance(first_entry, dict):
                        cinema_meta = first_entry.get("meta", {}).get("cinema", {})
                        cinema_name = (
                            cinema_meta.get("name") or cinema_meta.get("label") or ""
                        ).strip()
                        if cinema_name:
                            name = cinema_name
                            theatre = cinema_name

                movie_title = (
                    data_obj.get("movieName")
                    or data_obj.get("title")
                    or data_obj.get("cinemaName")
                    or ""
                ).strip()
                if movie_title and name == fallback_name:
                    name = movie_title
            except (TypeError, json.JSONDecodeError):
                pass
        return name, city, theatre

    # BookMyShow HTML title / heading extraction
    if soup.title and soup.title.string:
        raw_title = " ".join(soup.title.string.split())
        # Example: "Rakki Cinemas: OMR, Kelambakkam | Movie Showtimes & Ticket Booking Near You in Chennai - BookMyShow"
        head_part = raw_title.split("|")[0].split(" - BookMyShow")[0].strip()
        if head_part and "attention required" not in head_part.lower():
            # Strip common BMS movie-page suffixes
            cleaned = re.sub(
                r"\s*(?:Movie Tickets|Tickets|Showtimes|Online Booking).*$",
                "",
                head_part,
                flags=re.IGNORECASE,
            ).strip(" -|:")
            if cleaned:
                name = cleaned
                if "/cinemas/" in (soup.find("link", rel="canonical") or {}).get("href", "") or fallback_theatre:
                    theatre = cleaned

    return name, city, theatre


def extract_url_metadata(raw_url: str, fetch_live: bool = True) -> ExtractedUrlInfo:
    """
    Validate a BookMyShow or District.in URL, derive metadata from URL & live page,
    and run availability detection for instant dashboard preview.
    """
    allow_mock = bool(current_app.config.get("ALLOW_MOCK_URLS", True))
    url = validate_booking_url(raw_url, allow_mock=allow_mock)
    platform, name, city, theatre = _parse_url_fallback(url)

    if not fetch_live:
        return ExtractedUrlInfo(
            booking_url=url,
            platform=platform,
            movie_name=name,
            city=city,
            theatre=theatre,
        )

    timeout = int(current_app.config.get("REQUEST_TIMEOUT_SECONDS", 15))
    adapter_mode = current_app.config.get("MONITORING_ADAPTER", "auto")
    use_playwright = bool(current_app.config.get("USE_PLAYWRIGHT", False))
    adapter = get_adapter_for_url(
        url, adapter_mode=adapter_mode, use_playwright=use_playwright
    )
    fetch_res = adapter.fetch(url, timeout=timeout)

    if not fetch_res.ok and not fetch_res.html:
        return ExtractedUrlInfo(
            booking_url=url,
            platform=platform,
            movie_name=name,
            city=city,
            theatre=theatre,
            current_status=STATUS_UNKNOWN,
            error_message=fetch_res.error_message,
        )

    detection = detect_booking_status(
        html_content=fetch_res.html,
        status_code=fetch_res.status_code,
        url=url,
        theatre_filter=theatre or None,
    )
    from monitoring.checker import enrich_full_day_showtimes

    detection = enrich_full_day_showtimes(
        url=url,
        detection=detection,
        adapter=adapter,
        timeout=timeout,
        theatre_filter=theatre or None,
    )

    if detection.status != "ACCESS_BLOCKED" and fetch_res.status_code < 400:
        name, city, theatre = _enrich_from_html(
            fetch_res.html, platform, name, city, theatre
        )

    suggested_watch_after = ""
    if detection.status == STATUS_OPEN and detection.detected_dates:
        iso_dates = [d for d in detection.detected_dates if re.match(r"^20\d{2}-\d{2}-\d{2}$", d)]
        if iso_dates:
            suggested_watch_after = max(iso_dates)

    return ExtractedUrlInfo(
        booking_url=url,
        platform=platform,
        movie_name=name,
        city=city,
        theatre=theatre,
        current_status=detection.status,
        detected_dates=detection.detected_dates,
        detected_showtimes=detection.detected_showtimes,
        suggested_watch_after_date=suggested_watch_after,
        error_message=detection.error_message,
    )
