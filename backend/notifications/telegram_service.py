"""
Telegram Bot API notification sender.

Bot token and chat ID are read strictly from Flask config / environment variables
and are never exposed to the frontend.
"""

import logging
from flask import current_app
import requests

logger = logging.getLogger(__name__)


def send_telegram_notification(
    message: str,
    bot_token: str | None = None,
    chat_id: str | None = None,
    timeout: int = 10,
) -> tuple[bool, str]:
    """
    Send a text message via Telegram Bot API.

    Returns (success: bool, detail: str).
    """
    token = (bot_token or current_app.config.get("TELEGRAM_BOT_TOKEN") or "").strip()
    target_chat = (chat_id or current_app.config.get("TELEGRAM_CHAT_ID") or "").strip()

    if not token or not target_chat:
        return (
            False,
            "Telegram credentials are not configured (set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID).",
        )

    api_url = f"https://api.telegram.org/bot{token}/sendMessage"
    payload = {
        "chat_id": target_chat,
        "text": message,
        "disable_web_page_preview": False,
    }

    try:
        response = requests.post(api_url, json=payload, timeout=timeout)
        if response.status_code == 200:
            data = response.json()
            if data.get("ok"):
                return True, "Telegram notification sent."
            return False, f"Telegram API rejected message: {data.get('description', 'Unknown error')}"
        return False, f"Telegram API returned HTTP {response.status_code}."
    except requests.RequestException as exc:
        logger.error("Failed to send Telegram notification: %s", exc)
        return False, f"Telegram request error: {exc}"
