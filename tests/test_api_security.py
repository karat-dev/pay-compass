"""HTTP regressions for Mini App memo routing, webhook reset, and source exposure."""

import base64
import json
import threading
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path

from api.index import JSON_BODY_LIMIT, handler
from api.miniapp_http import WRITE_ROUTES, reset_write_rate_limits
from api.telegram_auth import sign_init_data
from config.settings import settings

ROOT = Path(__file__).resolve().parents[1]
PDF = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n"
TOKEN = "123456789:AAFakeTokenForApiSecurity"
LIVE_SECRET = "live-webhook-secret-for-tests"


def _memo_body():
    return json.dumps({"pdf": base64.b64encode(PDF).decode("ascii")}).encode()


def _signed_init_data():
    import time

    return sign_init_data(
        {
            "auth_date": str(int(time.time())),
            "user": json.dumps({"id": 4242, "first_name": "Ann"}, separators=(",", ":")),
        },
        TOKEN,
    )


def _serve():
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, f"http://127.0.0.1:{server.server_address[1]}"


def _request(url, *, method="GET", data=None, headers=None):
    request = urllib.request.Request(url, data=data, method=method, headers=headers or {})
    try:
        with urllib.request.urlopen(request, timeout=10) as response:
            return response.status, dict(response.headers.items()), response.read()
    except urllib.error.HTTPError as error:
        return error.code, dict(error.headers.items()), error.read()


def test_memo_is_a_miniapp_write_route():
    assert "miniapp/memo" in WRITE_ROUTES
    assert "miniapp/support-reopen" in WRITE_ROUTES


def test_support_body_limit_covers_four_attachments():
    from api.index import LARGE_BODY_LIMIT, _miniapp_body_limit

    assert LARGE_BODY_LIMIT >= 10 * 1024 * 1024
    assert _miniapp_body_limit("miniapp/support") >= 10 * 1024 * 1024
    assert _miniapp_body_limit("miniapp/support-reply") >= 10 * 1024 * 1024


def test_post_memo_reaches_miniapp_router_without_init_data(monkeypatch):
    monkeypatch.setattr(settings, "MINIAPP_DEV_AUTH", False)
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", TOKEN)
    server, base = _serve()
    try:
        status, _, body = _request(
            base + "/api/miniapp/memo",
            method="POST",
            data=_memo_body(),
            headers={"Content-Type": "application/json"},
        )
        payload = json.loads(body.decode("utf-8"))
        assert status == 401
        assert payload["error"] != "unauthorized"
        assert payload["error"] == "Откройте приложение из Telegram."
    finally:
        server.shutdown()
        server.server_close()


def test_post_memo_with_valid_init_data_calls_handle_memo(monkeypatch):
    monkeypatch.setattr(settings, "MINIAPP_DEV_AUTH", False)
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", TOKEN)
    seen = {}

    def fake_handle(method, body, headers):
        seen["method"] = method
        seen["body"] = body
        seen["headers"] = {str(key).lower(): value for key, value in headers.items()}
        return 200, {"ok": True, "delivered": True}

    monkeypatch.setattr("api.memo_delivery.handle_memo", fake_handle)
    server, base = _serve()
    try:
        status, _, body = _request(
            base + "/api/index.py?path=miniapp/memo",
            method="POST",
            data=_memo_body(),
            headers={
                "Content-Type": "application/json",
                "X-Telegram-Init-Data": _signed_init_data(),
            },
        )
        payload = json.loads(body.decode("utf-8"))
        assert status == 200, payload
        assert payload == {"ok": True, "delivered": True}
        assert seen["method"] == "POST"
        assert json.loads(seen["body"].decode("utf-8"))["pdf"]
        assert seen["headers"].get("x-telegram-init-data")
    finally:
        server.shutdown()
        server.server_close()


def test_get_webhook_reset_requires_secret_and_skips_set_webhook(monkeypatch):
    monkeypatch.setattr(settings, "WEBHOOK_SECRET", LIVE_SECRET)
    called = {"count": 0}

    async def boom(self, settings):
        called["count"] += 1
        raise AssertionError("set_webhook must not run")

    monkeypatch.setattr(handler, "_set_webhook", boom)
    server, base = _serve()
    try:
        for path in ("/api/webhook", "/api/set_webhook"):
            status, _, body = _request(base + path)
            payload = json.loads(body.decode("utf-8"))
            assert status == 401, path
            assert payload == {"error": "unauthorized"}
        status, _, body = _request(
            base + "/api/set_webhook",
            headers={"X-Telegram-Bot-Api-Secret-Token": "wrong-secret"},
        )
        assert status == 401
        assert json.loads(body.decode("utf-8")) == {"error": "unauthorized"}
        assert called["count"] == 0
    finally:
        server.shutdown()
        server.server_close()


def test_get_webhook_reset_rejects_placeholder_secret(monkeypatch):
    monkeypatch.setattr(settings, "WEBHOOK_SECRET", "travelpay_webhook_secret")
    called = {"count": 0}

    async def boom(self, settings):
        called["count"] += 1
        raise AssertionError("set_webhook must not run")

    monkeypatch.setattr(handler, "_set_webhook", boom)
    server, base = _serve()
    try:
        status, _, body = _request(
            base + "/api/set_webhook",
            headers={"X-Telegram-Bot-Api-Secret-Token": "travelpay_webhook_secret"},
        )
        assert status == 401
        assert json.loads(body.decode("utf-8")) == {"error": "unauthorized"}
        assert called["count"] == 0
    finally:
        server.shutdown()
        server.server_close()


def test_get_webhook_reset_accepts_configured_secret(monkeypatch):
    monkeypatch.setattr(settings, "WEBHOOK_SECRET", LIVE_SECRET)

    async def fake_set(self, settings):
        return {"success": True, "webhook_url": "https://example.test/", "menu_button": False}

    monkeypatch.setattr(handler, "_set_webhook", fake_set)
    server, base = _serve()
    try:
        status, _, body = _request(
            base + "/api/set_webhook",
            headers={"X-Telegram-Bot-Api-Secret-Token": LIVE_SECRET},
        )
        payload = json.loads(body.decode("utf-8"))
        assert status == 200, payload
        assert payload["success"] is True
    finally:
        server.shutdown()
        server.server_close()


def test_health_get_stays_public_and_hides_secrets(monkeypatch):
    monkeypatch.setattr(settings, "WEBHOOK_SECRET", LIVE_SECRET)
    server, base = _serve()
    try:
        status, _, body = _request(base + "/")
        text = body.decode("utf-8")
        assert status == 200
        assert "Умный туризм" in text
        assert LIVE_SECRET not in text
        assert "ADMIN_TELEGRAM_ID" not in text
        assert "303653591" not in text
        if settings.ADMIN_TELEGRAM_ID:
            assert str(settings.ADMIN_TELEGRAM_ID) not in text

        status, _, body = _request(base + "/api/health")
        payload = json.loads(body.decode("utf-8"))
        dumped = json.dumps(payload)
        assert status == 200
        assert payload["status"] == "ok"
        assert LIVE_SECRET not in dumped
        assert "webhook_secret" not in dumped.lower()
        assert "303653591" not in dumped
        if settings.ADMIN_TELEGRAM_ID:
            assert str(settings.ADMIN_TELEGRAM_ID) not in dumped
    finally:
        server.shutdown()
        server.server_close()


def test_handler_does_not_serve_repo_sources():
    server, base = _serve()
    try:
        for path in (
            "/config/settings.py",
            "/config/partners.json",
            "/config/trust_config.json",
            "/main.py",
            "/bot/storage.py",
            "/database/miniapp_store.py",
            "/supabase/config.toml",
            "/requirements.txt",
            "/api/index.py?path=config/settings.py",
            "/api/index.py?path=main.py",
        ):
            status, _, body = _request(base + path)
            assert status == 404, path
            text = body.decode("utf-8", errors="replace")
            assert "WEBHOOK_SECRET" not in text
            assert "ADMIN_TELEGRAM_ID" not in text
    finally:
        server.shutdown()
        server.server_close()


def test_vercel_blocks_sources_and_sets_miniapp_headers():
    config = json.loads((ROOT / "vercel.json").read_text(encoding="utf-8"))
    assert "routes" not in config
    rewrites = config.get("rewrites", [])
    rewrite_map = {entry["source"]: entry["destination"] for entry in rewrites}
    for source in (
        "/config/(.*)",
        "/bot/(.*)",
        "/database/(.*)",
        "/supabase/(.*)",
        "/scripts/(.*)",
        "/tests/(.*)",
        "/texts/(.*)",
        "/:file([^/]+\\.py)",
        "/:file([^/]+\\.txt)",
        "/:file([^/]+\\.toml)",
        "/:file([^/]+\\.json)",
    ):
        assert rewrite_map[source] == "/api/index.py"
    sources = [entry["source"] for entry in rewrites]
    catch_all = sources.index("/((?!api/|miniapp/).*)")
    assert sources.index("/config/(.*)") < catch_all
    assert sources.index("/api/:path*") < catch_all
    assert "/miniapp/(.*)" not in rewrite_map
    assert rewrite_map["/api/:path*"] == "/api/index.py?path=:path*"

    redirect_map = {entry["source"]: entry["destination"] for entry in config.get("redirects", [])}
    assert redirect_map["/config/:path*"] == "/api/index.py?path=config/:path*"
    assert redirect_map["/bot/:path*"] == "/api/index.py?path=bot/:path*"
    assert redirect_map["/:file([^/]+\\.py)"] == "/api/index.py?path=:file"
    assert "/miniapp/(.*)" not in redirect_map
    assert "/api/:path*" not in redirect_map

    header_map = {}
    for entry in config.get("headers", []):
        header_map[entry["source"]] = {item["key"]: item["value"] for item in entry["headers"]}

    miniapp_headers = header_map["/miniapp/(.*)"]
    assert miniapp_headers["X-Content-Type-Options"] == "nosniff"
    assert miniapp_headers["Referrer-Policy"] == "strict-origin-when-cross-origin"
    dumped = json.dumps(config)
    assert "X-Frame-Options" not in dumped
    assert "DENY" not in dumped
    assert "SAMEORIGIN" not in dumped


def test_support_write_rate_limit_returns_429(monkeypatch, tmp_path):
    from database.miniapp_store import FileMiniappStore, set_store

    monkeypatch.setattr(settings, "MINIAPP_DEV_AUTH", True)
    set_store(FileMiniappStore(tmp_path / "store.json"))
    reset_write_rate_limits()
    server, base = _serve()
    try:
        last_status = None
        last_headers = {}
        last_payload = {}
        for index in range(6):
            status, headers, body = _request(
                base + "/api/miniapp/support",
                method="POST",
                data=json.dumps({"text": f"обращение {index}"}).encode(),
                headers={
                    "Content-Type": "application/json",
                    "X-Telegram-Init-Data": "dev:1001",
                },
            )
            last_status, last_headers, last_payload = status, headers, json.loads(body.decode("utf-8"))
            if index < 5:
                assert status == 200, last_payload
        assert last_status == 429
        assert last_payload == {"error": "Слишком много запросов. Попробуйте чуть позже."}
        retry_after = last_headers.get("Retry-After") or last_headers.get("retry-after")
        assert retry_after and int(retry_after) >= 1
    finally:
        server.shutdown()
        server.server_close()
        set_store(None)
        reset_write_rate_limits()


def test_support_pdf_media_headers(monkeypatch, tmp_path):
    import base64

    from database.miniapp_store import FileMiniappStore, set_store

    monkeypatch.setattr(settings, "MINIAPP_DEV_AUTH", True)
    set_store(FileMiniappStore(tmp_path / "store.json"))
    reset_write_rate_limits()
    pdf = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n"
    server, base = _serve()
    try:
        status, _, body = _request(
            base + "/api/miniapp/support",
            method="POST",
            data=json.dumps({
                "text": "pdf файл",
                "attachments": [{
                    "data_url": "data:application/pdf;base64," + base64.b64encode(pdf).decode("ascii"),
                    "name": "doc.pdf",
                }],
            }).encode(),
            headers={
                "Content-Type": "application/json",
                "X-Telegram-Init-Data": "dev:1001",
            },
        )
        assert status == 200, body
        ticket_id = json.loads(body.decode("utf-8"))["support"]["id"]
        thread_status, _, thread_body = _request(
            base + f"/api/miniapp/support-thread?id={ticket_id}",
            headers={"X-Telegram-Init-Data": "dev:1001"},
        )
        assert thread_status == 200
        message_id = json.loads(thread_body.decode("utf-8"))["messages"][0]["id"]
        media_status, headers, media = _request(
            base + f"/api/miniapp/support-media?message_id={message_id}",
            headers={"X-Telegram-Init-Data": "dev:1001"},
        )
        assert media_status == 200
        assert media.startswith(b"%PDF-")
        content_type = headers.get("Content-Type") or headers.get("Content-type")
        assert content_type == "application/pdf"
        disposition = headers.get("Content-Disposition") or headers.get("Content-disposition")
        assert disposition == 'attachment; filename="document.pdf"'
        nosniff = headers.get("X-Content-Type-Options") or headers.get("X-Content-Type-Options".lower())
        assert (headers.get("X-Content-Type-Options") or headers.get("x-content-type-options")) == "nosniff"
        cache = headers.get("Cache-Control") or headers.get("Cache-control")
        assert cache == "private, max-age=3600"
        _ = nosniff
    finally:
        server.shutdown()
        server.server_close()
        set_store(None)
        reset_write_rate_limits()


def test_oversized_content_length_returns_413_without_reading_body():
    import http.client
    from urllib.parse import urlparse

    server, base = _serve()
    parsed = urlparse(base)
    conn = http.client.HTTPConnection(parsed.hostname, parsed.port, timeout=2)
    try:
        conn.putrequest("POST", "/api/miniapp/session")
        conn.putheader("Content-Type", "application/json")
        conn.putheader("Content-Length", str(JSON_BODY_LIMIT + 1))
        conn.endheaders()
        response = conn.getresponse()
        payload = json.loads(response.read().decode("utf-8"))
        assert response.status == 413
        assert payload == {"error": "Слишком большой запрос."}
    finally:
        conn.close()
        server.shutdown()
        server.server_close()


def test_invalid_content_length_returns_400():
    import http.client
    from urllib.parse import urlparse

    server, base = _serve()
    parsed = urlparse(base)
    conn = http.client.HTTPConnection(parsed.hostname, parsed.port, timeout=2)
    try:
        conn.putrequest("POST", "/api/miniapp/session")
        conn.putheader("Content-Type", "application/json")
        conn.putheader("Content-Length", "-8")
        conn.endheaders()
        response = conn.getresponse()
        payload = json.loads(response.read().decode("utf-8"))
        assert response.status == 400
        assert payload == {"error": "Некорректный запрос."}
    finally:
        conn.close()
        server.shutdown()
        server.server_close()


def test_post_webhook_rejects_empty_and_placeholder_secret(monkeypatch):
    called = {"count": 0}

    async def boom(self, data, settings):
        called["count"] += 1
        raise AssertionError("webhook update must not run")

    monkeypatch.setattr(handler, "_process_update", boom)
    server, base = _serve()
    body = json.dumps({"update_id": 1}).encode()
    try:
        monkeypatch.setattr(settings, "WEBHOOK_SECRET", "")
        status, _, raw = _request(
            base + "/api/webhook",
            method="POST",
            data=body,
            headers={
                "Content-Type": "application/json",
                "X-Telegram-Bot-Api-Secret-Token": "anything",
            },
        )
        assert status == 401
        assert json.loads(raw.decode("utf-8")) == {"error": "unauthorized"}

        monkeypatch.setattr(settings, "WEBHOOK_SECRET", "travelpay_webhook_secret")
        status, _, raw = _request(
            base + "/api/webhook",
            method="POST",
            data=body,
            headers={
                "Content-Type": "application/json",
                "X-Telegram-Bot-Api-Secret-Token": "travelpay_webhook_secret",
            },
        )
        assert status == 401
        assert json.loads(raw.decode("utf-8")) == {"error": "unauthorized"}
        assert called["count"] == 0
    finally:
        server.shutdown()
        server.server_close()


def test_server_error_hides_traceback_and_exception_text(monkeypatch):
    monkeypatch.setattr(settings, "WEBHOOK_SECRET", LIVE_SECRET)

    async def boom(self, settings):
        raise RuntimeError("secret-detail-should-not-leak")

    monkeypatch.setattr(handler, "_set_webhook", boom)
    server, base = _serve()
    try:
        status, _, raw = _request(
            base + "/api/set_webhook",
            headers={"X-Telegram-Bot-Api-Secret-Token": LIVE_SECRET},
        )
        text = raw.decode("utf-8")
        payload = json.loads(text)
        assert status == 500
        assert payload == {"error": "Внутренняя ошибка сервера."}
        assert "traceback" not in text.lower()
        assert "secret-detail-should-not-leak" not in text
        assert "RuntimeError" not in text
    finally:
        server.shutdown()
        server.server_close()


def test_set_webhook_uses_api_webhook_and_allowed_updates(monkeypatch):
    monkeypatch.setattr(settings, "WEBHOOK_SECRET", LIVE_SECRET)
    captured = {}

    class FakeSession:
        async def close(self):
            return None

    class FakeBot:
        def __init__(self, token=None, **_kwargs):
            self.session = FakeSession()

        async def set_webhook(self, **kwargs):
            captured.update(kwargs)
            return True

    async def fake_menu(_bot):
        return None

    monkeypatch.setattr("aiogram.Bot", FakeBot)
    monkeypatch.setattr("bot.notifications.ensure_menu_button", fake_menu)
    server, base = _serve()
    try:
        status, _, body = _request(
            base + "/api/set_webhook",
            headers={"X-Telegram-Bot-Api-Secret-Token": LIVE_SECRET},
        )
        payload = json.loads(body.decode("utf-8"))
        assert status == 200, payload
        assert payload["success"] is True
        assert str(payload["webhook_url"]).endswith("/api/webhook")
        assert captured["url"].endswith("/api/webhook")
        assert captured["allowed_updates"] == ["message", "callback_query"]
        status, _, body = _request(
            base + "/api/webhook",
            headers={"X-Telegram-Bot-Api-Secret-Token": LIVE_SECRET},
        )
        payload = json.loads(body.decode("utf-8"))
        assert status == 200, payload
        assert str(payload["webhook_url"]).endswith("/api/webhook")
    finally:
        server.shutdown()
        server.server_close()


def test_workflows_drop_stale_branch_and_set_permissions():
    miniapp = (ROOT / ".github" / "workflows" / "supabase-miniapp.yml").read_text(encoding="utf-8")
    deploy = (ROOT / ".github" / "workflows" / "supabase_deploy.yml").read_text(encoding="utf-8")
    assert "cursor/telegram-mini-app-cd01" not in miniapp
    assert "branches:\n      - main" in miniapp
    assert "workflow_dispatch:" in miniapp
    assert "permissions:" in deploy
    assert "contents: read" in deploy

