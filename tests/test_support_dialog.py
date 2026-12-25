"""Two-way support dialog, topic reuse, IDOR guards and fact-check replies."""

import asyncio
import json
from pathlib import Path

from api.miniapp_http import dispatch
from config.settings import settings
from database.miniapp_store import FileMiniappStore, set_store


PNG_1X1 = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc\xf8\xcf\xc0"
    b"\x00\x00\x00\x03\x00\x01\x00\x05\xfe\xd4\xef\x00\x00\x00\x00IEND\xaeB`\x82"
)


def _headers(user_id=1001):
    return {"X-Telegram-Init-Data": f"dev:{user_id}"}


def _png_data_url():
    import base64

    return "data:image/png;base64," + base64.b64encode(PNG_1X1).decode("ascii")


def _store(tmp_path, monkeypatch):
    store = FileMiniappStore(tmp_path / "store.json")
    set_store(store)
    monkeypatch.setattr(settings, "MINIAPP_DEV_AUTH", True)
    return store


def test_support_dialog_migration_enables_rls_and_grants():
    root = Path(__file__).resolve().parents[1]
    migration = (root / "supabase" / "migrations" / "20261225_support_dialog_and_fact_decisions.sql").read_text(encoding="utf-8")
    mirror = (root / "database" / "migrations" / "018_support_dialog_and_fact_decisions.sql").read_text(encoding="utf-8")
    for text in (migration, mirror):
        assert "ADD COLUMN IF NOT EXISTS status" in text
        assert "CREATE TABLE IF NOT EXISTS public.support_user_topics" in text
        assert "CREATE TABLE IF NOT EXISTS public.miniapp_support_messages" in text
        assert "CREATE TABLE IF NOT EXISTS public.fact_check_decisions" in text
        assert "request_id UUID NOT NULL REFERENCES public.miniapp_support_requests(id)" in text
        assert text.count("ENABLE ROW LEVEL SECURITY") >= 4
        assert "GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.support_user_topics TO service_role" in text
        assert "GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.miniapp_support_messages TO service_role" in text
        assert "GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.fact_check_decisions TO service_role" in text
        assert "GRANT USAGE, SELECT ON SEQUENCE public.miniapp_support_messages_id_seq TO service_role" in text
        assert "TO anon" not in text
        assert "TO authenticated" not in text


def test_create_ticket_reuses_user_topic(tmp_path, monkeypatch):
    from api import support_delivery

    store = _store(tmp_path, monkeypatch)
    created = []

    def fake_create(chat_id, title):
        created.append((chat_id, title))
        return 77

    sent = []

    def fake_send(chat_id, text, photo=None, filename=None, mime=None, **kwargs):
        sent.append({"chat_id": chat_id, "text": text, "thread_id": kwargs.get("thread_id")})
        return {"message_id": 10, "file_id": "file-1" if photo else None, "mime_type": mime}

    monkeypatch.setattr(settings, "SUPPORT_GROUP_ID", -100123)
    monkeypatch.setattr(support_delivery, "telegram_bot_token_configured", lambda: True)
    monkeypatch.setattr(support_delivery, "telegram_create_topic", fake_create)
    monkeypatch.setattr(support_delivery, "telegram_reopen_topic", lambda *_args, **_kwargs: None)
    monkeypatch.setattr(support_delivery, "telegram_send_support", fake_send)

    status, first = dispatch("POST", "miniapp/support", json.dumps({
        "text": "первое обращение",
        "screen": "/home",
    }).encode(), _headers())
    assert status == 200, first
    status, second = dispatch("POST", "miniapp/support", json.dumps({
        "text": "повторное обращение",
        "screen": "/trip",
    }).encode(), _headers())
    assert status == 200, second
    assert len(created) == 1
    assert created[0][0] == -100123
    assert store.raw_support_topics()["1001"]["topic_id"] == 77
    assert [item["thread_id"] for item in sent] == [77, 77]
    assert first["support"]["id"]
    assert store.raw_support_messages()[0]["sender"] == "user"
    set_store(None)


def test_admin_topic_reply_writes_history_and_pushes_user(tmp_path, monkeypatch):
    from api import support_delivery
    from bot.handlers.support import record_admin_support_reply

    store = _store(tmp_path, monkeypatch)
    monkeypatch.setattr(settings, "ADMIN_TELEGRAM_ID", 424242)
    monkeypatch.setattr(settings, "SUPPORT_GROUP_ID", -100123)
    pushes = []

    from bot.handlers import support as support_handlers

    monkeypatch.setattr(support_handlers, "notify_user_reply", lambda telegram_id, request_id: pushes.append((telegram_id, request_id)))
    status, saved = dispatch("POST", "miniapp/support", json.dumps({
        "text": "нужна помощь",
        "screen": "/pay",
    }).encode(), _headers())
    assert status == 200, saved
    ticket_id = saved["support"]["id"]
    asyncio.run(store.save_support_topic(1001, {
        "group_chat_id": -100123,
        "topic_id": 77,
        "topic_title": "Пользователь · ID 1001",
    }))
    recorded = asyncio.run(record_admin_support_reply(
        admin_id=424242,
        chat_id=-100123,
        thread_id=77,
        text="Проверьте ещё раз",
        file_id="admin-photo",
        mime_type="image/jpeg",
        telegram_message_id=55,
    ))
    assert recorded
    messages = store.raw_support_messages()
    assert messages[-1]["sender"] == "admin"
    assert messages[-1]["text"] == "Проверьте ещё раз"
    assert messages[-1]["telegram_file_id"] == "admin-photo"
    assert store.raw_support()[-1]["status"] == "waiting_user"
    assert pushes == [(1001, ticket_id)]
    set_store(None)


def test_support_idor_is_blocked(tmp_path, monkeypatch):
    store = _store(tmp_path, monkeypatch)
    status, saved = dispatch("POST", "miniapp/support", json.dumps({
        "text": "секретное обращение",
        "screenshot_data_url": _png_data_url(),
        "screenshot_name": "shot.png",
    }).encode(), _headers(1001))
    assert status == 200, saved
    ticket_id = saved["support"]["id"]
    thread_status, thread = dispatch("GET", "miniapp/support-thread", b"", _headers(1001), {"id": ticket_id})
    assert thread_status == 200, thread
    message_id = thread["messages"][0]["id"]

    stolen_thread = dispatch("GET", "miniapp/support-thread", b"", _headers(1002), {"id": ticket_id})
    assert stolen_thread[0] == 404
    stolen_reply = dispatch("POST", "miniapp/support-reply", json.dumps({
        "id": ticket_id,
        "text": "чужой ответ",
    }).encode(), _headers(1002))
    assert stolen_reply[0] == 404
    stolen_close = dispatch("POST", "miniapp/support-close", json.dumps({
        "id": ticket_id,
    }).encode(), _headers(1002))
    assert stolen_close[0] == 404
    stolen_media = dispatch("GET", "miniapp/support-media", b"", _headers(1002), {"message_id": str(message_id)})
    assert stolen_media[0] == 404
    own_media = dispatch("GET", "miniapp/support-media", b"", _headers(1001), {"message_id": str(message_id)})
    assert own_media[0] == 200
    assert own_media[1]["_content_type"] == "image/png"
    assert own_media[1]["_binary"].startswith(b"\x89PNG")
    listed = dispatch("GET", "miniapp/support-list", b"", _headers(1002))
    assert listed[0] == 200
    assert listed[1]["tickets"] == []
    set_store(None)


def test_group_id_command_is_admin_only(monkeypatch):
    from bot.handlers.legal import cmd_group_id

    monkeypatch.setattr(settings, "ADMIN_TELEGRAM_ID", 424242)
    answers = []

    class Chat:
        id = -100555

    class User:
        def __init__(self, user_id):
            self.id = user_id

    class Msg:
        def __init__(self, user_id, thread=None):
            self.from_user = User(user_id)
            self.chat = Chat()
            self.message_thread_id = thread

        async def answer(self, text, **_kwargs):
            answers.append(text)

    asyncio.run(cmd_group_id(Msg(1001, 9)))
    assert answers[-1] == "Эта команда доступна только администраторам сервиса."
    asyncio.run(cmd_group_id(Msg(424242, 9)))
    assert "chat_id: -100555" in answers[-1]
    assert "message_thread_id: 9" in answers[-1]


def test_admin_fact_check_reply_is_saved(tmp_path, monkeypatch):
    from bot.handlers.support import record_fact_check_reply

    store = _store(tmp_path, monkeypatch)
    monkeypatch.setattr(settings, "ADMIN_TELEGRAM_ID", 424242)
    saved = asyncio.run(record_fact_check_reply(
        admin_id=424242,
        source_text="#сверка #китай\n<b>Китай · сверка</b>",
        reply_text="Оставить как есть, ссылка живая",
        chat_id=424242,
        message_id=12,
    ))
    assert saved
    row = store.raw_fact_decisions()[-1]
    assert row["country"] == "china"
    assert row["decision_text"] == "Оставить как есть, ссылка живая"
    assert row["admin_telegram_id"] == 424242
    denied = asyncio.run(record_fact_check_reply(
        admin_id=1001,
        source_text="#срочно #китай",
        reply_text="нельзя",
    ))
    assert denied is None
    set_store(None)


def test_support_reply_and_close_roundtrip(tmp_path, monkeypatch):
    store = _store(tmp_path, monkeypatch)
    status, saved = dispatch("POST", "miniapp/support", json.dumps({
        "text": "кнопка не работает",
    }).encode(), _headers())
    assert status == 200, saved
    ticket_id = saved["support"]["id"]
    reply_status, reply = dispatch("POST", "miniapp/support-reply", json.dumps({
        "id": ticket_id,
        "text": "всё ещё не работает",
    }).encode(), _headers())
    assert reply_status == 200, reply
    close_status, closed = dispatch("POST", "miniapp/support-close", json.dumps({
        "id": ticket_id,
    }).encode(), _headers())
    assert close_status == 200, closed
    assert closed["ticket"]["status"] == "closed"
    listed = dispatch("GET", "miniapp/support-list", b"", _headers())
    assert listed[1]["tickets"][0]["code"].startswith("#S-")
    set_store(None)
