"""Stateless PDF delivery: initData is checked, the file is not stored."""

import base64
import json
import time

from api.memo_delivery import handle_memo
from api.miniapp_http import dispatch
from api.telegram_auth import sign_init_data
from config.settings import settings

PDF = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n"
TOKEN = "123456789:AAFakeTokenForMemoDelivery"


def _body():
    return json.dumps({"pdf": base64.b64encode(PDF).decode("ascii"), "passport": "4510"}).encode()


def _signed_headers():
    raw = sign_init_data(
        {
            "auth_date": str(int(time.time())),
            "user": json.dumps({"id": 4242, "first_name": "Ann"}, separators=(",", ":")),
        },
        TOKEN,
    )
    return {"X-Telegram-Init-Data": raw}


def test_memo_route_rejects_a_bad_session(monkeypatch):
    monkeypatch.setattr(settings, "MINIAPP_DEV_AUTH", False)
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", TOKEN)
    status, payload = dispatch("POST", "miniapp/memo", _body(), {})
    assert status == 401
    assert "pdf" not in json.dumps(payload)
    assert TOKEN not in json.dumps(payload)


def test_memo_route_sends_only_to_the_signed_chat(monkeypatch):
    monkeypatch.setattr(settings, "MINIAPP_DEV_AUTH", False)
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", TOKEN)
    seen = {}

    def poster(chat_id, pdf, filename):
        seen["chat_id"] = chat_id
        seen["pdf"] = pdf
        seen["filename"] = filename

    monkeypatch.setattr("api.memo_delivery.telegram_send_document", poster)
    status, payload = dispatch(
        "POST",
        "miniapp/memo",
        _body(),
        _signed_headers(),
    )
    assert status == 200, payload
    assert payload == {"ok": True, "delivered": True}
    assert seen["chat_id"] == 4242
    assert seen["pdf"].startswith(b"%PDF-")
    assert seen["filename"] == "pamyatka.pdf"
    assert TOKEN not in json.dumps(payload)
    assert "4510" not in json.dumps(payload)
    assert "Ann" not in json.dumps(payload)


def test_dev_session_does_not_call_telegram_or_the_store(monkeypatch):
    monkeypatch.setattr(settings, "MINIAPP_DEV_AUTH", True)

    def boom(*_args, **_kwargs):
        raise AssertionError("store")

    def poster(*_args, **_kwargs):
        raise AssertionError("telegram")

    monkeypatch.setattr("api.miniapp_http.get_store", boom)
    monkeypatch.setattr("api.memo_delivery.telegram_send_document", poster)
    status, payload = handle_memo("POST", _body(), {"X-Telegram-Init-Data": "dev:1001"})
    assert status == 200, payload
    assert payload["delivered"] is False
    assert payload["reason"] == "dev"


def test_memo_send_failure_does_not_echo_the_file(monkeypatch):
    monkeypatch.setattr(settings, "MINIAPP_DEV_AUTH", False)
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", TOKEN)

    def poster(*_args, **_kwargs):
        raise RuntimeError("down")

    monkeypatch.setattr("api.memo_delivery.telegram_send_document", poster)
    status, payload = handle_memo("POST", _body(), _signed_headers())
    dumped = json.dumps(payload, ensure_ascii=False)
    assert status == 502
    assert payload["delivered"] is False
    assert "PDF" not in dumped
    assert TOKEN not in dumped
