"""Best-effort Telegram forward for Mini App support requests. Failures stay generic."""

from __future__ import annotations

import logging
from typing import Any, Callable, Dict, Mapping, Optional

from config.settings import bot_token, settings, telegram_bot_token_configured

logger = logging.getLogger(__name__)

Poster = Callable[[int, str, Optional[bytes], Optional[str], Optional[str]], None]


def support_chat_id() -> int:
    """Chat that receives support copies. SUPPORT_CHAT_ID wins, then ADMIN_TELEGRAM_ID."""
    dedicated = int(getattr(settings, "SUPPORT_CHAT_ID", 0) or 0)
    if dedicated:
        return dedicated
    return int(settings.ADMIN_TELEGRAM_ID or 0)


def telegram_send_support(
    chat_id: int,
    text: str,
    photo: Optional[bytes] = None,
    filename: Optional[str] = None,
    mime: Optional[str] = None,
) -> None:
    import httpx

    token = bot_token()
    try:
        message = httpx.post(
            f"https://api.telegram.org/bot{token}/sendMessage",
            json={"chat_id": chat_id, "text": text},
            timeout=20,
        )
        if message.status_code >= 400:
            raise RuntimeError("forward failed")
        if photo:
            posted = httpx.post(
                f"https://api.telegram.org/bot{token}/sendPhoto",
                data={"chat_id": str(chat_id)},
                files={"photo": (filename or "screenshot.jpg", photo, mime or "image/jpeg")},
                timeout=20,
            )
            if posted.status_code >= 400:
                raise RuntimeError("forward failed")
    except Exception:
        raise RuntimeError("Не удалось переслать обращение.") from None


def support_message(telegram_id: int, fields: Mapping[str, Any]) -> str:
    screen = str(fields.get("screen") or "").strip() or "не указан"
    body = str(fields.get("body") or "").strip()
    lines = [
        "#поддержка",
        "Обращение из Mini App",
        f"Пользователь: {telegram_id}",
        f"Экран: {screen}",
        "",
        body,
    ]
    if fields.get("screenshot_name"):
        lines.extend(["", f"Скриншот: {fields.get('screenshot_name')}"])
    text = "\n".join(lines)
    return text[:4000]


def forward_support(
    telegram_id: int,
    fields: Mapping[str, Any],
    *,
    poster: Optional[Poster] = None,
    token_configured: Optional[bool] = None,
    chat_id: Optional[int] = None,
) -> Dict[str, Any]:
    configured = telegram_bot_token_configured() if token_configured is None else token_configured
    target = support_chat_id() if chat_id is None else int(chat_id or 0)
    if not configured or not target:
        return {"forwarded": False, "reason": "unconfigured"}
    send = poster or telegram_send_support
    photo = fields.get("screenshot_bytes_raw")
    try:
        send(
            target,
            support_message(telegram_id, fields),
            photo if isinstance(photo, (bytes, bytearray)) else None,
            fields.get("screenshot_name"),
            fields.get("screenshot_mime"),
        )
    except Exception as exc:
        logger.warning("support forward skipped: %s", exc)
        return {"forwarded": False, "reason": "failed"}
    return {"forwarded": True}
