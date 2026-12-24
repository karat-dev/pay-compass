"""Runtime Mini App and bot sources no longer contain Telegram partner ads."""

from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
NEEDLES = ("tp.media", "tpk.lv", "563800", "erid")
RUNTIME = [
    ROOT / "miniapp",
    ROOT / "bot",
    ROOT / "database" / "partners.py",
    ROOT / "database" / "routes.py",
    ROOT / "database" / "route_model.py",
    ROOT / "database" / "miniapp_catalog.py",
    ROOT / "database" / "knowledge_base.py",
    ROOT / "config" / "partners.json",
]


def _files(path: Path):
    if path.is_file():
        yield path
        return
    for child in path.rglob("*"):
        if child.is_file() and child.suffix in {".py", ".js", ".html", ".css", ".json"}:
            yield child


def test_runtime_has_no_telegram_partner_markers():
    hits = []
    for root in RUNTIME:
        for path in _files(root):
            text = path.read_text(encoding="utf-8")
            for needle in NEEDLES:
                if needle in text:
                    hits.append(f"{path.relative_to(ROOT)}: {needle}")
    assert hits == []


def test_landing_was_left_in_place():
    landing = ROOT / "landing" / "index.html"
    assert landing.is_file()
    assert landing.stat().st_size > 0
