"""
SMTP Email notification sender (optional channel).

Credentials are read strictly from Flask config / environment variables.
"""

from email.message import EmailMessage
from email.utils import formataddr, formatdate, make_msgid
import html as html_lib
import logging
import smtplib
from flask import current_app

logger = logging.getLogger(__name__)


def send_email_notification(
    subject: str,
    body: str,
    recipient: str | None = None,
) -> tuple[bool, str]:
    """
    Send an RFC-compliant multipart email notification using SMTP.

    Returns (success: bool, detail: str).
    """
    cfg = current_app.config
    host = (cfg.get("SMTP_HOST") or "").strip()
    port = int(cfg.get("SMTP_PORT") or 587)
    username = (cfg.get("SMTP_USERNAME") or "").strip()
    password = (cfg.get("SMTP_PASSWORD") or "").strip()
    use_tls = bool(cfg.get("SMTP_USE_TLS", True))
    sender = (cfg.get("EMAIL_FROM") or username or "").strip()
    to_addr = (recipient or cfg.get("EMAIL_TO") or "").strip()

    if not host or not sender or not to_addr:
        return (
            False,
            "SMTP email settings are not configured (set SMTP_HOST, EMAIL_FROM, EMAIL_TO).",
        )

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
            if username and password:
                server.login(username, password)
            server.send_message(msg)
        return True, f"Email notification sent to {to_addr}."
    except Exception as exc:
        logger.error("Failed to send email notification: %s", exc)
        return False, f"Email delivery error: {exc}"
