"""Best-effort Telegram forward for Mini App support requests. Failures stay generic."""

from __future__ import annotations

import logging
import re
from typing import Any, Callable, Dict, Mapping, Optional, Tuple
from urllib.parse import quote

from config.settings import bot_token, settings, telegram_bot_token_configured

logger = logging.getLogger(__name__)

Poster = Callable[..., Any]

_TICKET_RE = re.compile(r"#S-([0-9a-fA-F-]{6,64})")
_COUNTRY_TAGS = {
    "#китай": "china",
    "#гонконг": "hong_kong",
    "#таиланд": "thailand",
    "#оаэ": "uae",
    "#турция": "turkey",
    "#грузия": "georgia",
}
_SKIP_TAGS = {"#сверка", "#срочно", "#поддержка"}
_HTML_RE = re.compile(r"</?[A-Za-z][^>]*>")


def support_group_id() -> int:
    return int(getattr(settings, "SUPPORT_GROUP_ID", 0) or 0)


def support_chat_id() -> int:
    """Chat that receives support copies. SUPPORT_GROUP_ID, then SUPPORT_CHAT_ID, then ADMIN_TELEGRAM_ID."""
    group = support_group_id()
    if group:
        return group
    dedicated = int(getattr(settings, "SUPPORT_CHAT_ID", 0) or 0)
    if dedicated:
        return dedicated
    return int(settings.ADMIN_TELEGRAM_ID or 0)


def ticket_code(request_id: Any) -> str:
    raw = str(request_id or "").strip()
    hex_id = raw.replace("-", "")
    if len(hex_id) >= 6 and all(ch in "0123456789abcdefABCDEF" for ch in hex_id):
        return f"#S-{hex_id[:6].upper()}"
    return f"#S-{raw}" if raw else ""


def miniapp_support_url(request_id: Any) -> str:
    base = (settings.MINIAPP_URL or "").strip() or "https://pay-compass.vercel.app/miniapp/"
    if "pay-compass.vercel.app" not in base and not base.startswith("http"):
        base = "https://pay-compass.vercel.app/miniapp/"
    if "/miniapp" not in base:
        base = base.rstrip("/") + "/miniapp/"
    if not base.endswith("/"):
        base += "/"
    return f"{base}#/support/{quote(str(request_id), safe='-')}"


def _profile_fields(source: Optional[Mapping[str, Any]] = None) -> Dict[str, str]:
    from api.telegram_auth import identity_profile

    return identity_profile(source)


def user_display_name(source: Optional[Mapping[str, Any]] = None) -> str:
    profile = _profile_fields(source)
    return " ".join(part for part in (profile["first_name"], profile["last_name"]) if part)


def user_handle(source: Optional[Mapping[str, Any]] = None) -> str:
    username = _profile_fields(source)["username"]
    return f"@{username}" if username else ""


def user_card_line(telegram_id: int, source: Optional[Mapping[str, Any]] = None) -> str:
    name = user_display_name(source)
    handle = user_handle(source)
    if name and handle:
        return f"{name} ({handle}) · ID {int(telegram_id)}"
    if name:
        return f"{name} · ID {int(telegram_id)}"
    if handle:
        return f"{handle} · ID {int(telegram_id)}"
    return f"ID {int(telegram_id)}"


def support_message(telegram_id: int, fields: Mapping[str, Any]) -> str:
    screen = str(fields.get("screen") or "").strip() or "не указан"
    body = str(fields.get("body") or "").strip()
    request_id = fields.get("id") or fields.get("request_id") or ""
    lines = [
        "#поддержка",
        "Обращение из Mini App",
    ]
    if request_id:
        lines.append(f"🆕 Обращение {ticket_code(request_id)}")
    lines.extend([
        f"Пользователь: {user_card_line(telegram_id, fields)}",
        f"Экран: {screen}",
        "",
        body,
    ])
    if fields.get("screenshot_name"):
        lines.extend(["", f"Скриншот: {fields.get('screenshot_name')}"])
    text = "\n".join(lines)
    return text[:4000]


def _telegram_url(method: str) -> str:
    return f"https://api.telegram.org/bot{bot_token()}/{method}"


def _telegram_json(method: str, payload: Mapping[str, Any]) -> Dict[str, Any]:
    import httpx

    response = httpx.post(_telegram_url(method), json=dict(payload), timeout=20)
    data = {}
    try:
        data = response.json()
    except Exception:
        data = {}
    if response.status_code >= 400 or not data.get("ok", True):
        description = str((data or {}).get("description") or "telegram failed")
        raise RuntimeError(description)
    return data.get("result") if isinstance(data.get("result"), dict) else (data.get("result") or {})


def _largest_photo_id(photos: Any) -> Optional[str]:
    if not isinstance(photos, list) or not photos:
        return None
    best = None
    best_size = -1
    for item in photos:
        if not isinstance(item, dict):
            continue
        size = int(item.get("file_size") or 0) or (int(item.get("width") or 0) * int(item.get("height") or 0))
        file_id = item.get("file_id")
        if file_id and size >= best_size:
            best = str(file_id)
            best_size = size
    return best


def telegram_send_support(
    chat_id: int,
    text: str,
    photo: Optional[bytes] = None,
    filename: Optional[str] = None,
    mime: Optional[str] = None,
    *,
    thread_id: Optional[int] = None,
    reply_markup: Optional[Mapping[str, Any]] = None,
    send_text: bool = True,
) -> Dict[str, Any]:
    import httpx

    token = bot_token()
    result: Dict[str, Any] = {"message_id": None, "photo_message_id": None, "file_id": None, "mime_type": mime}
    try:
        if send_text:
            payload: Dict[str, Any] = {"chat_id": chat_id, "text": text}
            if thread_id:
                payload["message_thread_id"] = int(thread_id)
            if reply_markup:
                payload["reply_markup"] = dict(reply_markup)
            message = httpx.post(
                f"https://api.telegram.org/bot{token}/sendMessage",
                json=payload,
                timeout=20,
            )
            if message.status_code >= 400:
                raise RuntimeError("forward failed")
            body = message.json() if message.content else {}
            sent = body.get("result") if isinstance(body, dict) else {}
            if isinstance(sent, dict):
                result["message_id"] = sent.get("message_id")
        if photo:
            data = {"chat_id": str(chat_id)}
            if thread_id:
                data["message_thread_id"] = str(int(thread_id))
            is_pdf = str(mime or "").lower() == "application/pdf"
            method = "sendDocument" if is_pdf else "sendPhoto"
            field = "document" if is_pdf else "photo"
            default_name = "document.pdf" if is_pdf else "screenshot.jpg"
            posted = httpx.post(
                f"https://api.telegram.org/bot{token}/{method}",
                data=data,
                files={field: (filename or default_name, photo, mime or ("application/pdf" if is_pdf else "image/jpeg"))},
                timeout=20,
            )
            if posted.status_code >= 400:
                raise RuntimeError("forward failed")
            photo_body = posted.json() if posted.content else {}
            photo_sent = photo_body.get("result") if isinstance(photo_body, dict) else {}
            if isinstance(photo_sent, dict):
                result["photo_message_id"] = photo_sent.get("message_id")
                if is_pdf:
                    document = photo_sent.get("document") if isinstance(photo_sent.get("document"), dict) else {}
                    result["file_id"] = document.get("file_id")
                    result["mime_type"] = "application/pdf"
                else:
                    result["file_id"] = _largest_photo_id(photo_sent.get("photo"))
                    result["mime_type"] = mime or "image/jpeg"
    except Exception:
        raise RuntimeError("Не удалось переслать обращение.") from None
    return result


def telegram_create_topic(chat_id: int, title: str) -> int:
    result = _telegram_json("createForumTopic", {"chat_id": chat_id, "name": title[:128]})
    topic_id = int((result or {}).get("message_thread_id") or 0)
    if not topic_id:
        raise RuntimeError("topic missing")
    return topic_id


def telegram_reopen_topic(chat_id: int, topic_id: int) -> None:
    try:
        _telegram_json("reopenForumTopic", {"chat_id": chat_id, "message_thread_id": int(topic_id)})
    except RuntimeError as exc:
        if "TOPIC_NOT_MODIFIED" in str(exc).upper() or "not modified" in str(exc).lower():
            return
        raise


def telegram_close_topic(chat_id: int, topic_id: int) -> None:
    try:
        _telegram_json("closeForumTopic", {"chat_id": chat_id, "message_thread_id": int(topic_id)})
    except RuntimeError as exc:
        if "TOPIC_NOT_MODIFIED" in str(exc).upper() or "not modified" in str(exc).lower():
            return
        raise


def telegram_download_file(file_id: str) -> Tuple[bytes, str]:
    import httpx

    meta = _telegram_json("getFile", {"file_id": file_id})
    path = str((meta or {}).get("file_path") or "")
    if not path or ".." in path or path.startswith("/"):
        raise RuntimeError("file missing")
    token = bot_token()
    response = httpx.get(f"https://api.telegram.org/file/bot{token}/{path}", timeout=20)
    if response.status_code >= 400 or not response.content:
        raise RuntimeError("file missing")
    lower = path.lower()
    if lower.endswith(".pdf") or response.content.startswith(b"%PDF-"):
        mime = "application/pdf"
    elif lower.endswith(".png"):
        mime = "image/png"
    elif lower.endswith(".webp"):
        mime = "image/webp"
    else:
        mime = "image/jpeg"
    return response.content, mime


def close_keyboard(request_id: Any) -> Dict[str, Any]:
    return {
        "inline_keyboard": [[{"text": f"Закрыть {ticket_code(request_id)}", "callback_data": f"support_close:{request_id}"}]],
    }


def open_thread_keyboard(request_id: Any) -> Dict[str, Any]:
    return {
        "inline_keyboard": [[{
            "text": "Открыть переписку",
            "web_app": {"url": miniapp_support_url(request_id)},
        }]],
    }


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
    attachments = _support_attachments(fields)
    first = attachments[0] if attachments else None
    photo = first.get("bytes") if first else fields.get("screenshot_bytes_raw")
    try:
        sent = send(
            target,
            support_message(telegram_id, fields),
            photo if isinstance(photo, (bytes, bytearray)) else None,
            (first or {}).get("name") or fields.get("screenshot_name"),
            (first or {}).get("mime") or fields.get("screenshot_mime"),
        )
        extra = []
        if poster is None and len(attachments) > 1:
            extra = telegram_send_support_files(target, attachments[1:])
    except Exception as exc:
        logger.warning("support forward skipped: %s", exc)
        return {"forwarded": False, "reason": "failed"}
    payload = {"forwarded": True}
    if isinstance(sent, dict):
        payload.update({key: sent.get(key) for key in ("message_id", "photo_message_id", "file_id", "mime_type")})
        payload["files"] = [sent, *extra] if attachments else []
    return payload


def topic_title(telegram_id: int, source: Optional[Mapping[str, Any]] = None) -> str:
    name = user_display_name(source)
    handle = user_handle(source)
    if name and handle:
        title = f"{name} ({handle})"
    elif name:
        title = f"{name} · {int(telegram_id)}"
    elif handle:
        title = f"{handle} · {int(telegram_id)}"
    else:
        title = f"Пользователь · ID {int(telegram_id)}"
    return title[:128]


def is_legacy_topic_title(title: Any, telegram_id: int) -> bool:
    return str(title or "").strip() == f"Пользователь · ID {int(telegram_id)}"


def telegram_edit_topic(chat_id: int, topic_id: int, title: str) -> None:
    _telegram_json("editForumTopic", {
        "chat_id": chat_id,
        "message_thread_id": int(topic_id),
        "name": str(title or "")[:128],
    })


def telegram_delete_message(chat_id: int, message_id: int) -> None:
    _telegram_json("deleteMessage", {"chat_id": int(chat_id), "message_id": int(message_id)})


def _support_attachments(fields: Mapping[str, Any]) -> list:
    items = fields.get("attachments")
    if isinstance(items, list) and items:
        return [item for item in items if isinstance(item, Mapping)]
    raw = fields.get("screenshot_bytes_raw")
    if isinstance(raw, (bytes, bytearray)):
        return [{
            "bytes": raw,
            "name": fields.get("screenshot_name"),
            "mime": fields.get("screenshot_mime"),
        }]
    return []


def telegram_send_support_files(
    chat_id: int,
    attachments: list,
    *,
    thread_id: Optional[int] = None,
) -> list:
    sent_files = []
    for item in attachments:
        raw = item.get("bytes") or item.get("screenshot_bytes_raw")
        if not isinstance(raw, (bytes, bytearray)):
            continue
        sent = telegram_send_support(
            chat_id,
            "",
            raw,
            item.get("name") or item.get("screenshot_name"),
            item.get("mime") or item.get("screenshot_mime"),
            thread_id=thread_id,
            send_text=False,
        )
        sent_files.append(sent)
    return sent_files


async def ensure_user_topic(
    store: Any,
    telegram_id: int,
    identity: Optional[Mapping[str, Any]] = None,
) -> Optional[Dict[str, Any]]:
    group = support_group_id()
    if not group or not telegram_bot_token_configured():
        return None
    title = topic_title(telegram_id, identity)
    existing = await store.get_support_topic(telegram_id)
    if existing and int(existing.get("group_chat_id") or 0) == group and existing.get("topic_id"):
        try:
            telegram_reopen_topic(group, int(existing["topic_id"]))
        except Exception as exc:
            logger.warning("support topic reopen skipped: %s", exc)
        current_title = str(existing.get("topic_title") or "")
        named = bool(user_display_name(identity) or user_handle(identity))
        if named and is_legacy_topic_title(current_title, telegram_id) and title != current_title:
            try:
                telegram_edit_topic(group, int(existing["topic_id"]), title)
                existing = await store.save_support_topic(telegram_id, {
                    "group_chat_id": group,
                    "topic_id": int(existing["topic_id"]),
                    "topic_title": title,
                })
            except Exception as exc:
                logger.warning("support topic rename skipped: %s", exc)
        return existing
    topic_id = telegram_create_topic(group, title)
    return await store.save_support_topic(telegram_id, {
        "group_chat_id": group,
        "topic_id": topic_id,
        "topic_title": title,
    })


async def deliver_ticket_card(
    store: Any,
    telegram_id: int,
    request_row: Mapping[str, Any],
    fields: Mapping[str, Any],
    identity: Optional[Mapping[str, Any]] = None,
) -> Dict[str, Any]:
    configured = telegram_bot_token_configured()
    target = support_chat_id()
    if not configured or not target:
        return {"forwarded": False, "reason": "unconfigured"}
    thread_id = None
    group = support_group_id()
    profile = {**dict(fields), **_profile_fields(identity or fields)}
    try:
        if group:
            topic = await ensure_user_topic(store, telegram_id, identity or fields)
            if topic:
                thread_id = int(topic.get("topic_id") or 0) or None
                target = group
        attachments = _support_attachments(fields)
        first = attachments[0] if attachments else None
        sent = telegram_send_support(
            target,
            support_message(telegram_id, {**profile, "id": request_row.get("id")}),
            first.get("bytes") if first and isinstance(first.get("bytes"), (bytes, bytearray)) else None,
            (first or {}).get("name") or fields.get("screenshot_name"),
            (first or {}).get("mime") or fields.get("screenshot_mime"),
            thread_id=thread_id,
            reply_markup=close_keyboard(request_row.get("id")),
        )
        extra = telegram_send_support_files(target, attachments[1:], thread_id=thread_id) if len(attachments) > 1 else []
        files = [sent, *extra] if attachments else []
        return {"forwarded": True, **sent, "files": files, "thread_id": thread_id, "chat_id": target}
    except Exception as exc:
        logger.warning("support forward skipped: %s", exc)
        return {"forwarded": False, "reason": "failed"}


async def deliver_user_followup(
    store: Any,
    telegram_id: int,
    request_row: Mapping[str, Any],
    text: str,
    photo: Optional[bytes] = None,
    filename: Optional[str] = None,
    mime: Optional[str] = None,
    identity: Optional[Mapping[str, Any]] = None,
    attachments: Optional[list] = None,
) -> Dict[str, Any]:
    configured = telegram_bot_token_configured()
    target = support_chat_id()
    if not configured or not target:
        return {"forwarded": False, "reason": "unconfigured"}
    thread_id = None
    try:
        if support_group_id():
            topic = await ensure_user_topic(store, telegram_id, identity)
            if topic:
                thread_id = int(topic.get("topic_id") or 0) or None
                target = support_group_id()
        body = f"{ticket_code(request_row.get('id'))}\n{text}".strip()
        files = list(attachments or [])
        if not files and isinstance(photo, (bytes, bytearray)):
            files = [{"bytes": photo, "name": filename, "mime": mime}]
        first = files[0] if files else None
        sent = telegram_send_support(
            target,
            body[:4000] or ticket_code(request_row.get("id")),
            first.get("bytes") if first and isinstance(first.get("bytes"), (bytes, bytearray)) else None,
            (first or {}).get("name") or filename,
            (first or {}).get("mime") or mime,
            thread_id=thread_id,
        )
        extra = telegram_send_support_files(target, files[1:], thread_id=thread_id) if len(files) > 1 else []
        return {"forwarded": True, **sent, "files": [sent, *extra] if files else []}
    except Exception as exc:
        logger.warning("support followup skipped: %s", exc)
        return {"forwarded": False, "reason": "failed"}


async def notify_user_reply(telegram_id: int, request_id: Any, title: str = "") -> None:
    if not telegram_bot_token_configured():
        return
    label = str(title or "").strip()
    text = f"💬 Ответ поддержки · {label}" if label else "💬 Ответ поддержки по обращению"
    try:
        from database.miniapp_store import get_store

        store = get_store()
        topic = await store.get_support_topic(int(telegram_id))
        last_id = int((topic or {}).get("last_push_message_id") or 0)
        if last_id:
            try:
                telegram_delete_message(int(telegram_id), last_id)
            except Exception as exc:
                logger.warning("support previous push delete skipped: %s", exc)
        sent = telegram_send_support(
            int(telegram_id),
            text,
            reply_markup=open_thread_keyboard(request_id),
        )
        message_id = sent.get("message_id") if isinstance(sent, dict) else None
        saver = getattr(store, "save_support_push_id", None)
        if message_id and callable(saver):
            await saver(int(telegram_id), int(message_id))
    except Exception as exc:
        logger.warning("support user push skipped: %s", exc)


def notify_topic_reopened(chat_id: int, request_id: Any, thread_id: Optional[int] = None) -> None:
    if not telegram_bot_token_configured() or not chat_id:
        return
    try:
        telegram_send_support(
            int(chat_id),
            f"🔄 Пользователь возобновил обращение {ticket_code(request_id)}",
            thread_id=thread_id,
        )
    except Exception as exc:
        logger.warning("support reopen notice skipped: %s", exc)


def notify_topic_closed(chat_id: int, request_id: Any, thread_id: Optional[int] = None) -> None:
    if not telegram_bot_token_configured() or not chat_id:
        return
    try:
        telegram_send_support(
            int(chat_id),
            f"✓ Обращение {ticket_code(request_id)} закрыто",
            thread_id=thread_id,
        )
    except Exception as exc:
        logger.warning("support close notice skipped: %s", exc)


def parse_ticket_id(text: str) -> str:
    match = _TICKET_RE.search(text or "")
    if not match:
        return ""
    return match.group(1).strip()


def fact_check_source(text: str) -> bool:
    raw = _HTML_RE.sub(" ", text or "")
    return "#сверка" in raw or "#срочно" in raw


def parse_fact_decision(source_text: str, reply_text: str) -> Optional[Dict[str, str]]:
    if not fact_check_source(source_text):
        return None
    decision = (reply_text or "").strip()
    if not decision:
        return None
    plain = _HTML_RE.sub(" ", source_text or "")
    country = ""
    fact_ref = ""
    for tag, slug in _COUNTRY_TAGS.items():
        if tag in plain.lower() or tag in plain:
            country = slug
            break
    if not country:
        for token in re.findall(r"#([^\s#]+)", plain):
            label = f"#{token}".lower()
            if label in _SKIP_TAGS:
                continue
            country = _COUNTRY_TAGS.get(label, token)
            break
    ref_match = re.search(r"(?:факт|fact)[:\s#]*([A-Za-z0-9_.:-]{3,80})", plain, re.IGNORECASE)
    if ref_match:
        fact_ref = ref_match.group(1)
    return {"country": country, "fact_ref": fact_ref, "decision_text": decision[:4000]}
