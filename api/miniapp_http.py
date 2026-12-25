"""HTTP API for the Mini App. Catalog is public. Writes require initData."""

from __future__ import annotations

import asyncio
import base64
import json
import logging
import re
import threading
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
from typing import Any, Deque, Dict, Mapping, Optional, Tuple
from urllib.parse import parse_qs, urlparse

from api.telegram_auth import AuthError, validate_init_data
from config.settings import bot_token, bot_url, bot_username, settings, telegram_bot_token_configured
from database.knowledge_base import INSTRUCTIONS, SECTION_KEYS
from database.miniapp_catalog import (
    find_fact,
    get_catalog,
    known_bank_ids,
    known_city_ids,
    known_country_slugs,
)
from database.miniapp_store import (
    MEMO_FEEDBACK_MAX_CHARS,
    SUPPORT_MAX_CHARS,
    SUPPORT_MAX_SCREEN_CHARS,
    SUPPORT_MAX_ATTACHMENTS,
    SUPPORT_MAX_PDF_BYTES,
    SUPPORT_MAX_SCREENSHOT_BYTES,
    SUPPORT_PDF_MIME,
    SUPPORT_SCREENSHOT_MIMES,
    StoreError,
    citizenship_value,
    get_store,
)

logger = logging.getLogger(__name__)

READ_ROUTES = {
    "catalog",
    "miniapp/config",
    "miniapp/review-suggest",
    "miniapp/support-list",
    "miniapp/support-thread",
    "miniapp/support-media",
}
WRITE_ROUTES = {
    "miniapp/session",
    "miniapp/profile",
    "miniapp/trip",
    "miniapp/progress",
    "miniapp/report",
    "miniapp/memo-feedback",
    "miniapp/memo",
    "miniapp/support",
    "miniapp/support-reply",
    "miniapp/support-close",
    "miniapp/support-reopen",
    "miniapp/onboarding",
    "miniapp/intro",
    "miniapp/review",
    "miniapp/fact-view",
    "miniapp/moderation",
}
MAX_BODY = 100_000
MEMO_FEEDBACK_MAX_BODY = 16_000
SUPPORT_MAX_BODY = 12_000_000
SUPPORT_REPLY_MAX_BODY = 12_000_000
RATE_LIMIT_ERROR = "Слишком много запросов. Попробуйте чуть позже."
_retry_local = threading.local()
_DATA_URL_RE = re.compile(
    r"^data:(image/(?:png|jpeg|webp)|application/pdf);base64,([A-Za-z0-9+/=\s]+)$",
    re.IGNORECASE,
)
# Tight windows for expensive writes; remaining Mini App writes use a soft per-route cap.
_WRITE_RATE_LIMITS: Dict[str, Tuple[int, int]] = {
    "miniapp/support": (5, 600),
    "miniapp/support-reply": (20, 600),
    "miniapp/support-close": (20, 600),
    "miniapp/support-reopen": (20, 600),
    "miniapp/support-list": (60, 60),
    "miniapp/support-thread": (60, 60),
    "miniapp/support-media": (60, 60),
    "miniapp/memo": (10, 600),
    "miniapp/report": (15, 600),
    "miniapp/memo-feedback": (15, 600),
    "miniapp/review": (15, 600),
}
_SOFT_WRITE_LIMIT = (60, 60)
_rate_lock = threading.Lock()
_rate_hits: Dict[Tuple[int, str], Deque[float]] = defaultdict(deque)


def extract_route(raw_path: str) -> str:
    parsed = urlparse(raw_path or "")
    query = parse_qs(parsed.query)
    forwarded = (query.get("path") or [""])[0].strip("/")
    if forwarded:
        return forwarded
    path = parsed.path.strip("/")
    if path.startswith("api/"):
        path = path[4:]
    if path.endswith("index.py"):
        return ""
    return path


def _error(status: int, message: str) -> tuple:
    return status, {"error": message}


def reset_write_rate_limits() -> None:
    """Clear in-memory write counters. Tests call this between cases."""
    with _rate_lock:
        _rate_hits.clear()
    _retry_local.seconds = None


def write_retry_after() -> Optional[int]:
    return getattr(_retry_local, "seconds", None)


def _rate_limit_for(route: str) -> Tuple[int, int]:
    return _WRITE_RATE_LIMITS.get(route, _SOFT_WRITE_LIMIT)


def enforce_write_rate_limit(user_id: int, route: str) -> Optional[tuple]:
    """Sliding window per user and write route. Returns a 429 payload or None."""
    limit, window = _rate_limit_for(route)
    now = time.monotonic()
    key = (int(user_id), route)
    with _rate_lock:
        hits = _rate_hits[key]
        cutoff = now - window
        while hits and hits[0] <= cutoff:
            hits.popleft()
        if len(hits) >= limit:
            retry_after = max(1, int(hits[0] + window - now) + 1)
            _retry_local.seconds = retry_after
            return 429, {"error": RATE_LIMIT_ERROR}
        hits.append(now)
    _retry_local.seconds = None
    return None


def _parse_created_at(value: Any) -> Optional[datetime]:
    if not value:
        return None
    text = str(value).strip()
    if text.endswith("Z"):
        text = text[:-1] + "+00:00"
    try:
        parsed = datetime.fromisoformat(text)
    except ValueError:
        return None
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed


async def _support_requests_in_window(store: Any, telegram_id: int, window_seconds: int) -> int:
    """Count recent support rows when the existing table or local file is available."""
    cutoff = datetime.now(timezone.utc) - timedelta(seconds=window_seconds)
    rows: list = []
    rest = getattr(store, "rest", None)
    if rest is not None:
        try:
            rows = await rest.select(
                "miniapp_support_requests",
                {"telegram_id": f"eq.{telegram_id}", "select": "created_at"},
            )
        except Exception as exc:
            logger.warning("support rate window skipped: %s", exc)
            return 0
    else:
        reader = getattr(store, "_read", None)
        if not callable(reader):
            return 0
        try:
            data = reader()
        except Exception as exc:
            logger.warning("support rate window skipped: %s", exc)
            return 0
        rows = [
            row
            for row in (data.get("support") or [])
            if int(row.get("telegram_id") or 0) == int(telegram_id)
        ]
    count = 0
    for row in rows:
        created = _parse_created_at(row.get("created_at") if isinstance(row, dict) else None)
        if created is None or created >= cutoff:
            count += 1
    return count


def _parse_date(value: Any, field: str) -> Optional[str]:
    if value is None or value == "":
        return None
    if not isinstance(value, str):
        raise ValueError(f"Поле {field} заполнено неверно.")
    try:
        datetime.strptime(value, "%Y-%m-%d")
    except ValueError as exc:
        raise ValueError("Дата указана неверно.") from exc
    return value


def _clean_profile(payload: Mapping[str, Any], *, require_complete: bool) -> Dict[str, Any]:
    bank_id = payload.get("bank_id")
    city_id = payload.get("departure_city_id")
    if bank_id not in known_bank_ids():
        raise ValueError("Выберите банк.")
    if city_id not in known_city_ids():
        raise ValueError("Выберите город вылета.")
    favorites = payload.get("favorite_countries") or []
    if not isinstance(favorites, list):
        raise ValueError("Список стран заполнен неверно.")
    slugs = known_country_slugs()
    clean_favorites = []
    for slug in favorites:
        if slug in slugs and slug not in clean_favorites:
            clean_favorites.append(slug)
    consent = bool(payload.get("consent_given"))
    completed = bool(payload.get("onboarding_completed"))
    if require_complete and completed and not consent:
        raise ValueError("Нужно согласие на обработку данных.")
    return {
        "bank_id": bank_id,
        "departure_city_id": city_id,
        "favorite_countries": clean_favorites[:6],
        "notify_checklist": bool(payload.get("notify_checklist", True)),
        "notify_trip": bool(payload.get("notify_trip", True)),
        "notify_alerts": bool(payload.get("notify_alerts", False)),
        "consent_given": consent,
        "onboarding_completed": completed,
        "intro_seen": bool(payload.get("intro_seen")),
        "citizenship": citizenship_value(payload),
    }


def _screenshot_magic_ok(mime: str, raw: bytes) -> bool:
    if mime == "image/png":
        return raw.startswith(b"\x89PNG\r\n\x1a\n")
    if mime == "image/jpeg":
        return raw.startswith(b"\xff\xd8\xff")
    if mime == "image/webp":
        return len(raw) >= 12 and raw.startswith(b"RIFF") and raw[8:12] == b"WEBP"
    if mime == SUPPORT_PDF_MIME:
        return raw.startswith(b"%PDF-")
    return False


def _clean_screenshot_name(value: Any) -> Optional[str]:
    if value in (None, ""):
        return None
    if not isinstance(value, str):
        raise ValueError("Имя скриншота указано неверно.")
    name = value.strip().replace("\\", "/").split("/")[-1]
    name = re.sub(r"[^\w.\- ()]+", "", name, flags=re.UNICODE)[:80]
    return name or None


def _clean_attachment_item(item: Mapping[str, Any]) -> Dict[str, Any]:
    data_url = item.get("data_url")
    if data_url in (None, ""):
        data_url = item.get("screenshot_data_url")
    if not isinstance(data_url, str):
        raise ValueError("Файл приложен неверно.")
    match = _DATA_URL_RE.match(data_url.strip())
    if not match:
        raise ValueError("Прикрепите изображение PNG, JPEG, WebP или PDF.")
    mime = match.group(1).lower()
    encoded = re.sub(r"\s+", "", match.group(2))
    try:
        raw = base64.b64decode(encoded, validate=True)
    except Exception as exc:
        raise ValueError("Файл приложен неверно.") from exc
    if mime == SUPPORT_PDF_MIME:
        if not raw or len(raw) > SUPPORT_MAX_PDF_BYTES:
            raise ValueError("PDF слишком большой. Прикрепите файл до 3 МБ.")
        if not raw.startswith(b"%PDF-"):
            raise ValueError("Прикрепите настоящий PDF-файл.")
        default_name = "document.pdf"
    else:
        if mime not in SUPPORT_SCREENSHOT_MIMES:
            raise ValueError("Прикрепите изображение PNG, JPEG, WebP или PDF.")
        if not raw or len(raw) > SUPPORT_MAX_SCREENSHOT_BYTES:
            raise ValueError("Скриншот слишком большой. Прикрепите файл до 2 МБ.")
        if not _screenshot_magic_ok(mime, raw):
            raise ValueError("Прикрепите изображение PNG, JPEG, WebP или PDF.")
        default_name = "screenshot"
    name = _clean_screenshot_name(item.get("name") or item.get("screenshot_name")) or default_name
    return {
        "name": name,
        "mime": mime,
        "bytes": raw,
        "data_url": f"data:{mime};base64,{encoded}",
        "screenshot_name": name,
        "screenshot_mime": mime,
        "screenshot_bytes": len(raw),
        "screenshot_data_url": f"data:{mime};base64,{encoded}",
        "screenshot_bytes_raw": raw,
    }


def _payload_attachments(payload: Mapping[str, Any]) -> list:
    raw_items = payload.get("attachments")
    items: list = []
    if raw_items not in (None, ""):
        if not isinstance(raw_items, list):
            raise ValueError("Файлы приложены неверно.")
        if len(raw_items) > SUPPORT_MAX_ATTACHMENTS:
            raise ValueError("Можно прикрепить не больше 4 файлов.")
        for item in raw_items:
            if not isinstance(item, Mapping):
                raise ValueError("Файл приложен неверно.")
            items.append(item)
    data_url = payload.get("screenshot_data_url")
    if data_url not in (None, "") and not items:
        items.append({
            "data_url": data_url,
            "name": payload.get("screenshot_name"),
        })
    if len(items) > SUPPORT_MAX_ATTACHMENTS:
        raise ValueError("Можно прикрепить не больше 4 файлов.")
    return items


def _clean_support(payload: Mapping[str, Any], *, allow_empty_text: bool = False) -> Dict[str, Any]:
    text = payload.get("text")
    if text is None:
        text = payload.get("body") or ""
    if not isinstance(text, str):
        raise ValueError("Текст обращения заполнен неверно.")
    text = text.strip()
    if not text and not allow_empty_text:
        raise ValueError("Напишите, что случилось.")
    if len(text) > SUPPORT_MAX_CHARS:
        raise ValueError("Сократите обращение до 2000 символов.")
    screen = payload.get("screen") or ""
    if screen in (None, ""):
        screen = ""
    elif not isinstance(screen, str):
        raise ValueError("Экран указан неверно.")
    else:
        screen = screen.strip()[:SUPPORT_MAX_SCREEN_CHARS]
    cleaned: Dict[str, Any] = {
        "body": text,
        "screen": screen,
        "screenshot_name": None,
        "screenshot_mime": None,
        "screenshot_bytes": None,
        "screenshot_data_url": None,
        "screenshot_bytes_raw": None,
        "attachments": [],
    }
    attachments = [_clean_attachment_item(item) for item in _payload_attachments(payload)]
    cleaned["attachments"] = attachments
    if attachments:
        first = attachments[0]
        cleaned["screenshot_mime"] = first["mime"]
        cleaned["screenshot_bytes"] = first["screenshot_bytes"]
        cleaned["screenshot_name"] = first["name"]
        cleaned["screenshot_data_url"] = first["data_url"]
        cleaned["screenshot_bytes_raw"] = first["bytes"]
    elif allow_empty_text and not text:
        raise ValueError("Напишите ответ или прикрепите файл.")
    return cleaned


def _clean_memo_feedback(payload: Mapping[str, Any]) -> Dict[str, Any]:
    text = payload.get("text")
    if text is None:
        text = payload.get("body") or ""
    if not isinstance(text, str):
        raise ValueError("Текст отзыва заполнен неверно.")
    text = text.strip()
    if len(text) > MEMO_FEEDBACK_MAX_CHARS:
        raise ValueError("Сократите отзыв до 2000 символов.")
    trip_id = payload.get("trip_id")
    if trip_id in (None, ""):
        trip_id = None
    elif not isinstance(trip_id, str):
        raise ValueError("Поездка указана неверно.")
    else:
        trip_id = trip_id.strip()[:80] or None
    country = payload.get("country") or payload.get("country_slug")
    if country in (None, ""):
        country_slug = None
    elif not isinstance(country, str):
        raise ValueError("Страна указана неверно.")
    else:
        slug = country.strip()
        country_slug = slug if slug in known_country_slugs() else None
    return {
        "body": text,
        "trip_id": trip_id,
        "country_slug": country_slug,
    }


def _clean_trip(payload: Mapping[str, Any], fallback_city: Optional[str] = None) -> Dict[str, Any]:
    slug = payload.get("destination_slug")
    if slug not in known_country_slugs():
        raise ValueError("Выберите страну.")
    depart = _parse_date(payload.get("depart_date"), "depart_date")
    ret = _parse_date(payload.get("return_date"), "return_date")
    if depart and ret and ret < depart:
        raise ValueError("Дата возвращения раньше вылета.")
    city = payload.get("departure_city_id") or fallback_city
    if city is not None and city not in known_city_ids():
        raise ValueError("Выберите город вылета.")
    return {
        "destination_slug": slug,
        "departure_city_id": city,
        "depart_date": depart,
        "return_date": ret,
    }


def _identity(headers: Mapping[str, str], body: Mapping[str, Any]) -> Dict[str, Any]:
    header_map = {str(key).lower(): value for key, value in headers.items()}
    init_data = header_map.get("x-telegram-init-data") or body.get("init_data") or ""
    return validate_init_data(
        str(init_data),
        bot_token=bot_token(),
        dev_auth=bool(settings.MINIAPP_DEV_AUTH),
        max_age_seconds=int(settings.MINIAPP_INITDATA_MAX_AGE_SECONDS),
    )


def normalize_screen(raw: str) -> str:
    """Deep-link target. Unknown values fall back to the trip tab."""
    value = (raw or "").strip()
    if value in {"trip", "guide", "sos", "profile", "search", "review", "moderation"}:
        return value
    slugs = known_country_slugs()
    if value.startswith("guide_"):
        slug = value[len("guide_"):]
        if slug in slugs:
            return value
    if value.startswith("instruction_"):
        instruction_id = value[len("instruction_"):]
        if instruction_id in INSTRUCTIONS:
            return value
    if value.startswith("section_"):
        rest = value[len("section_"):]
        for key in SECTION_KEYS:
            suffix = f"_{key}"
            if rest.endswith(suffix):
                slug = rest[: -len(suffix)]
                if slug in slugs:
                    return value
    return "trip"


async def _remember_user(identity: Dict[str, Any]) -> None:
    if identity.get("dev"):
        return
    try:
        from database.repositories.users import UserRepository

        await UserRepository.get_or_create_user(identity["telegram_id"])
    except Exception as exc:
        logger.warning("miniapp user sync skipped: %s", exc)


async def _mark_consent(identity: Dict[str, Any], profile: Dict[str, Any]) -> None:
    if identity.get("dev") or not profile.get("consent_given"):
        return
    try:
        from database.repositories.users import UserRepository

        await UserRepository.give_consent(identity["telegram_id"])
    except Exception as exc:
        logger.warning("miniapp consent sync skipped: %s", exc)


def _owned_ticket(row: Optional[Mapping[str, Any]], telegram_id: int) -> Optional[Mapping[str, Any]]:
    if not row:
        return None
    if int(row.get("telegram_id") or 0) != int(telegram_id):
        return None
    return row


def _decode_data_url(data_url: str) -> Tuple[bytes, str]:
    match = _DATA_URL_RE.match(str(data_url or "").strip())
    if not match:
        raise ValueError("Скриншот недоступен.")
    mime = match.group(1).lower()
    raw = base64.b64decode(re.sub(r"\s+", "", match.group(2)), validate=True)
    return raw, mime


async def _handle_support_read(
    method: str,
    route: str,
    headers: Mapping[str, str],
    query: Mapping[str, str],
) -> tuple:
    if method != "GET":
        return _error(405, "Метод не поддерживается.")
    try:
        identity = _identity(headers, {})
    except AuthError as exc:
        return _error(exc.status, exc.message)
    telegram_id = identity["telegram_id"]
    limited = enforce_write_rate_limit(telegram_id, route)
    if limited:
        return limited
    store = get_store()
    try:
        if route == "miniapp/support-list":
            tickets = await store.list_support_requests(telegram_id)
            return 200, {"tickets": tickets}
        if route == "miniapp/support-thread":
            request_id = str(query.get("id") or "").strip()
            if not request_id:
                return _error(400, "Обращение не указано.")
            row = _owned_ticket(await store.get_support_request(request_id), telegram_id)
            if not row:
                return _error(404, "Обращение не найдено.")
            ticket = None
            labeled = getattr(store, "labeled_support_request", None)
            if callable(labeled):
                ticket = await labeled(telegram_id, request_id)
            if not ticket:
                from database.miniapp_store import public_support_request

                ticket = public_support_request(row)
            messages = await store.list_support_messages(request_id)
            return 200, {"ticket": ticket, "messages": messages}
        message_id = str(query.get("message_id") or "").strip()
        if not message_id:
            return _error(400, "Сообщение не указано.")
        message = await store.get_support_message(message_id)
        if not message:
            return _error(404, "Скриншот не найден.")
        ticket = _owned_ticket(await store.get_support_request(str(message.get("request_id") or "")), telegram_id)
        if not ticket:
            return _error(404, "Скриншот не найден.")
        raw = b""
        mime = str(message.get("mime_type") or ticket.get("screenshot_mime") or "image/jpeg")
        if message.get("screenshot_data_url"):
            raw, mime = _decode_data_url(str(message.get("screenshot_data_url")))
        elif message.get("telegram_file_id"):
            from api.support_delivery import telegram_download_file

            raw, detected = telegram_download_file(str(message.get("telegram_file_id")))
            mime = str(message.get("mime_type") or detected or mime)
        elif ticket.get("screenshot_data_url"):
            raw, mime = _decode_data_url(str(ticket.get("screenshot_data_url")))
        if not raw:
            return _error(404, "Скриншот не найден.")
        headers_out = {"X-Content-Type-Options": "nosniff"}
        if mime == SUPPORT_PDF_MIME or raw.startswith(b"%PDF-"):
            if not raw.startswith(b"%PDF-"):
                return _error(404, "Скриншот не найден.")
            headers_out["Content-Disposition"] = 'attachment; filename="document.pdf"'
            return 200, {
                "_binary": raw,
                "_content_type": "application/pdf",
                "_headers": headers_out,
            }
        if mime not in SUPPORT_SCREENSHOT_MIMES:
            mime = "image/jpeg"
        return 200, {"_binary": raw, "_content_type": mime, "_headers": headers_out}
    except StoreError as exc:
        logger.warning("miniapp store: %s", exc)
        return _error(503, str(exc))
    except Exception as exc:
        logger.warning("support media skipped: %s", exc)
        return _error(404, "Скриншот не найден.")


async def _handle_support_reply(
    store: Any,
    telegram_id: int,
    payload: Mapping[str, Any],
    identity: Optional[Mapping[str, Any]] = None,
) -> tuple:
    request_id = str(payload.get("id") or "").strip()
    if not request_id:
        return _error(400, "Обращение не указано.")
    row = _owned_ticket(await store.get_support_request(request_id), telegram_id)
    if not row:
        return _error(404, "Обращение не найдено.")
    if (row.get("status") or "open") == "closed":
        return _error(400, "Обращение уже закрыто.")
    cleaned = _clean_support(payload, allow_empty_text=True)
    attachments = list(cleaned.get("attachments") or [])
    saved = await store.add_support_message(telegram_id, {
        "request_id": request_id,
        "sender": "user",
        "text": cleaned.get("body") or "",
        "mime_type": cleaned.get("screenshot_mime"),
        "screenshot_data_url": cleaned.get("screenshot_data_url"),
    })
    extra_saved = []
    for item in attachments[1:]:
        extra_saved.append(await store.add_support_message(telegram_id, {
            "request_id": request_id,
            "sender": "user",
            "text": "",
            "mime_type": item.get("mime"),
            "screenshot_data_url": item.get("data_url"),
        }))
    await store.update_support_request(request_id, {"status": "open", "closed_at": None})
    from api.support_delivery import deliver_user_followup

    delivered = await deliver_user_followup(
        store,
        telegram_id,
        row,
        cleaned.get("body") or "",
        cleaned.get("screenshot_bytes_raw"),
        cleaned.get("screenshot_name"),
        cleaned.get("screenshot_mime"),
        identity=identity,
        attachments=attachments,
    )
    saved_rows = [saved, *extra_saved]
    files = delivered.get("files") if isinstance(delivered, dict) else None
    if not files and isinstance(delivered, dict) and delivered.get("file_id"):
        files = [delivered]
    if isinstance(files, list):
        for index, item in enumerate(saved_rows):
            sent = files[index] if index < len(files) and isinstance(files[index], dict) else {}
            if item.get("id") and (sent.get("file_id") or sent.get("photo_message_id") or sent.get("message_id")):
                await store.patch_support_message(item.get("id"), {
                    "telegram_file_id": sent.get("file_id"),
                    "mime_type": sent.get("mime_type") or (attachments[index].get("mime") if index < len(attachments) else cleaned.get("screenshot_mime")),
                    "telegram_message_id": sent.get("photo_message_id") or sent.get("message_id"),
                })
    labeled = getattr(store, "labeled_support_request", None)
    ticket = await labeled(telegram_id, request_id) if callable(labeled) else None
    if not ticket:
        from database.miniapp_store import public_support_request

        ticket = public_support_request(await store.get_support_request(request_id))
    return 200, {"ticket": ticket, "message": saved}


async def _handle_support_close(store: Any, telegram_id: int, payload: Mapping[str, Any]) -> tuple:
    request_id = str(payload.get("id") or "").strip()
    if not request_id:
        return _error(400, "Обращение не указано.")
    row = _owned_ticket(await store.get_support_request(request_id), telegram_id)
    if not row:
        return _error(404, "Обращение не найдено.")
    from database.miniapp_store import _now, public_support_request
    from api.support_delivery import notify_topic_closed, support_chat_id, support_group_id

    closed = await store.update_support_request(request_id, {
        "status": "closed",
        "closed_at": _now(),
    })
    topic = await store.get_support_topic(telegram_id)
    thread_id = int(topic.get("topic_id") or 0) if topic and support_group_id() else None
    notify_topic_closed(support_chat_id(), request_id, thread_id)
    labeled = getattr(store, "labeled_support_request", None)
    ticket = await labeled(telegram_id, request_id) if callable(labeled) else None
    return 200, {"ticket": ticket or public_support_request(closed or row)}


async def _handle_support_reopen(store: Any, telegram_id: int, payload: Mapping[str, Any]) -> tuple:
    request_id = str(payload.get("id") or "").strip()
    if not request_id:
        return _error(400, "Обращение не указано.")
    row = _owned_ticket(await store.get_support_request(request_id), telegram_id)
    if not row:
        return _error(404, "Обращение не найдено.")
    from database.miniapp_store import _now, public_support_request
    from api.support_delivery import (
        notify_topic_reopened,
        support_chat_id,
        support_group_id,
        telegram_reopen_topic,
    )

    request_id = str(row.get("id") or request_id)
    opened = await store.update_support_request(request_id, {
        "status": "open",
        "closed_at": None,
        "updated_at": _now(),
    })
    topic = await store.get_support_topic(telegram_id)
    group = support_group_id()
    thread_id = int(topic.get("topic_id") or 0) if topic and group else None
    if group and thread_id:
        try:
            telegram_reopen_topic(group, thread_id)
        except Exception as exc:
            logger.warning("support topic reopen skipped: %s", exc)
        notify_topic_reopened(group, request_id, thread_id)
    elif support_chat_id():
        notify_topic_reopened(support_chat_id(), request_id, None)
    labeled = getattr(store, "labeled_support_request", None)
    ticket = await labeled(telegram_id, request_id) if callable(labeled) else None
    public = ticket or public_support_request(opened or row)
    if public:
        public["status"] = "open"
    return 200, {"ticket": public}


def _request_limit(route: str) -> int:
    if route == "miniapp/memo-feedback":
        return MEMO_FEEDBACK_MAX_BODY
    if route == "miniapp/support":
        return SUPPORT_MAX_BODY
    if route == "miniapp/support-reply":
        return SUPPORT_REPLY_MAX_BODY
    if route != "miniapp/review":
        return MAX_BODY
    from database.community import need
    from database.knowledge_base import TRUST_CONFIG

    return int(need(TRUST_CONFIG, "community", "photo", "max_request_bytes"))


async def _handle(
    method: str,
    route: str,
    body: bytes,
    headers: Mapping[str, str],
    query: Optional[Mapping[str, str]] = None,
) -> tuple:
    query = query or {}
    if route == "miniapp/memo":
        from api.memo_delivery import handle_memo

        return handle_memo(method, body, headers)
    if route == "catalog" and method == "GET":
        from database.community_service import enrich_catalog

        return 200, enrich_catalog(get_catalog())
    if route == "miniapp/config" and method == "GET":
        return 200, {
            "dev_auth": bool(settings.MINIAPP_DEV_AUTH),
            "miniapp_url": settings.MINIAPP_URL,
            "storage": "supabase" if _uses_supabase() else "local-file",
            "bot_username": bot_username(),
            "bot_url": bot_url(),
            "token_configured": telegram_bot_token_configured(),
        }
    if route in {"miniapp/support-list", "miniapp/support-thread", "miniapp/support-media"}:
        return await _handle_support_read(method, route, headers, query)
    if route == "miniapp/review-suggest" and method == "GET":
        try:
            identity = _identity(headers, {})
        except AuthError as exc:
            return _error(exc.status, exc.message)
        try:
            from database.community_service import suggest

            return 200, suggest(
                country=str(query.get("country") or ""),
                city=str(query.get("city") or ""),
                topic=str(query.get("topic") or ""),
            )
        except ValueError as exc:
            return _error(400, str(exc))
    if route not in WRITE_ROUTES:
        if route in READ_ROUTES:
            return _error(405, "Метод не поддерживается.")
        return _error(404, "Не найдено.")
    if method != "POST":
        return _error(405, "Метод не поддерживается.")
    if len(body) > _request_limit(route):
        return _error(413, "Слишком большой запрос.")
    try:
        payload = json.loads(body.decode("utf-8") or "{}")
    except (UnicodeDecodeError, json.JSONDecodeError):
        return _error(400, "Некорректный запрос.")
    if not isinstance(payload, dict):
        return _error(400, "Некорректный запрос.")

    try:
        identity = _identity(headers, payload)
    except AuthError as exc:
        return _error(exc.status, exc.message)

    store = get_store()
    telegram_id = identity["telegram_id"]
    limited = enforce_write_rate_limit(telegram_id, route)
    if limited:
        return limited
    if route == "miniapp/support":
        limit, window = _rate_limit_for(route)
        if await _support_requests_in_window(store, telegram_id, window) >= limit:
            _retry_local.seconds = window
            return 429, {"error": RATE_LIMIT_ERROR}
    try:
        await _remember_user(identity)
        if route == "miniapp/session":
            from database.attribution import clean_sub_id, is_screen_payload, persist_sub_id, stored_sub_id

            bundle = await store.get_bundle(telegram_id)
            bundle["telegram_id"] = telegram_id
            bundle["intro_seen"] = bool(bundle.get("intro_seen"))
            raw_screen = identity.get("start_param") or payload.get("screen") or ""
            incoming = clean_sub_id(payload.get("sub_id"))
            if not incoming and raw_screen and not is_screen_payload(raw_screen):
                incoming = clean_sub_id(raw_screen)
            if incoming:
                bundle["sub_id"] = await persist_sub_id(store, telegram_id, incoming)
            else:
                bundle["sub_id"] = bundle.get("sub_id") or await stored_sub_id(store, telegram_id)
            if raw_screen and is_screen_payload(raw_screen):
                bundle["screen"] = normalize_screen(raw_screen)
            else:
                bundle["screen"] = None
            from database.community_service import author_public

            bundle["community"] = author_public(telegram_id)
            return 200, bundle
        if route == "miniapp/intro":
            marked = await store.mark_intro_seen(telegram_id)
            return 200, marked
        if route == "miniapp/profile":
            fields = _clean_profile(payload, require_complete=True)
            profile = await store.save_profile(telegram_id, fields)
            await _mark_consent(identity, profile)
            return 200, {"profile": profile}
        if route == "miniapp/trip":
            trip = await store.save_trip(telegram_id, _clean_trip(payload))
            return 200, {"trip": trip}
        if route == "miniapp/onboarding":
            profile_fields = _clean_profile(payload.get("profile") or {}, require_complete=True)
            if not profile_fields["consent_given"] or not profile_fields["onboarding_completed"]:
                raise ValueError("Нужно согласие на обработку данных.")
            trip_fields = _clean_trip(payload.get("trip") or {}, profile_fields["departure_city_id"])
            if profile_fields["departure_city_id"] and not trip_fields.get("departure_city_id"):
                trip_fields["departure_city_id"] = profile_fields["departure_city_id"]
            trip = await store.save_trip(telegram_id, trip_fields)
            profile = await store.save_profile(telegram_id, profile_fields)
            await _mark_consent(identity, profile)
            return 200, {"profile": profile, "trip": trip}
        if route == "miniapp/progress":
            item_id = payload.get("item_id")
            fact = find_fact(str(item_id or ""))
            if not fact:
                return _error(404, "Пункт не найден.")
            kind = payload.get("kind") or ("checklist" if fact.get("section_key") == "1_checklist" and not fact.get("instruction_id") else "step")
            if kind not in {"step", "checklist"}:
                raise ValueError("Некорректный прогресс.")
            saved = await store.save_progress(telegram_id, {
                "item_id": fact["id"],
                "instruction_id": fact.get("instruction_id"),
                "kind": kind,
                "completed": bool(payload.get("completed")),
            })
            return 200, {"progress": saved}
        if route == "miniapp/report":
            fact = find_fact(str(payload.get("fact_id") or ""))
            if not fact:
                return _error(404, "Факт не найден.")
            comment = payload.get("comment") or ""
            if not isinstance(comment, str):
                raise ValueError("Комментарий заполнен неверно.")
            comment = comment.strip()[:1000]
            saved = await store.add_report(telegram_id, {
                "fact_id": fact["id"],
                "country_slug": fact.get("country_slug"),
                "section_key": fact.get("section_key"),
                "instruction_id": fact.get("instruction_id"),
                "fact_text": fact.get("text") or "",
                "comment": comment,
            })
            return 200, {"report": saved}
        if route == "miniapp/memo-feedback":
            saved = await store.add_memo_feedback(telegram_id, _clean_memo_feedback(payload))
            return 200, {"feedback": saved}
        if route == "miniapp/support":
            cleaned = _clean_support(payload)
            saved = await store.add_support_request(telegram_id, cleaned)
            from api.support_delivery import deliver_ticket_card, forward_support, support_group_id

            profile = {
                "first_name": identity.get("first_name") or "",
                "last_name": identity.get("last_name") or "",
                "username": identity.get("username") or "",
            }
            if support_group_id():
                delivered = await deliver_ticket_card(store, telegram_id, saved or {}, {**cleaned, **profile}, identity)
            else:
                delivered = forward_support(telegram_id, {**cleaned, **profile, "id": (saved or {}).get("id")})
            attachments = list(cleaned.get("attachments") or [])
            extra_saved = []
            if saved and saved.get("id"):
                for item in attachments[1:]:
                    extra_saved.append(await store.add_support_message(telegram_id, {
                        "request_id": saved["id"],
                        "sender": "user",
                        "text": "",
                        "mime_type": item.get("mime"),
                        "screenshot_data_url": item.get("data_url"),
                    }))
            messages = await store.list_support_messages(str(saved["id"])) if saved and saved.get("id") else []
            files = delivered.get("files") if isinstance(delivered, dict) else None
            if not files and isinstance(delivered, dict) and (delivered.get("file_id") or delivered.get("message_id")):
                files = [delivered]
            if isinstance(files, list):
                for index, message in enumerate(messages):
                    sent = files[index] if index < len(files) and isinstance(files[index], dict) else {}
                    if message.get("id") and (sent.get("file_id") or sent.get("photo_message_id") or sent.get("message_id")):
                        await store.patch_support_message(message.get("id"), {
                            "telegram_file_id": sent.get("file_id"),
                            "mime_type": sent.get("mime_type") or (attachments[index].get("mime") if index < len(attachments) else cleaned.get("screenshot_mime")),
                            "telegram_message_id": sent.get("photo_message_id") or sent.get("message_id"),
                        })
            _ = extra_saved
            return 200, {"support": saved}
        if route == "miniapp/support-reply":
            return await _handle_support_reply(store, telegram_id, payload, identity)
        if route == "miniapp/support-close":
            return await _handle_support_close(store, telegram_id, payload)
        if route == "miniapp/support-reopen":
            return await _handle_support_reopen(store, telegram_id, payload)
        if route == "miniapp/review":
            from database.community_service import submit_review

            header_map = {str(key).lower(): value for key, value in headers.items()}
            init_data = str(header_map.get("x-telegram-init-data") or payload.get("init_data") or "")
            saved = submit_review(user_id=telegram_id, init_data=init_data, payload=payload)
            return 200, {"review": saved}
        if route == "miniapp/fact-view":
            from database.community_service import record_view

            saved = record_view(user_id=telegram_id, fact_id=str(payload.get("fact_id") or ""))
            return 200, saved
        if route == "miniapp/moderation":
            from database.community_service import decide, list_queue

            action = payload.get("action") or "list"
            if action == "list":
                return 200, list_queue(owner_id=telegram_id)
            saved = decide(
                owner_id=telegram_id,
                queue_id=str(payload.get("queue_id") or ""),
                action=str(action),
                verdict=payload.get("verdict"),
            )
            return 200, saved
    except PermissionError as exc:
        return _error(403, str(exc))
    except ValueError as exc:
        return _error(400, str(exc))
    except StoreError as exc:
        logger.warning("miniapp store: %s", exc)
        return _error(503, str(exc))
    except Exception as exc:
        from database.community_store import CommunityStoreError
        from database.config_error import ConfigError

        if isinstance(exc, CommunityStoreError):
            logger.warning("community store: %s", exc)
            return _error(503, str(exc))
        if isinstance(exc, ConfigError):
            logger.error("community config: %s", exc)
            return _error(500, "Ошибка конфигурации сообщества.")
        raise
    return _error(404, "Не найдено.")


def _uses_supabase() -> bool:
    from database.miniapp_store import supabase_is_configured

    return supabase_is_configured()


def dispatch(
    method: str,
    route: str,
    body: bytes,
    headers: Optional[Mapping[str, str]] = None,
    query: Optional[Mapping[str, str]] = None,
) -> tuple:
    _retry_local.seconds = None
    return asyncio.run(_handle(method.upper(), route.strip("/"), body or b"", headers or {}, query or {}))
