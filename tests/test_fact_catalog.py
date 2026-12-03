"""JS fact catalogs: stamp, source kind, and scope on factsFor blocks."""

import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def test_fact_catalog_guard_passes_and_lists_exceptions():
    result = subprocess.run(
        ["node", str(ROOT / "tests" / "check_fact_catalog.mjs")],
        cwd=ROOT,
        check=False,
        capture_output=True,
        text=True,
    )
    combined = result.stdout + result.stderr
    assert result.returncode == 0, combined
    assert "fact catalog exceptions" in result.stdout
    # Both legacy exceptions (UnionPay limit and Uber CN) were fixed on 2026-12-03.
    assert "нужна ссылка, сверка владельцем" not in result.stdout
    assert "sourceKind пустой" not in result.stdout
