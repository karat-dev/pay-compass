"""Two-way support dialog and owner replies to fact-check cards."""

from __future__ import annotations

import logging
from typing import Any, Dict, Optional

from aiogram import F, Router
from aiogram.dispatcher.event.bases import SkipHandler
from aiogram.types import CallbackQuery, Message

from api.support_delivery import (
    notify_topic_closed,
    notify_user_reply,
    parse_fact_decision,
    parse_ticket_id,
    support_chat_id,
    support_group_id,
    telegram_close_topic,
)
from database.miniapp_store import _now, get_store
from database.repositories.users import UserRepository

logger = logging.getLogger(__name__)
support_router = Router(name="support_dialog")


def _message_text(message: Message) -> str:
    return str(message.text or message.caption or "").strip()


def _largest_file_id(message: Message) -> Optional[str]:
    file_id, _mime = _admin_attachment(message)
    return file_id


def _admin_attachment(message: Message) -> tuple:
    photos = list(message.photo or [])
    if photos:
        best = max(photos, key=lambda item: int(getattr(item, "file_size", 0) or 0) or (int(item.width or 0) * int(item.height or 0)))
        return str(best.file_id), "image/jpeg"
    document = message.document
    if not document:
        return None, None
    mime = str(getattr(document, "mime_type", "") or "").lower()
    name = str(getattr(document, "file_name", "") or "").lower()
    if mime.startswith("image/"):
        return str(document.file_id), mime or "image/jpeg"
    if mime == "application/pdf" or name.endswith(".pdf"):
        return str(document.file_id), "application/pdf"
    return None, None


def group_id_reply(chat_id: int, thread_id: Optional[int] = None) -> str:
    lines = [f"chat_id: {chat_id}"]
    if thread_id:
        lines.append(f"message_thread_id: {thread_id}")
    return "\n".join(lines)


def topic_thread_id(message: Message) -> Optional[int]:
    candidates = [getattr(message, "message_thread_id", None)]
    reply = getattr(message, "reply_to_message", None)
    if reply is not None:
        candidates.append(getattr(reply, "message_thread_id", None))
    for candidate in candidates:
        try:
            value = int(candidate or 0)
        except (TypeError, ValueError):
            value = 0
        if value:
            return value
    return None


def is_support_group_topic(message: Message) -> bool:
    group = support_group_id()
    if not group or not message.chat:
        return False
    try:
        if int(message.chat.id) != int(group):
            return False
    except (TypeError, ValueError):
        return False
    return bool(topic_thread_id(message))


def is_forum_service_reply(message: Message) -> bool:
    reply = getattr(message, "reply_to_message", None)
    if reply is None:
        return False
    if getattr(reply, "forum_topic_created", None):
        return True
    text = str(getattr(reply, "text", None) or getattr(reply, "caption", None) or "").strip()
    return (not text) and bool(getattr(message, "is_topic_message", False) or topic_thread_id(message))


async def record_group_topic_admin_message(message: Message) -> bool:
    user_id = message.from_user.id if message.from_user else 0
    if not UserRepository.is_admin(user_id) or not is_support_group_topic(message):
        return False
    text = _message_text(message)
    file_id, mime_type = _admin_attachment(message)
    if not text and not file_id:
        return False
    recorded = await record_admin_support_reply(
        admin_id=user_id,
        chat_id=int(message.chat.id),
        thread_id=topic_thread_id(message),
        text=text,
        file_id=file_id,
        mime_type=mime_type,
        telegram_message_id=message.message_id,
    )
    return bool(recorded)


async def record_admin_support_reply(
    *,
    admin_id: int,
    chat_id: int,
    thread_id: Optional[int],
    text: str,
    file_id: Optional[str] = None,
    mime_type: Optional[str] = None,
    telegram_message_id: Optional[int] = None,
    reply_to_text: str = "",
) -> Optional[Dict[str, Any]]:
    if not UserRepository.is_admin(admin_id):
        return None
    store = get_store()
    ticket = None
    group = support_group_id()
    if group and int(chat_id) == int(group) and thread_id:
        topic = await store.get_support_topic_by_thread(int(chat_id), int(thread_id))
        if not topic:
            return None
        ticket = await store.latest_support_request(int(topic["telegram_id"]))
    else:
        ticket_id = parse_ticket_id(reply_to_text)
        if ticket_id:
            ticket = await store.get_support_request(ticket_id)
        if ticket is None and int(chat_id) == int(support_chat_id() or 0):
            return None
    if not ticket:
        return None
    owner_id = int(ticket["telegram_id"])
    saved = await store.add_support_message(owner_id, {
        "request_id": ticket["id"],
        "sender": "admin",
        "text": text or "",
        "telegram_file_id": file_id,
        "mime_type": mime_type,
        "telegram_message_id": telegram_message_id,
    })
    await store.update_support_request(str(ticket["id"]), {"status": "waiting_user"})
    title = ""
    labeled = getattr(store, "labeled_support_request", None)
    if callable(labeled):
        public = await labeled(owner_id, str(ticket["id"]))
        title = str((public or {}).get("label") or (public or {}).get("title") or "")
    await notify_user_reply(owner_id, ticket["id"], title)
    return {"ticket": ticket, "message": saved}


async def record_user_bot_reply(
    *,
    user_id: int,
    text: str,
    reply_to_text: str,
    file_id: Optional[str] = None,
    mime_type: Optional[str] = None,
    telegram_message_id: Optional[int] = None,
) -> Optional[Dict[str, Any]]:
    ticket_id = parse_ticket_id(reply_to_text)
    if not ticket_id:
        return None
    store = get_store()
    ticket = await store.get_support_request(ticket_id)
    if not ticket or int(ticket.get("telegram_id") or 0) != int(user_id):
        return None
    if (ticket.get("status") or "open") == "closed":
        return None
    saved = await store.add_support_message(user_id, {
        "request_id": ticket["id"],
        "sender": "user",
        "text": text or "",
        "telegram_file_id": file_id,
        "mime_type": mime_type,
        "telegram_message_id": telegram_message_id,
    })
    await store.update_support_request(str(ticket["id"]), {"status": "open", "closed_at": None})
    from api.support_delivery import deliver_user_followup

    await deliver_user_followup(store, user_id, ticket, text or "")
    return {"ticket": ticket, "message": saved}


async def close_ticket_as_admin(admin_id: int, request_id: str) -> Optional[Dict[str, Any]]:
    if not UserRepository.is_admin(admin_id):
        return None
    store = get_store()
    ticket = await store.get_support_request(request_id)
    if not ticket:
        return None
    request_id = str(ticket["id"])
    closed = await store.update_support_request(request_id, {"status": "closed", "closed_at": _now()})
    owner_id = int(ticket["telegram_id"])
    topic = await store.get_support_topic(owner_id)
    group = support_group_id()
    thread_id = int(topic["topic_id"]) if topic and group else None
    chat_id = group or support_chat_id()
    notify_topic_closed(chat_id, request_id, thread_id)
    if group and thread_id:
        try:
            telegram_close_topic(group, thread_id)
        except Exception as exc:
            logger.warning("support topic close skipped: %s", exc)
    return closed or ticket


async def record_fact_check_reply(
    *,
    admin_id: int,
    source_text: str,
    reply_text: str,
    chat_id: Optional[int] = None,
    message_id: Optional[int] = None,
) -> Optional[Dict[str, Any]]:
    if not UserRepository.is_admin(admin_id):
        return None
    parsed = parse_fact_decision(source_text, reply_text)
    if not parsed:
        return None
    store = get_store()
    return await store.add_fact_check_decision({
        **parsed,
        "admin_telegram_id": admin_id,
        "source_chat_id": chat_id,
        "source_message_id": message_id,
    })


@support_router.callback_query(F.data.startswith("support_close:"))
async def handle_support_close(callback: CallbackQuery):
    user_id = callback.from_user.id if callback.from_user else 0
    request_id = str(callback.data or "").split(":", 1)[-1]
    closed = await close_ticket_as_admin(user_id, request_id)
    if not closed:
        await callback.answer("Недостаточно прав.", show_alert=True)
        return
    await callback.answer("Закрыто")
    if callback.message:
        try:
            await callback.message.edit_reply_markup(reply_markup=None)
        except Exception as exc:
            logger.warning("support close button cleanup skipped: %s", exc)


@support_router.message(F.reply_to_message)
async def handle_reply_message(message: Message):
    user_id = message.from_user.id if message.from_user else 0
    source = message.reply_to_message
    source_text = ""
    if source:
        source_text = str(source.text or source.caption or "")
    text = _message_text(message)
    file_id, mime_type = _admin_attachment(message)
    if UserRepository.is_admin(user_id):
        decided = await record_fact_check_reply(
            admin_id=user_id,
            source_text=source_text,
            reply_text=text,
            chat_id=message.chat.id if message.chat else None,
            message_id=source.message_id if source else None,
        )
        if decided:
            await message.answer(f"✓ Решение по сверке записано (#{decided.get('id')})")
            return
        if is_support_group_topic(message):
            if await record_group_topic_admin_message(message):
                return
        elif parse_ticket_id(source_text):
            recorded = await record_admin_support_reply(
                admin_id=user_id,
                chat_id=message.chat.id if message.chat else 0,
                thread_id=topic_thread_id(message),
                text=text,
                file_id=file_id,
                mime_type=mime_type,
                telegram_message_id=message.message_id,
                reply_to_text=source_text,
            )
            if recorded:
                return
    recorded_user = await record_user_bot_reply(
        user_id=user_id,
        text=text,
        reply_to_text=source_text,
        file_id=file_id,
        mime_type=mime_type,
        telegram_message_id=message.message_id,
    )
    if recorded_user:
        await message.answer("Сообщение передано в поддержку.")
        return
    raise SkipHandler()


@support_router.message(F.chat.type.in_({"group", "supergroup"}))
async def handle_group_topic_message(message: Message):
    user_id = message.from_user.id if message.from_user else 0
    if not UserRepository.is_admin(user_id):
        raise SkipHandler()
    group = support_group_id()
    if not group or not message.chat or int(message.chat.id) != int(group):
        raise SkipHandler()
    thread_id = topic_thread_id(message)
    if not thread_id:
        raise SkipHandler()
    if message.reply_to_message and not is_forum_service_reply(message):
        raise SkipHandler()
    recorded = await record_group_topic_admin_message(message)
    if not recorded:
        return
