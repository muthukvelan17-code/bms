"""
Lightweight 24/7 booking monitor designed for Android Termux (or any low-RAM device).

Requires ONLY `requests` and `beautifulsoup4` (pure Python, no C build tools needed)
alongside standard library `smtplib` and `monitoring.detector`.
"""

import argparse
from datetime import datetime, timezone
from email.message import EmailMessage
from email.utils import formataddr, formatdate, make_msgid
import html as html_lib
import importlib.util
import json
import os
from pathlib import Path
import smtplib
import sys
import time
import requests

BACKEND_ROOT = Path(__file__).resolve().parent
REPO_ROOT = BACKEND_ROOT.parent
DEFAULT_TARGETS_PATH = REPO_ROOT / "monitor_targets.json"
DEFAULT_STATE_PATH = BACKEND_ROOT / ".ci_state" / "phone_state.json"


def _load_detector():
    """Load monitoring/detector.py directly without triggering monitoring/__init__.py."""
    detector_path = BACKEND_ROOT / "monitoring" / "detector.py"
    spec = importlib.util.spec_from_file_location("bms_detector", detector_path)
    module = importlib.util.module_from_spec(spec)
    sys.modules["bms_detector"] = module
    spec.loader.exec_module(module)
    return module


detector = _load_detector()


def _load_env_file(env_path: Path) -> None:
    if not env_path.exists():
        return
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        os.environ.setdefault(key.strip(), val.strip())


def load_state(state_path: Path) -> dict:
    if not state_path.exists():
        return {}
    try:
        data = json.loads(state_path.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except (OSError, json.JSONDecodeError):
        return {}


def save_state(state_path: Path, state: dict) -> None:
    state_path.parent.mkdir(parents=True, exist_ok=True)
    state_path.write_text(json.dumps(state, indent=2, sort_keys=True), encoding="utf-8")


def _format_date_short(date_str: str) -> str:
    cleaned = (date_str or "").strip()
    try:
        return datetime.strptime(cleaned, "%Y-%m-%d").strftime("%d %b")
    except ValueError:
        return cleaned


def send_smtp_email(subject: str, body: str) -> tuple[bool, str]:
    host = os.getenv("SMTP_HOST", "smtp.gmail.com").strip()
    port = int(os.getenv("SMTP_PORT", "587"))
    username = os.getenv("SMTP_USERNAME", "").strip()
    password = os.getenv("SMTP_PASSWORD", "").strip()
    use_tls = os.getenv("SMTP_USE_TLS", "true").lower() in {"1", "true", "yes"}
    sender = (os.getenv("EMAIL_FROM", "").strip() or username)
    to_addr = os.getenv("EMAIL_TO", "").strip()

    if not host or not sender or not password or not to_addr:
        return False, "Missing SMTP_USERNAME / SMTP_PASSWORD / EMAIL_TO environment variables."

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = formataddr(("Movie Booking Alert", sender))
    msg["To"] = to_addr
    msg["Reply-To"] = sender
    msg["Date"] = formatdate(localtime=True)
    domain = sender.split("@", 1)[1] if "@" in sender else "localhost"
    msg["Message-ID"] = make_msgid(domain=domain)

    msg.set_content(body)
    escaped_html = "<br>".join(html_lib.escape(body).splitlines())
    msg.add_alternative(
        f"""<!doctype html>
<html>
  <body style="font-family: Arial, sans-serif; color: #1e293b; line-height: 1.5;">
    <div style="max-width: 560px; padding: 16px; border: 1px solid #e2e8f0; border-radius: 10px;">
      <p style="margin: 0;">{escaped_html}</p>
    </div>
  </body>
</html>""",
        subtype="html",
    )

    try:
        with smtplib.SMTP(host, port, timeout=15) as server:
            if use_tls:
                server.starttls()
            server.login(username, password)
            server.send_message(msg)
        return True, f"Email sent to {to_addr}"
    except Exception as exc:
        return False, f"SMTP error: {exc}"


def check_once(
    targets_path: Path = DEFAULT_TARGETS_PATH,
    state_path: Path = DEFAULT_STATE_PATH,
    fetcher=None,
) -> list[dict]:
    targets = json.loads(targets_path.read_text(encoding="utf-8"))
    state = load_state(state_path)
    session = requests.Session()
    session.headers.update(
        {
            "User-Agent": "MovieBookingMonitor/1.0 (+responsible-personal-availability-checker)",
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "en-US,en;q=0.9",
        }
    )
    results: list[dict] = []

    for target in targets:
        if not target.get("enabled", True):
            continue

        url = target["booking_url"].strip()
        movie_name = target.get("movie_name", url)
        city = target.get("city", "")
        theatre = target.get("theatre", "")
        watch_after = (target.get("watch_after_date") or "").strip()

        try:
            if fetcher is not None:
                status_code, html_text = fetcher(url)
            else:
                resp = session.get(url, timeout=15)
                status_code, html_text = resp.status_code, resp.text or ""
        except requests.RequestException as exc:
            print(f"[{datetime.now().strftime('%H:%M:%S')}] Network error for {movie_name}: {exc}")
            results.append({"movie_name": movie_name, "status": "FETCH_ERROR", "notified": False})
            continue

        detection = detector.detect_booking_status(
            html_content=html_text,
            status_code=status_code,
            url=url,
            theatre_filter=theatre or None,
        )

        prev_entry = state.get(url, {})
        prev_dates = set(prev_entry.get("notified_dates") or [])
        should_notify = False
        dates_to_record = detection.detected_dates
        newly_added_dates: list[str] = []

        if detection.status == detector.STATUS_OPEN:
            if watch_after:
                future_dates = sorted(
                    {d.strip() for d in detection.detected_dates if d and d.strip() > watch_after}
                )
                if future_dates and (set(future_dates) - prev_dates):
                    should_notify = True
                    dates_to_record = future_dates
                    newly_added_dates = sorted(set(future_dates) - prev_dates)
            else:
                newly_added_dates = sorted(set(detection.detected_dates) - prev_dates)
                if prev_entry.get("last_notified_status") != detector.STATUS_OPEN or newly_added_dates:
                    should_notify = True

        notified = False
        detail = None
        if should_notify:
            alert_dates = newly_added_dates if newly_added_dates else dates_to_record
            formatted_dates = [_format_date_short(d) for d in alert_dates if d]
            subject = f"[Booking Open] {movie_name} ({city})"
            showtimes_block = (
                ["Detected Showtimes:", *(f"  - {entry}" for entry in detection.detected_showtimes)]
                if detection.detected_showtimes
                else ["Detected Showtimes: Check link"]
            )
            body = "\n".join(
                [
                    f"Movie / Cinema: {movie_name}",
                    f"City: {city}",
                    f"Theatre: {theatre or 'Any'}",
                    "Status: BOOKING OPEN",
                    f"Newly Available Dates: {', '.join(formatted_dates) if formatted_dates else 'Check link'}",
                    *showtimes_block,
                    "",
                    f"Direct Booking Link: {url}",
                ]
            )
            notified, detail = send_smtp_email(subject, body)
            if notified:
                prev_entry["last_notified_status"] = detector.STATUS_OPEN
                prev_entry["notified_dates"] = sorted(prev_dates | set(dates_to_record))

        prev_entry.update(
            {
                "last_status": detection.status,
                "detected_dates": detection.detected_dates,
                "last_checked": datetime.now(timezone.utc).isoformat(),
            }
        )
        state[url] = prev_entry

        print(
            f"[{datetime.now().strftime('%H:%M:%S')}] {movie_name} -> "
            f"{detection.status} | dates={detection.detected_dates} | notified={notified}"
        )
        if detail:
            print(f"    email: {detail}")

        results.append(
            {
                "movie_name": movie_name,
                "status": detection.status,
                "detected_dates": detection.detected_dates,
                "notified": notified,
                "detail": detail,
            }
        )

    save_state(state_path, state)
    return results


def main() -> None:
    _load_env_file(BACKEND_ROOT / ".env")
    parser = argparse.ArgumentParser(description="Lightweight 24/7 BookMyShow phone monitor")
    parser.add_argument("--interval", type=int, default=300, help="Check interval in seconds (default: 300)")
    parser.add_argument("--once", action="store_true", help="Run a single check and exit")
    args = parser.parse_args()

    if args.once:
        check_once()
        return

    interval = max(60, args.interval)
    print(f"Phone monitor started (checking every {interval // 60} min). Press Ctrl+C to stop.")
    while True:
        try:
            check_once()
        except Exception as exc:
            print(f"[{datetime.now().strftime('%H:%M:%S')}] Unexpected error: {exc}")
        time.sleep(interval)


if __name__ == "__main__":
    main()
