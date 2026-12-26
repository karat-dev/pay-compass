"""Startup path: local-first shell, non-blocking boot, cache headers."""

import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def test_index_html_paints_splash_without_blocking_fonts_or_sdk():
    html = (ROOT / "miniapp" / "index.html").read_text(encoding="utf-8")
    assert "<style>" in html
    assert ".boot" in html
    assert 'media="print"' in html
    assert "onload=\"this.media='all'\"" in html
    assert "<noscript>" in html
    assert 'telegram-web-app.js" defer' in html
    assert '<script src="https://telegram.org/js/telegram-web-app.js"></script>' not in html
    sdk = html.find("https://telegram.org/js/telegram-web-app.js")
    module = html.find('src="./js/main.js?v=20261226e"')
    assert 0 <= sdk < module


def test_main_js_does_not_block_shell_on_session_or_legacy_screens():
    main = (ROOT / "miniapp" / "js" / "main.js").read_text(encoding="utf-8")
    boot = main.split("async function boot()", 1)[1]
    shell_boot = boot.split("await loadLegacyUi()", 1)[0]
    assert 'from "./screens.js"' not in main
    assert 'from "./ui.js"' not in main
    assert 'import("./screens.js")' in main
    assert 'void postJSON("/api/miniapp/session"' in shell_boot
    assert 'await postJSON("/api/miniapp/session"' not in shell_boot
    assert 'const shellReady = import("./shell.js")' in shell_boot


def test_shell_reads_local_store_before_cloud_and_lazy_loads_heavy_modules():
    shell = (ROOT / "miniapp" / "js" / "shell.js").read_text(encoding="utf-8")
    start = shell.split("export async function startShell", 1)[1]
    assert start.find("prepareTelegram();") < start.find('store.readLocal("trips")')
    assert "await store.read(" not in start.split("void store.syncFromCloud()", 1)[0]
    assert 'from "./memo_pdf.js"' not in shell
    assert 'from "./support_send.js"' not in shell
    assert 'import("./memo_pdf.js")' in shell
    assert 'import("./memo_content.js")' in shell
    assert 'import("./memo_send.js")' in shell
    assert 'import("./support_send.js")' in shell


def test_vercel_json_sets_miniapp_cache_headers():
    payload = json.loads((ROOT / "vercel.json").read_text(encoding="utf-8"))
    headers = {row["source"]: row["headers"][0]["value"] for row in payload["headers"]}
    assert headers["/miniapp/js/(.*)"] == "public, max-age=300, stale-while-revalidate=86400"
    assert headers["/miniapp/(.*\\.css)"] == "public, max-age=300, stale-while-revalidate=86400"
    assert headers["/miniapp/"] == "public, max-age=0, must-revalidate"
    assert headers["/miniapp/index.html"] == "public, max-age=0, must-revalidate"
    assert payload["redirects"][0]["destination"] == "/miniapp/"
    rewrite_sources = [row["source"] for row in payload["rewrites"]]
    assert "/api/:path*" in rewrite_sources
    assert rewrite_sources.index("/api/:path*") < rewrite_sources.index("/((?!api/|miniapp/).*)")


def test_shell_start_does_not_wait_for_cloud_storage():
    result = subprocess.run(
        ["node", str(ROOT / "tests" / "check_startup.mjs")],
        cwd=ROOT,
        check=False,
        capture_output=True,
        text=True,
    )
    assert result.returncode == 0, result.stderr or result.stdout
