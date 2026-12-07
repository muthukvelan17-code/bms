"""
URL validation utilities restricting monitoring targets to permitted websites.

Prevents SSRF, arbitrary scheme execution, and malformed URLs.
"""

from urllib.parse import urlparse


class URLValidationError(ValueError):
    """Raised when a submitted booking URL fails validation."""


ALLOWED_HOSTS = ("bookmyshow.com", "district.in")
ALLOWED_MOCK_SCENARIOS = {
    "open",
    "closed",
    "no-shows",
    "blocked",
    "unknown",
    "dec8-only",
    "dec8-and-dec9",
}


def _is_permitted_host(hostname: str) -> bool:
    host = (hostname or "").lower().rstrip(".")
    return any(host == domain or host.endswith(f".{domain}") for domain in ALLOWED_HOSTS)


def validate_booking_url(url: str, allow_mock: bool = True) -> str:
    """
    Validate and normalize a BookMyShow movie booking URL.

    Permits:
    - https:// or http:// URLs on bookmyshow.com (e.g. https://in.bookmyshow.com/movies/...)
    - mock://<scenario> URLs when allow_mock=True for safe local testing/demos.
    """
    if not isinstance(url, str) or not url.strip():
        raise URLValidationError("Booking URL is required.")

    cleaned = url.strip()
    if len(cleaned) > 500:
        raise URLValidationError("Booking URL exceeds maximum length of 500 characters.")

    parsed = urlparse(cleaned)

    if parsed.scheme == "mock":
        if not allow_mock:
            raise URLValidationError("Mock URLs are disabled in this environment.")
        scenario = (parsed.netloc or "").strip().lower()
        if not scenario:
            raise URLValidationError(
                "Mock URL must specify a scenario, e.g. mock://closed or mock://open."
            )
        return f"mock://{scenario}"

    if parsed.scheme not in {"http", "https"}:
        raise URLValidationError("Booking URL must use https:// (or mock:// for local testing).")

    if parsed.username or parsed.password:
        raise URLValidationError("Booking URL must not contain embedded credentials.")

    if not parsed.netloc or not parsed.hostname:
        raise URLValidationError("Booking URL must include a valid domain name.")

    if not _is_permitted_host(parsed.hostname):
        raise URLValidationError(
            "Only BookMyShow (bookmyshow.com) and District (district.in) URLs are permitted."
        )

    if not parsed.path or parsed.path == "/":
        raise URLValidationError(
            "Please provide a specific movie, cinema, or ticket booking page URL."
        )

    return cleaned
