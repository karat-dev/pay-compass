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

    async def fake_notify(telegram_id, request_id, title=""):
        pushes.append((telegram_id, request_id, title))

    monkeypatch.setattr(support_handlers, "notify_user_reply", fake_notify)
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
    listed = dispatch("GET", "miniapp/support-list", b"", _headers())
    ticket = listed[1]["tickets"][0]
    assert ticket["last_admin_message_at"]
    assert ticket["last_admin_message_id"] == messages[-1]["id"]
    assert pushes[0][0] == 1001
    assert pushes[0][1] == ticket_id
    assert str(pushes[0][2]).startswith("Обращение #")
    assert ticket_id not in str(pushes[0][2])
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
    ticket = listed[1]["tickets"][0]
    assert ticket["code"].startswith("#S-")
    assert ticket["label"].startswith("Обращение #")
    assert ticket["title"] == ticket["label"]
    assert ticket["number"] == 1
    assert ticket_id not in ticket["label"]
    set_store(None)


def test_short_ticket_code_and_human_label(tmp_path, monkeypatch):
    from api.support_delivery import close_keyboard, parse_ticket_id, ticket_code
    from database.miniapp_store import support_ticket_code

    store = _store(tmp_path, monkeypatch)
    first_id = "38d20400-d516-4d9e-b98d-f7a6cab1d7ce"
    second_id = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee"
    asyncio.run(store.add_support_request(1001, {
        "id": first_id,
        "body": "первое",
        "created_at": "2026-12-25T22:30:00+00:00",
    }))
    asyncio.run(store.add_support_request(1001, {
        "id": second_id,
        "body": "второе",
        "created_at": "2026-12-26T08:00:00+00:00",
    }))
    assert ticket_code(first_id) == "#S-38D204"
    assert support_ticket_code(first_id) == "#S-38D204"
    assert parse_ticket_id("ответ на #S-38D204") == "38D204"
    assert parse_ticket_id(f"карточка #S-{first_id}") == first_id
    keyboard = close_keyboard(first_id)
    button = keyboard["inline_keyboard"][0][0]
    assert button["text"] == "Закрыть #S-38D204"
    assert button["callback_data"] == f"support_close:{first_id}"
    assert len(button["callback_data"].encode("utf-8")) <= 64
    found = asyncio.run(store.get_support_request("38D204"))
    assert found and found["id"] == first_id
    listed = dispatch("GET", "miniapp/support-list", b"", _headers())
    labels = {item["id"]: item for item in listed[1]["tickets"]}
    assert labels[first_id]["number"] == 1
    assert labels[first_id]["label"] == "Обращение #1 · 26.12.2026"
    assert labels[second_id]["number"] == 2
    assert labels[second_id]["label"] == "Обращение #2 · 26.12.2026"
    assert first_id not in labels[first_id]["label"]
    thread = dispatch("GET", "miniapp/support-thread", b"", _headers(), {"id": first_id})
    assert thread[0] == 200
    assert thread[1]["ticket"]["label"] == "Обращение #1 · 26.12.2026"
    assert thread[1]["ticket"]["title"] == thread[1]["ticket"]["label"]
    set_store(None)


def test_admin_topic_service_reply_records_text_and_photo(tmp_path, monkeypatch):
    from bot.handlers.support import handle_group_topic_message, handle_reply_message

    store = _store(tmp_path, monkeypatch)
    monkeypatch.setattr(settings, "ADMIN_TELEGRAM_ID", 424242)
    monkeypatch.setattr(settings, "SUPPORT_GROUP_ID", -100123)
    from bot.handlers import support as support_handlers

    async def _noop_notify(*_args, **_kwargs):
        return None

    monkeypatch.setattr(support_handlers, "notify_user_reply", _noop_notify)
    status, saved = dispatch("POST", "miniapp/support", json.dumps({
        "text": "нужна помощь",
        "screen": "/pay",
    }).encode(), _headers())
    assert status == 200, saved
    asyncio.run(store.save_support_topic(1001, {
        "group_chat_id": -100123,
        "topic_id": 77,
        "topic_title": "Пользователь · ID 1001",
    }))

    class User:
        def __init__(self, user_id):
            self.id = user_id

    class Chat:
        id = -100123
        type = "supergroup"

    class ServiceReply:
        text = None
        caption = None
        message_id = 1
        message_thread_id = 77
        forum_topic_created = object()

    class Photo:
        file_id = "admin-photo"
        file_size = 1200
        width = 40
        height = 40

    class Msg:
        def __init__(self, text="", photo=None, reply=None, thread=77):
            self.from_user = User(424242)
            self.chat = Chat()
            self.text = text
            self.caption = None
            self.photo = photo or []
            self.document = None
            self.reply_to_message = reply
            self.message_thread_id = thread
            self.is_topic_message = True
            self.message_id = 90

        async def answer(self, *_args, **_kwargs):
            return None

    asyncio.run(handle_reply_message(Msg(text="Проверьте ещё раз", reply=ServiceReply())))
    asyncio.run(handle_reply_message(Msg(photo=[Photo()], reply=ServiceReply())))
    asyncio.run(handle_group_topic_message(Msg(text="обычный пост в топике")))
    explicit = ServiceReply()
    explicit.forum_topic_created = None
    explicit.text = "карточка"
    asyncio.run(handle_reply_message(Msg(text="явный реплай", reply=explicit)))
    admin_messages = [row for row in store.raw_support_messages() if row.get("sender") == "admin"]
    texts = [row.get("text") for row in admin_messages]
    assert "Проверьте ещё раз" in texts
    assert "обычный пост в топике" in texts
    assert "явный реплай" in texts
    assert any(row.get("telegram_file_id") == "admin-photo" for row in admin_messages)
    set_store(None)


def test_support_media_cache_control_header(tmp_path, monkeypatch):
    import threading
    import urllib.request
    from http.server import ThreadingHTTPServer

    from api.index import handler

    store = _store(tmp_path, monkeypatch)
    status, saved = dispatch("POST", "miniapp/support", json.dumps({
        "text": "скриншот",
        "screenshot_data_url": _png_data_url(),
        "screenshot_name": "shot.png",
    }).encode(), _headers())
    assert status == 200, saved
    ticket_id = saved["support"]["id"]
    thread = dispatch("GET", "miniapp/support-thread", b"", _headers(), {"id": ticket_id})
    message_id = thread[1]["messages"][0]["id"]
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    worker = threading.Thread(target=server.serve_forever, daemon=True)
    worker.start()
    try:
        request = urllib.request.Request(
            f"http://127.0.0.1:{server.server_address[1]}/api/miniapp/support-media?message_id={message_id}",
            headers=_headers(),
        )
        with urllib.request.urlopen(request, timeout=10) as response:
            cache = response.headers.get("Cache-Control")
            body = response.read()
        assert cache == "private, max-age=3600"
        assert body.startswith(b"\x89PNG")
    finally:
        server.shutdown()
        server.server_close()
    set_store(None)


def _signed_headers(user):
    import time

    from api.telegram_auth import sign_init_data
    from config.settings import bot_token

    fields = {
        "auth_date": str(int(time.time())),
        "user": json.dumps(user, ensure_ascii=False),
    }
    return {"X-Telegram-Init-Data": sign_init_data(fields, bot_token())}


def test_support_identity_sanitizes_name_and_username():
    from api.telegram_auth import validate_init_data
    from config.settings import bot_token

    raw = _signed_headers({
        "id": 1001,
        "first_name": "  Анна   ",
        "last_name": "  Иванова  ",
        "username": " @anna_pay ",
    })["X-Telegram-Init-Data"]
    identity = validate_init_data(raw, bot_token=bot_token(), dev_auth=True)
    assert identity["first_name"] == "Анна"
    assert identity["last_name"] == "Иванова"
    assert identity["username"] == "anna_pay"


def test_support_card_and_topic_titles_use_name_and_username():
    from api.support_delivery import support_message, topic_title, user_card_line

    both = {"first_name": "Анна", "last_name": "Иванова", "username": "anna_pay"}
    name_only = {"first_name": "Анна", "last_name": "Иванова"}
    user_only = {"username": "@anna_pay"}
    assert user_card_line(1001, both) == "Анна Иванова (@anna_pay) · ID 1001"
    assert user_card_line(1001, name_only) == "Анна Иванова · ID 1001"
    assert user_card_line(1001, user_only) == "@anna_pay · ID 1001"
    assert user_card_line(1001, {}) == "ID 1001"
    assert "Пользователь: Анна Иванова (@anna_pay) · ID 1001" in support_message(1001, {**both, "body": "текст", "screen": "/home"})
    assert topic_title(1001, both) == "Анна Иванова (@anna_pay)"
    assert topic_title(1001, name_only) == "Анна Иванова · 1001"
    assert topic_title(1001, user_only) == "@anna_pay · 1001"
    assert topic_title(1001, {}) == "Пользователь · ID 1001"
    long_name = {"first_name": "А" * 80, "last_name": "Б" * 80, "username": "anna_pay"}
    assert len(topic_title(1001, long_name)) == 128


def test_signed_support_ticket_shows_name_on_card_and_topic(tmp_path, monkeypatch):
    from api import support_delivery

    store = _store(tmp_path, monkeypatch)
    created = []
    sent = []

    def fake_create(chat_id, title):
        created.append(title)
        return 77

    def fake_send(chat_id, text, photo=None, filename=None, mime=None, **kwargs):
        sent.append(text)
        return {"message_id": 10, "file_id": None, "mime_type": mime}

    monkeypatch.setattr(settings, "SUPPORT_GROUP_ID", -100123)
    monkeypatch.setattr(support_delivery, "telegram_bot_token_configured", lambda: True)
    monkeypatch.setattr(support_delivery, "telegram_create_topic", fake_create)
    monkeypatch.setattr(support_delivery, "telegram_reopen_topic", lambda *_args, **_kwargs: None)
    monkeypatch.setattr(support_delivery, "telegram_send_support", fake_send)

    status, saved = dispatch("POST", "miniapp/support", json.dumps({
        "text": "нужна помощь",
        "screen": "/home",
    }).encode(), _signed_headers({
        "id": 1001,
        "first_name": "Анна",
        "last_name": "Иванова",
        "username": "anna_pay",
    }))
    assert status == 200, saved
    assert created == ["Анна Иванова (@anna_pay)"]
    assert "Пользователь: Анна Иванова (@anna_pay) · ID 1001" in sent[0]
    assert store.raw_support_topics()["1001"]["topic_title"] == "Анна Иванова (@anna_pay)"
    set_store(None)


def test_legacy_support_topic_is_renamed_when_name_arrives(tmp_path, monkeypatch):
    from api import support_delivery

    store = _store(tmp_path, monkeypatch)
    edited = []
    sent = []

    def fake_edit(chat_id, topic_id, title):
        edited.append((chat_id, topic_id, title))

    def fake_send(chat_id, text, photo=None, filename=None, mime=None, **kwargs):
        sent.append(text)
        return {"message_id": 11, "file_id": None, "mime_type": mime}

    monkeypatch.setattr(settings, "SUPPORT_GROUP_ID", -100123)
    monkeypatch.setattr(support_delivery, "telegram_bot_token_configured", lambda: True)
    monkeypatch.setattr(support_delivery, "telegram_create_topic", lambda *_args, **_kwargs: 77)
    monkeypatch.setattr(support_delivery, "telegram_reopen_topic", lambda *_args, **_kwargs: None)
    monkeypatch.setattr(support_delivery, "telegram_edit_topic", fake_edit)
    monkeypatch.setattr(support_delivery, "telegram_send_support", fake_send)

    asyncio.run(store.save_support_topic(1001, {
        "group_chat_id": -100123,
        "topic_id": 77,
        "topic_title": "Пользователь · ID 1001",
    }))
    status, saved = dispatch("POST", "miniapp/support", json.dumps({
        "text": "повтор с именем",
        "screen": "/trip",
    }).encode(), _signed_headers({
        "id": 1001,
        "first_name": "Анна",
        "username": "anna_pay",
    }))
    assert status == 200, saved
    assert edited == [(-100123, 77, "Анна (@anna_pay)")]
    assert store.raw_support_topics()["1001"]["topic_title"] == "Анна (@anna_pay)"
    assert "Пользователь: Анна (@anna_pay) · ID 1001" in sent[0]
    set_store(None)


def test_topic_rename_failure_does_not_block_delivery(tmp_path, monkeypatch):
    from api import support_delivery

    store = _store(tmp_path, monkeypatch)
    sent = []

    def boom(*_args, **_kwargs):
        raise RuntimeError("edit failed")

    def fake_send(chat_id, text, photo=None, filename=None, mime=None, **kwargs):
        sent.append(text)
        return {"message_id": 12, "file_id": None, "mime_type": mime}

    monkeypatch.setattr(settings, "SUPPORT_GROUP_ID", -100123)
    monkeypatch.setattr(support_delivery, "telegram_bot_token_configured", lambda: True)
    monkeypatch.setattr(support_delivery, "telegram_reopen_topic", lambda *_args, **_kwargs: None)
    monkeypatch.setattr(support_delivery, "telegram_edit_topic", boom)
    monkeypatch.setattr(support_delivery, "telegram_send_support", fake_send)

    asyncio.run(store.save_support_topic(1001, {
        "group_chat_id": -100123,
        "topic_id": 77,
        "topic_title": "Пользователь · ID 1001",
    }))
    status, saved = dispatch("POST", "miniapp/support", json.dumps({
        "text": "доставка важнее переименования",
        "screen": "/home",
    }).encode(), _signed_headers({
        "id": 1001,
        "first_name": "Анна",
        "username": "anna_pay",
    }))
    assert status == 200, saved
    assert sent
    assert "Пользователь: Анна (@anna_pay) · ID 1001" in sent[0]
    assert store.raw_support_topics()["1001"]["topic_title"] == "Пользователь · ID 1001"
    set_store(None)


PDF_BYTES = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n"


def _pdf_data_url(raw=None):
    import base64

    return "data:application/pdf;base64," + base64.b64encode(raw or PDF_BYTES).decode("ascii")


def test_last_push_migration_is_idempotent():
    root = Path(__file__).resolve().parents[1]
    migration = (root / "supabase" / "migrations" / "20261226_support_last_push_message_id.sql").read_text(encoding="utf-8")
    mirror = (root / "database" / "migrations" / "019_support_last_push_message_id.sql").read_text(encoding="utf-8")
    for text in (migration, mirror):
        assert "ADD COLUMN IF NOT EXISTS last_push_message_id BIGINT" in text
        assert "CREATE TABLE" not in text


def test_admin_close_sends_one_topic_notice(tmp_path, monkeypatch):
    from api import support_delivery
    from bot.handlers.support import handle_support_close

    store = _store(tmp_path, monkeypatch)
    monkeypatch.setattr(settings, "ADMIN_TELEGRAM_ID", 424242)
    monkeypatch.setattr(settings, "SUPPORT_GROUP_ID", -100123)
    notices = []

    def fake_closed(chat_id, request_id, thread_id=None):
        notices.append((chat_id, request_id, thread_id))

    monkeypatch.setattr(support_delivery, "notify_topic_closed", fake_closed)
    monkeypatch.setattr("bot.handlers.support.notify_topic_closed", fake_closed)
    monkeypatch.setattr(support_delivery, "telegram_close_topic", lambda *_args, **_kwargs: None)
    monkeypatch.setattr("bot.handlers.support.telegram_close_topic", lambda *_args, **_kwargs: None)
    status, saved = dispatch("POST", "miniapp/support", json.dumps({
        "text": "закройте пожалуйста",
    }).encode(), _headers())
    assert status == 200, saved
    ticket_id = saved["support"]["id"]
    asyncio.run(store.save_support_topic(1001, {
        "group_chat_id": -100123,
        "topic_id": 77,
        "topic_title": "Пользователь · ID 1001",
    }))

    answers = []
    edits = []

    class User:
        id = 424242

    class Msg:
        async def answer(self, text, **_kwargs):
            answers.append(text)

        async def edit_reply_markup(self, reply_markup=None):
            edits.append(reply_markup)

    class Callback:
        from_user = User()
        data = f"support_close:{ticket_id}"
        message = Msg()

        async def answer(self, *_args, **_kwargs):
            return None

    asyncio.run(handle_support_close(Callback()))
    assert len(notices) == 1
    assert answers == []
    assert edits == [None]
    assert store.raw_support()[-1]["status"] == "closed"
    set_store(None)


def test_support_reopen_roundtrip_and_idor(tmp_path, monkeypatch):
    from api import support_delivery

    store = _store(tmp_path, monkeypatch)
    notices = []
    reopened = []

    monkeypatch.setattr(settings, "SUPPORT_GROUP_ID", -100123)
    monkeypatch.setattr(support_delivery, "telegram_bot_token_configured", lambda: True)
    monkeypatch.setattr(support_delivery, "telegram_reopen_topic", lambda chat_id, topic_id: reopened.append((chat_id, topic_id)))
    monkeypatch.setattr(support_delivery, "notify_topic_reopened", lambda chat_id, request_id, thread_id=None: notices.append((chat_id, request_id, thread_id)))
    status, saved = dispatch("POST", "miniapp/support", json.dumps({
        "text": "нужна помощь",
    }).encode(), _headers())
    assert status == 200, saved
    ticket_id = saved["support"]["id"]
    asyncio.run(store.save_support_topic(1001, {
        "group_chat_id": -100123,
        "topic_id": 77,
        "topic_title": "Пользователь · ID 1001",
    }))
    close_status, closed = dispatch("POST", "miniapp/support-close", json.dumps({
        "id": ticket_id,
    }).encode(), _headers())
    assert close_status == 200, closed
    stolen = dispatch("POST", "miniapp/support-reopen", json.dumps({
        "id": ticket_id,
    }).encode(), _headers(1002))
    assert stolen[0] == 404
    reopen_status, opened = dispatch("POST", "miniapp/support-reopen", json.dumps({
        "id": ticket_id,
    }).encode(), _headers())
    assert reopen_status == 200, opened
    assert opened["ticket"]["status"] == "open"
    assert store.raw_support()[-1]["status"] == "open"
    assert store.raw_support()[-1].get("closed_at") in (None, "")
    assert reopened == [(-100123, 77)]
    assert notices and notices[0][2] == 77
    reply_status, reply = dispatch("POST", "miniapp/support-reply", json.dumps({
        "id": ticket_id,
        "text": "ещё вопрос",
    }).encode(), _headers())
    assert reply_status == 200, reply
    set_store(None)


def test_support_accepts_four_files_and_rejects_fake_pdf(tmp_path, monkeypatch):
    store = _store(tmp_path, monkeypatch)
    png = _png_data_url()
    status, saved = dispatch("POST", "miniapp/support", json.dumps({
        "text": "четыре файла",
        "attachments": [
            {"data_url": png, "name": "a.png"},
            {"data_url": png, "name": "b.png"},
            {"data_url": png, "name": "c.png"},
            {"data_url": _pdf_data_url(), "name": "doc.pdf"},
        ],
    }).encode(), _headers())
    assert status == 200, saved
    messages = store.raw_support_messages()
    assert len(messages) == 4
    assert messages[-1]["mime_type"] == "application/pdf"
    too_many = dispatch("POST", "miniapp/support", json.dumps({
        "text": "пять файлов",
        "attachments": [{"data_url": png, "name": f"{index}.png"} for index in range(5)],
    }).encode(), _headers())
    assert too_many[0] == 400
    fake = dispatch("POST", "miniapp/support", json.dumps({
        "text": "фейковый pdf",
        "attachments": [{"data_url": _pdf_data_url(b"not-a-pdf"), "name": "fake.pdf"}],
    }).encode(), _headers())
    assert fake[0] == 400
    ticket_id = saved["support"]["id"]
    thread = dispatch("GET", "miniapp/support-thread", b"", _headers(), {"id": ticket_id})
    pdf_id = thread[1]["messages"][-1]["id"]
    media = dispatch("GET", "miniapp/support-media", b"", _headers(), {"message_id": str(pdf_id)})
    assert media[0] == 200
    assert media[1]["_content_type"] == "application/pdf"
    assert media[1]["_binary"].startswith(b"%PDF-")
    assert media[1]["_headers"]["Content-Disposition"] == 'attachment; filename="document.pdf"'
    assert media[1]["_headers"]["X-Content-Type-Options"] == "nosniff"
    set_store(None)


def test_admin_pdf_document_is_saved(tmp_path, monkeypatch):
    from bot.handlers.support import record_group_topic_admin_message

    store = _store(tmp_path, monkeypatch)
    monkeypatch.setattr(settings, "ADMIN_TELEGRAM_ID", 424242)
    monkeypatch.setattr(settings, "SUPPORT_GROUP_ID", -100123)
    from bot.handlers import support as support_handlers

    async def _noop_notify(*_args, **_kwargs):
        return None

    monkeypatch.setattr(support_handlers, "notify_user_reply", _noop_notify)
    status, saved = dispatch("POST", "miniapp/support", json.dumps({
        "text": "нужен pdf",
    }).encode(), _headers())
    assert status == 200, saved
    asyncio.run(store.save_support_topic(1001, {
        "group_chat_id": -100123,
        "topic_id": 77,
        "topic_title": "Пользователь · ID 1001",
    }))

    class User:
        id = 424242

    class Chat:
        id = -100123
        type = "supergroup"

    class Document:
        file_id = "admin-pdf"
        mime_type = "application/pdf"
        file_name = "scan.pdf"

    class Msg:
        from_user = User()
        chat = Chat()
        text = None
        caption = None
        photo = []
        document = Document()
        reply_to_message = None
        message_thread_id = 77
        is_topic_message = True
        message_id = 91

    assert asyncio.run(record_group_topic_admin_message(Msg()))
    last = [row for row in store.raw_support_messages() if row.get("sender") == "admin"][-1]
    assert last["telegram_file_id"] == "admin-pdf"
    assert last["mime_type"] == "application/pdf"
    set_store(None)


def test_notify_user_reply_replaces_previous_push(tmp_path, monkeypatch):
    from api import support_delivery

    store = _store(tmp_path, monkeypatch)
    asyncio.run(store.save_support_topic(1001, {
        "group_chat_id": -100123,
        "topic_id": 77,
        "topic_title": "Пользователь · ID 1001",
        "last_push_message_id": 15,
    }))
    deleted = []
    sent = []

    def fake_delete(chat_id, message_id):
        deleted.append((chat_id, message_id))

    def fake_send(chat_id, text, photo=None, filename=None, mime=None, **kwargs):
        sent.append({"chat_id": chat_id, "text": text, "markup": kwargs.get("reply_markup")})
        return {"message_id": 88}

    monkeypatch.setattr(support_delivery, "telegram_bot_token_configured", lambda: True)
    monkeypatch.setattr(support_delivery, "telegram_delete_message", fake_delete)
    monkeypatch.setattr(support_delivery, "telegram_send_support", fake_send)
    asyncio.run(support_delivery.notify_user_reply(1001, "ticket-1", "Обращение #1 · 26.12.2026"))
    assert deleted == [(1001, 15)]
    assert sent and sent[0]["chat_id"] == 1001
    assert store.raw_support_topics()["1001"]["last_push_message_id"] == 88
    set_store(None)
