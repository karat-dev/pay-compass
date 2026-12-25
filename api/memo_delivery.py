"""Send a Mini App PDF into the signed-in chat. Nothing is stored or logged."""

from __future__ import annotations

import base64
from typing import Any, Callable, Dict, Mapping, Optional

from api.telegram_auth import AuthError, validate_init_data
from config.settings import bot_token, settings, telegram_bot_token_configured

MAX_BODY = 2_000_000
MAX_PDF = 1_500_000
FILENAME = "pamyatka.pdf"


def telegram_send_document(chat_id: int, pdf: bytes, filename: str) -> None:
    """Post the PDF with sendDocument. Failures stay generic so secrets and bytes are not echoed."""
    import httpx

    token = bot_token()
    url = f"https://api.telegram.org/bot{token}/sendDocument"
    try:
        response = httpx.post(
            url,
            data={"chat_id": str(chat_id)},
            files={"document": (filename, pdf, "application/pdf")},
            timeout=20,
        )
    except Exception:
        raise RuntimeError("Не удалось отправить памятку в чат.") from None
    if response.status_code >= 400:
        raise RuntimeError("Не удалось отправить памятку в чат.")


def deliver_pdf(
    identity: Mapping[str, Any],
    pdf: bytes,
    *,
    poster: Optional[Callable[[int, bytes, str], None]] = None,
    token_configured: Optional[bool] = None,
) -> Dict[str, Any]:
    if identity.get("dev"):
        return {"ok": True, "delivered": False, "reason": "dev"}
    configured = telegram_bot_token_configured() if token_configured is None else token_configured
    if not configured:
        return {"ok": True, "delivered": False, "reason": "unconfigured"}
    send = poster or telegram_send_document
    send(int(identity["telegram_id"]), pdf, FILENAME)
    return {"ok": True, "delivered": True}


def handle_memo(
    method: str,
    body: bytes,
    headers: Mapping[str, str],
    *,
    poster: Optional[Callable[[int, bytes, str], None]] = None,
) -> tuple:
    if method != "POST":
        return 405, {"error": "Метод не поддерживается."}
    if len(body or b"") > MAX_BODY:
        return 413, {"error": "Слишком большой запрос."}
    import json

    try:
        payload = json.loads((body or b"{}").decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        return 400, {"error": "Некорректный запрос."}
    if not isinstance(payload, dict):
        return 400, {"error": "Некорректный запрос."}
    encoded = payload.get("pdf")
    if not isinstance(encoded, str) or not encoded or len(encoded) > MAX_BODY:
        return 400, {"error": "Некорректный запрос."}
    try:
        pdf = base64.b64decode(encoded, validate=True)
    except Exception:
        return 400, {"error": "Некорректный запрос."}
    if len(pdf) < 8 or len(pdf) > MAX_PDF or not pdf.startswith(b"%PDF-"):
        return 400, {"error": "Ожидался PDF."}
    header_map = {str(key).lower(): value for key, value in headers.items()}
    try:
        identity = validate_init_data(
            str(header_map.get("x-telegram-init-data") or ""),
            bot_token=bot_token(),
            dev_auth=bool(settings.MINIAPP_DEV_AUTH),
            max_age_seconds=int(settings.MINIAPP_INITDATA_MAX_AGE_SECONDS),
        )
    except AuthError as exc:
        return exc.status, {"error": exc.message}
    from api.miniapp_http import enforce_write_rate_limit

    limited = enforce_write_rate_limit(int(identity["telegram_id"]), "miniapp/memo")
    if limited:
        return limited
    try:
        return 200, deliver_pdf(identity, pdf, poster=poster)
    except RuntimeError:
        return 502, {"error": "Не удалось отправить памятку в чат.", "delivered": False}
