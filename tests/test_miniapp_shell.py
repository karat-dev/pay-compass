"""Shell frame: design tokens, on-device storage, and routes that stay off Supabase."""

import shutil
import subprocess
import sys
import threading
from http.server import ThreadingHTTPServer
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
JS = ROOT / "miniapp" / "js"


def test_shell_assets_and_tokens_are_wired():
    html = (ROOT / "miniapp" / "index.html").read_text(encoding="utf-8")
    assert 'href="./shell.css?v=20261226g"' in html
    assert 'href="./styles.css?v=20261226g"' in html
    assert 'src="./js/main.js?v=20261226g"' in html
    sdk = html.find("https://telegram.org/js/telegram-web-app.js")
    module = html.find('src="./js/main.js?v=20261226g"')
    assert 0 <= sdk < module
    for ref in ("shell.css", "styles.css", "js/main.js", "js/shell.js", "js/shell_screens.js", "js/shell_router.js", "js/personal_store.js"):
        assert (ROOT / "miniapp" / ref).is_file(), ref

    css = (ROOT / "miniapp" / "shell.css").read_text(encoding="utf-8")
    assert "padding-bottom: 170px" in css
    assert "right: 14px" in css
    assert "bottom: 94px" in css
    assert "width: 48px" in css
    assert "height: 48px" in css
    assert "rgba(255, 255, 255, 0.78)" in css
    assert "rgba(36, 49, 64, 0.78)" in css
    assert 'backdrop-filter: blur(16px)' in css
    assert "--ut-zone-green" in css
    assert "--ut-zone-yellow" in css
    assert "--ut-zone-red" in css
    assert ':root[data-ut-theme="new_year"]' in css
    assert "--ut-ny-pine" in css
    assert ".ut-support-mark" in css
    screens = (JS / "shell_screens.js").read_text(encoding="utf-8")
    assert "Пример. Промокод условный" not in screens
    profile = (JS / "profile_flow.js").read_text(encoding="utf-8")
    assert 'theme: ["Светлая", "Тёмная", "Хвойный Алтай"]' in profile
    assert "Обычная" in profile
    assert "Новогодняя" in profile
    shell = (JS / "shell.js").read_text(encoding="utf-8")
    assert 'id: "new_year"' in shell
    assert "applyThemeChrome" in shell
    assert "requestFullscreen" in shell
    assert "scrollSupportToLatest" in shell
    assert "visualViewport" in shell
    assert "syncSupportViewport" in shell
    assert "официальный источник" in css
    assert "safe-area-inset-bottom" in css
    assert "--tg-viewport-stable-height, 100dvh" in css
    assert "--ut-safe-bottom" in css
    assert "overflow-y: auto" in css
    assert "min-height: calc(100dvh - 72px)" not in css
    assert "ut-memo-feedback-text" in css
    screens = (JS / "shell_screens.js").read_text(encoding="utf-8")
    assert "Отзыв о памятке" in screens
    assert "Оставить отзыв о памятке" in screens
    send = (JS / "memo_send.js").read_text(encoding="utf-8")
    assert "/api/miniapp/memo-feedback" in send
    support = (JS / "support_send.js").read_text(encoding="utf-8")
    assert "/api/miniapp/support" in support
    assert "X-Telegram-Init-Data" in support
    assert "Не пишите паспортные данные, номера карт и коды" in screens
    assert "Написать в поддержку" in screens
    assert "support-new" in screens
    assert "ut-safe-top" in screens
    assert "ut-support-reopen" in (ROOT / "miniapp" / "shell.css").read_text(encoding="utf-8")
    assert "Обращение отправлено" in (JS / "shell.js").read_text(encoding="utf-8")
    assert "ut-support-chip" in css

    main = (JS / "main.js").read_text(encoding="utf-8")
    assert 'failedTitle = "Не удалось войти"' in main
    assert 'failedTitle = "Справочник не открылся"' in main
    assert "startShell" in main


def test_shell_scripts_parse_and_cover_routes():
    for path in JS.glob("*.js"):
        result = subprocess.run(["node", "--check", str(path)], check=False, capture_output=True, text=True)
        assert result.returncode == 0, result.stderr
    result = subprocess.run(
        ["node", str(ROOT / "tests" / "check_shell_modules.mjs")],
        cwd=ROOT,
        check=False,
        capture_output=True,
        text=True,
    )
    assert result.returncode == 0, result.stderr or result.stdout
    offers = subprocess.run(
        ["node", str(ROOT / "tests" / "check_promo_offers.mjs")],
        cwd=ROOT,
        check=False,
        capture_output=True,
        text=True,
    )
    assert offers.returncode == 0, offers.stderr or offers.stdout
    ads = subprocess.run(
        ["node", str(ROOT / "tests" / "check_no_partner_ads.mjs")],
        cwd=ROOT,
        check=False,
        capture_output=True,
        text=True,
    )
    assert ads.returncode == 0, ads.stderr or ads.stdout
    notices = subprocess.run(
        ["node", str(ROOT / "tests" / "check_notification_prefs.mjs")],
        cwd=ROOT,
        check=False,
        capture_output=True,
        text=True,
    )
    assert notices.returncode == 0, notices.stderr or notices.stdout
    assert not (JS / "promo_offers.js").exists()
    assert not (JS / "promo_catalog.js").exists()
    assert not (JS / "promo_overrides.js").exists()
    shell_js = (JS / "shell.js").read_text(encoding="utf-8")
    assert "retiredAdsPath" in shell_js
    attention = subprocess.run(
        ["node", str(ROOT / "tests" / "check_attention.mjs")],
        cwd=ROOT,
        check=False,
        capture_output=True,
        text=True,
    )
    assert attention.returncode == 0, attention.stderr or attention.stdout


def test_dev_server_serves_the_shell():
    script = r"""
import threading
import urllib.request
from http.server import ThreadingHTTPServer
from miniapp.dev_server import Handler

server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
thread = threading.Thread(target=server.serve_forever, daemon=True)
thread.start()
base = f"http://127.0.0.1:{server.server_address[1]}"
try:
    page = urllib.request.urlopen(base + "/miniapp/", timeout=10).read().decode("utf-8")
    assert "shell.css" in page and "./js/main.js" in page
    css = urllib.request.urlopen(base + "/miniapp/shell.css", timeout=10).read().decode("utf-8")
    assert "padding-bottom: 170px" in css
    script = urllib.request.urlopen(base + "/miniapp/js/shell.js", timeout=10).read().decode("utf-8")
    assert "startShell" in script
    store = urllib.request.urlopen(base + "/miniapp/js/personal_store.js", timeout=10).read().decode("utf-8")
    assert "CloudStorage" in store
    assert "supabase" not in store.lower()
finally:
    server.shutdown()
    server.server_close()
"""
    result = subprocess.run([sys.executable, "-c", script], cwd=ROOT, check=False, capture_output=True, text=True)
    assert result.returncode == 0, result.stderr or result.stdout


def test_shell_has_no_console_errors():
    chrome = shutil.which("google-chrome") or shutil.which("google-chrome-stable")
    if chrome is None and Path("/usr/local/bin/google-chrome").is_file():
        chrome = "/usr/local/bin/google-chrome"
    if chrome is None:
        pytest.skip("Chrome is not installed")
    from api.index import handler

    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    base = f"http://127.0.0.1:{server.server_address[1]}"
    try:
        result = subprocess.run(
            ["node", str(ROOT / "tests" / "check_shell_console.mjs"), base, chrome],
            cwd=ROOT,
            check=False,
            capture_output=True,
            text=True,
            timeout=150,
        )
    finally:
        server.shutdown()
        server.server_close()
    assert result.returncode == 0, result.stdout + result.stderr
