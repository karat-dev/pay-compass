import os
import sys

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(CURRENT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from http.server import BaseHTTPRequestHandler
import hmac
import json
import asyncio
from typing import Optional
from urllib.parse import parse_qs, unquote, urlparse

_PLACEHOLDER_WEBHOOK_SECRETS = {"", "travelpay_webhook_secret", "changeme", "secret"}
JSON_BODY_LIMIT = 256 * 1024
LARGE_BODY_LIMIT = 12 * 1024 * 1024
WEBHOOK_BODY_LIMIT = JSON_BODY_LIMIT
INTERNAL_ERROR = {"error": "Внутренняя ошибка сервера."}
TOO_LARGE_ERROR = {"error": "Слишком большой запрос."}
BAD_REQUEST_ERROR = {"error": "Некорректный запрос."}
_BLOCKED_SOURCE_PREFIXES = (
    "/config",
    "/bot",
    "/database",
    "/supabase",
    "/scripts",
    "/tests",
    "/texts",
)
_BLOCKED_ROOT_SUFFIXES = (".py", ".txt", ".toml", ".json")


def _request_path(raw_path: str) -> str:
    path = unquote(urlparse(raw_path or "").path or "/")
    if "\x00" in path:
        return "/"
    if not path.startswith("/"):
        path = "/" + path
    return path


def _forwarded_path(raw_path: str) -> str:
    parsed = urlparse(raw_path or "")
    forwarded = (parse_qs(parsed.query).get("path") or [""])[0].strip()
    if forwarded:
        return _request_path("/" + forwarded.lstrip("/"))
    return _request_path(raw_path)


def _is_blocked_source_path(raw_path: str) -> bool:
    path = _forwarded_path(raw_path)
    if path == "/api" or path.startswith("/api/"):
        path = _request_path(raw_path)
        if path == "/api" or path.startswith("/api/"):
            return False
    for prefix in _BLOCKED_SOURCE_PREFIXES:
        if path == prefix or path.startswith(prefix + "/"):
            return True
    relative = path.lstrip("/")
    if "/" not in relative and relative.lower().endswith(_BLOCKED_ROOT_SUFFIXES):
        return True
    return False


def _webhook_secret_configured(secret: str) -> bool:
    value = (secret or "").strip()
    return bool(value) and value not in _PLACEHOLDER_WEBHOOK_SECRETS


def _miniapp_body_limit(route: str) -> int:
    if route in {"miniapp/support", "miniapp/support-reply", "miniapp/memo"}:
        return LARGE_BODY_LIMIT
    if route == "miniapp/review":
        from api.miniapp_http import _request_limit

        return int(_request_limit(route))
    return JSON_BODY_LIMIT


def _parse_content_length(raw) -> tuple:
    if raw is None or str(raw).strip() == "":
        return 0, None
    text = str(raw).strip()
    if text[0] == "+":
        text = text[1:]
    if not text or (text[0] == "-" and not text[1:].isdigit()) or (text[0] != "-" and not text.isdigit()):
        return None, (400, BAD_REQUEST_ERROR)
    value = int(text, 10)
    if value < 0:
        return None, (400, BAD_REQUEST_ERROR)
    return value, None


def _webhook_secret_matches(provided: str, expected: str) -> bool:
    if not _webhook_secret_configured(expected):
        return False
    got = (provided or "").encode("utf-8")
    want = expected.strip().encode("utf-8")
    if len(got) != len(want):
        hmac.compare_digest(want, want)
        return False
    return hmac.compare_digest(got, want)

_dp = None

def get_dispatcher():
    global _dp
    if _dp is None:
        from aiogram import Dispatcher
        from bot.storage import SupabaseStorage
        from bot.handlers.onboarding import onboarding_router
        from bot.handlers.menu import menu_router
        from bot.handlers.legal import legal_router
        from bot.handlers.stars import stars_router
        from bot.handlers.routes import routes_router
        from bot.handlers.support import support_router

        storage = SupabaseStorage()
        _dp = Dispatcher(storage=storage)
        _dp.include_router(onboarding_router)
        _dp.include_router(legal_router)
        _dp.include_router(support_router)
        _dp.include_router(menu_router)
        _dp.include_router(routes_router)
        _dp.include_router(stars_router)
    return _dp

class handler(BaseHTTPRequestHandler):
    def _serve_miniapp(self, method: str) -> bool:
        from api.miniapp_http import READ_ROUTES, WRITE_ROUTES, dispatch, extract_route

        route = extract_route(self.path)
        if route not in READ_ROUTES and route not in WRITE_ROUTES:
            return False
        body = b""
        if method == "POST":
            body, error = self._read_body_checked(_miniapp_body_limit(route))
            if error:
                self._send_json(error[0], error[1])
                return True
        from urllib.parse import parse_qs, urlparse

        parsed = urlparse(self.path)
        query = {key: values[-1] for key, values in parse_qs(parsed.query).items()}
        status, payload = dispatch(method, route, body, dict(self.headers.items()), query)
        extra = None
        if status == 429:
            from api.miniapp_http import write_retry_after

            retry_after = write_retry_after()
            if retry_after:
                extra = {"Retry-After": str(int(retry_after))}
        if isinstance(payload, dict) and isinstance(payload.get("_binary"), (bytes, bytearray)):
            cache_control = "no-store"
            if route == "miniapp/support-media" and status == 200:
                cache_control = "private, max-age=3600"
            binary_headers = dict(extra or {})
            payload_headers = payload.get("_headers") if isinstance(payload.get("_headers"), dict) else {}
            binary_headers.update({str(key): str(value) for key, value in payload_headers.items()})
            if route == "miniapp/support-media" and status == 200:
                binary_headers.setdefault("X-Content-Type-Options", "nosniff")
            self._send_bytes(
                status,
                bytes(payload["_binary"]),
                str(payload.get("_content_type") or "application/octet-stream"),
                cache_control=cache_control,
                extra_headers=binary_headers or None,
            )
            return True
        self._send_json(status, payload, extra_headers=extra)
        return True

    def _read_body_checked(self, max_bytes: int):
        length, error = _parse_content_length(self.headers.get("Content-Length"))
        if error:
            return None, error
        if length > max_bytes:
            return None, (413, TOO_LARGE_ERROR)
        body = self.rfile.read(length) if length else b""
        return body, None

    def _serve_static(self) -> bool:
        from pathlib import Path

        from api.static_files import is_static_request, resolve_static

        if not is_static_request(self.path):
            return False
        root = Path(__file__).resolve().parent.parent
        found = resolve_static(self.path, root)
        if found is None:
            self._send_bytes(404, "Не найдено".encode("utf-8"), "text/plain; charset=utf-8")
            return True
        file_path, content_type = found
        cache = "no-cache" if content_type.startswith("text/html") else "public, max-age=300"
        self._send_bytes(200, file_path.read_bytes(), content_type, cache_control=cache)
        return True

    def _reject_blocked_source(self) -> bool:
        if not _is_blocked_source_path(self.path):
            return False
        self._send_bytes(404, "Не найдено".encode("utf-8"), "text/plain; charset=utf-8")
        return True

    def _require_webhook_secret(self, settings) -> bool:
        provided = self.headers.get("X-Telegram-Bot-Api-Secret-Token") or ""
        if _webhook_secret_matches(provided, getattr(settings, "WEBHOOK_SECRET", "") or ""):
            return True
        self._send_json(401, {"error": "unauthorized"})
        return False

    def do_GET(self):
        try:
            if self._serve_miniapp("GET"):
                return
            if self._serve_static():
                return
            if self._reject_blocked_source():
                return
            from config.settings import settings, telegram_bot_token_configured
            token_valid = telegram_bot_token_configured()

            # Check incoming request path
            is_set_webhook = "set_webhook" in self.path or "webhook" in self.path

            if is_set_webhook:
                if not self._require_webhook_secret(settings):
                    return
                result = asyncio.run(self._set_webhook(settings))
                self._send_json(200, result)
                return

            # Default status response
            self._send_json(200, {
                "status": "ok",
                "service": "TravelPayBot Vercel Serverless",
                "bot_name": settings.BOT_NAME,
                "token_configured": token_valid,
                "path": self.path
            })
        except Exception:
            self._send_internal_error()

    def do_POST(self):
        try:
            if self._serve_miniapp("POST"):
                return
            if self._reject_blocked_source():
                return
            from config.settings import settings
            if not self._require_webhook_secret(settings):
                return

            body, error = self._read_body_checked(WEBHOOK_BODY_LIMIT)
            if error:
                self._send_json(error[0], error[1])
                return
            data = json.loads(body.decode("utf-8"))

            asyncio.run(self._process_update(data, settings))

            self._send_json(200, {"ok": True})
        except Exception:
            self._send_internal_error()

    def _send_internal_error(self):
        import traceback
        traceback.print_exc(file=sys.stderr)
        self._send_json(500, INTERNAL_ERROR)

    async def _set_webhook(self, settings):
        from aiogram import Bot
        from config.settings import bot_token
        bot = Bot(token=bot_token())
        host = self.headers.get("x-forwarded-host") or self.headers.get("host")
        if host:
            host = f"https://{host}"
        webhook_url = f"{host.rstrip('/')}/api/webhook"
        success = await bot.set_webhook(
            url=webhook_url,
            secret_token=settings.WEBHOOK_SECRET,
            drop_pending_updates=True,
            allowed_updates=["message", "callback_query"],
        )
        menu_set = False
        try:
            from bot.notifications import ensure_menu_button
            await ensure_menu_button(bot)
            menu_set = True
        except Exception:
            menu_set = False
        await bot.session.close()
        return {"success": success, "webhook_url": webhook_url, "menu_button": menu_set}

    async def _process_update(self, data, settings):
        from aiogram import Bot
        from aiogram.types import Update

        from config.settings import bot_token
        bot = Bot(token=bot_token())
        dp = get_dispatcher()

        try:
            update = Update.model_validate(data, context={"bot": bot})
            await dp.feed_update(bot=bot, update=update)
        except Exception as e:
            import traceback
            print(f"[ERROR processing update]: {e}", file=sys.stderr)
            traceback.print_exc(file=sys.stderr)
        finally:
            try:
                await bot.session.close()
            except Exception:
                pass

    def _send_json(self, status_code: int, data: dict, extra_headers: Optional[dict] = None):
        self._send_bytes(
            status_code,
            json.dumps(data, ensure_ascii=False).encode("utf-8"),
            "application/json",
            extra_headers=extra_headers,
        )

    def _send_bytes(
        self,
        status_code: int,
        body: bytes,
        content_type: str,
        cache_control: str = "no-store",
        extra_headers: Optional[dict] = None,
    ):
        self.send_response(status_code)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", cache_control)
        if extra_headers:
            for key, value in extra_headers.items():
                self.send_header(str(key), str(value))
        self.end_headers()
        self.wfile.write(body)
