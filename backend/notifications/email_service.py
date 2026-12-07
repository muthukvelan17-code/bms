"""
SMTP Email notification sender supporting multiple forwarding recipients.

Credentials are read strictly from Flask config / environment variables.
"""

from email.message import EmailMessage
from email.utils import formataddr, formatdate, make_msgid
import html as html_lib
import logging
import re
import smtplib
from flask import current_app

logger = logging.getLogger(__name__)

EMAIL_REGEX = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")


def is_valid_email(email: str) -> bool:
    return bool(EMAIL_REGEX.match((email or "").strip()))


def get_active_email_recipients() -> list[str]:
    """
    Collect all active recipient emails from the database `email_recipients` table,
    falling back to `EMAIL_TO` in environment config if no rows exist in the DB.
    """
    recipients: list[str] = []
    seen: set[str] = set()

    try:
        from models import EmailRecipient

        rows = (
            EmailRecipient.query.filter_by(is_active=True)
            .order_by(EmailRecipient.id.asc())
            .all()
        )
        all_count = EmailRecipient.query.count()
        for row in rows:
            addr = (row.email or "").strip()
            key = addr.lower()
            if addr and key not in seen:
                seen.add(key)
                recipients.append(addr)

        if all_count > 0:
            return recipients
    except Exception:
        pass

    raw_env = (current_app.config.get("EMAIL_TO") or "").strip()
    for item in raw_env.split(","):
        addr = item.strip()
        key = addr.lower()
        if addr and key not in seen:
            seen.add(key)
            recipients.append(addr)
    return recipients


def _build_email_message(sender: str, to_addr: str, subject: str, body: str) -> EmailMessage:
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
    return msg


def send_email_notification(
    subject: str,
    body: str,
    recipient: str | None = None,
    recipients: list[str] | None = None,
) -> tuple[bool, str]:
    """
    Send an RFC-compliant multipart email notification using SMTP to one or
    all active forwarding recipients.

    Returns (success: bool, detail: str).
    """
    cfg = current_app.config
    host = (cfg.get("SMTP_HOST") or "").strip()
    port = int(cfg.get("SMTP_PORT") or 587)
    username = (cfg.get("SMTP_USERNAME") or "").strip()
    password = (cfg.get("SMTP_PASSWORD") or "").strip()
    use_tls = bool(cfg.get("SMTP_USE_TLS", True))
    sender = (cfg.get("EMAIL_FROM") or username or "").strip()

    if recipients is not None:
        raw_targets = recipients
    elif recipient is not None:
        raw_targets = [recipient]
    else:
        raw_targets = get_active_email_recipients()

    target_list: list[str] = []
    seen: set[str] = set()
    for item in raw_targets:
        addr = (item or "").strip()
        if addr and addr.lower() not in seen:
            seen.add(addr.lower())
            target_list.append(addr)

    if not host or not sender or not target_list:
        return (
            False,
            "SMTP email settings or recipient addresses are not configured.",
        )

    sent_to: list[str] = []
    errors: list[str] = []

    try:
        with smtplib.SMTP(host, port, timeout=15) as server:
            if use_tls:
                server.starttls()
            if username and password:
                server.login(username, password)

            for to_addr in target_list:
                try:
                    msg = _build_email_message(sender, to_addr, subject, body)
                    server.send_message(msg)
                    sent_to.append(to_addr)
                except Exception as inner_exc:
                    logger.error("Failed sending email to %s: %s", to_addr, inner_exc)
                    errors.append(f"{to_addr}: {inner_exc}")
    except Exception as exc:
        logger.error("Failed to connect/send SMTP email notification: %s", exc)
        return False, f"Email delivery error: {exc}"

    if not sent_to:
        return False, f"Email delivery failed: {'; '.join(errors)}"

    detail = f"Email notification sent to {', '.join(sent_to)}."
    if errors:
        detail += f" (Partial errors: {'; '.join(errors)})"
    return True, detail
