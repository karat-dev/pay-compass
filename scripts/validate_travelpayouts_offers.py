#!/usr/bin/env python3
"""Validate a Travelpayouts offers dump and the Mini App promo files.

Checks YYYY-MM-DD dates, https links, erid, unexpired until, empty or broken
rows, and that promo_offers.js plus manual overrides stay consistent.
Does not invent promo codes and does not write files.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from datetime import date, datetime
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
OFFERS_JS = ROOT / "miniapp" / "js" / "promo_offers.js"
OVERRIDES_JS = ROOT / "miniapp" / "js" / "promo_overrides.js"
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
OFFER_CALL_RE = re.compile(r"offer\((.*)\)\s*,?\s*$")
BANNED_CODES = {"SHARJAH26"}
TYPES = {"hotel", "tour", "avia", "transfer", "other"}


def moscow_today() -> str:
    return datetime.now(ZoneInfo("Europe/Moscow")).date().isoformat()


def parse_js_args(src: str) -> list[Any]:
    args: list[Any] = []
    i = 0
    n = len(src)

    def skip() -> None:
        nonlocal i
        while i < n and src[i] in " \t\r\n":
            i += 1

    def parse_string() -> str:
        nonlocal i
        quote = src[i]
        i += 1
        out: list[str] = []
        while i < n:
            ch = src[i]
            if ch == "\\":
                i += 1
                if i >= n:
                    break
                out.append(src[i])
                i += 1
                continue
            if ch == quote:
                i += 1
                return "".join(out)
            out.append(ch)
            i += 1
        raise ValueError("unterminated string")

    def parse_value() -> Any:
        nonlocal i
        skip()
        if i >= n:
            raise ValueError("missing value")
        ch = src[i]
        if ch in "\"'":
            return parse_string()
        if ch == "[":
            i += 1
            items: list[Any] = []
            skip()
            if i < n and src[i] == "]":
                i += 1
                return items
            while True:
                items.append(parse_value())
                skip()
                if i < n and src[i] == ",":
                    i += 1
                    skip()
                    if i < n and src[i] == "]":
                        i += 1
                        return items
                    continue
                if i < n and src[i] == "]":
                    i += 1
                    return items
                raise ValueError("bad array")
        if ch == "{":
            i += 1
            obj: dict[str, Any] = {}
            skip()
            if i < n and src[i] == "}":
                i += 1
                return obj
            while True:
                skip()
                if src[i] in "\"'":
                    key = parse_string()
                else:
                    start = i
                    while i < n and (src[i].isalnum() or src[i] == "_"):
                        i += 1
                    key = src[start:i]
                    if not key:
                        raise ValueError("bad object key")
                skip()
                if i >= n or src[i] != ":":
                    raise ValueError("bad object")
                i += 1
                obj[key] = parse_value()
                skip()
                if i < n and src[i] == ",":
                    i += 1
                    skip()
                    if i < n and src[i] == "}":
                        i += 1
                        return obj
                    continue
                if i < n and src[i] == "}":
                    i += 1
                    return obj
                raise ValueError("bad object")
        start = i
        while i < n and src[i] not in ",]} \t\r\n":
            i += 1
        token = src[start:i]
        if not token:
            raise ValueError("empty token")
        return token

    skip()
    if not src.strip():
        return args
    while True:
        args.append(parse_value())
        skip()
        if i >= n:
            return args
        if src[i] != ",":
            raise ValueError(f"expected comma near {src[i:]}")
        i += 1
        skip()
        if i >= n:
            return args


def extract_offers_from_js(text: str) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for raw in text.splitlines():
        line = raw.strip()
        if not line.startswith("offer("):
            continue
        match = OFFER_CALL_RE.search(line)
        if not match:
            raise ValueError(f"cannot parse offer line: {line}")
        args = parse_js_args(match.group(1))
        if len(args) < 11:
            raise ValueError(f"offer() needs 11 fields: {line}")
        extra = args[11] if len(args) > 11 and isinstance(args[11], dict) else {}
        countries = args[6]
        rows.append({
            "id": args[0],
            "brand": args[1],
            "value": args[2],
            "line": args[3],
            "details": args[4],
            "type": args[5],
            "countries": countries if isinstance(countries, list) else countries,
            "validFrom": args[7],
            "until": args[8],
            "url": args[9],
            "erid": args[10],
            "code": str(extra.get("code") or "").strip(),
            "checkedAt": str(extra.get("checkedAt") or "").strip(),
            "codeSource": str(extra.get("codeSource") or "").strip(),
        })
    return rows


def extract_overrides(text: str) -> dict[str, Any]:
    match = re.search(r"export const MANUAL_OFFER_CODES = (\{.*\});", text, re.S)
    if not match:
        raise ValueError("MANUAL_OFFER_CODES not found")
    blob = match.group(1).strip()
    if blob == "{}":
        return {}
    parsed = parse_js_args(blob)
    if len(parsed) != 1 or not isinstance(parsed[0], dict):
        raise ValueError("MANUAL_OFFER_CODES must be an object")
    return parsed[0]


def load_dump(path: Path) -> list[dict[str, Any]]:
    data = json.loads(path.read_text(encoding="utf-8"))
    if isinstance(data, dict) and isinstance(data.get("offers"), list):
        data = data["offers"]
    if not isinstance(data, list):
        raise ValueError("dump must be a list or {offers: [...]}")
    return data


def check_date(value: Any, field: str, errors: list[str], label: str) -> str:
    text = str(value or "")
    if not DATE_RE.match(text):
        errors.append(f"{label}: {field} must be YYYY-MM-DD")
        return ""
    try:
        date.fromisoformat(text)
    except ValueError:
        errors.append(f"{label}: {field} is not a real date")
        return ""
    return text


def validate_offer(item: dict[str, Any], today: str, errors: list[str], require_current: bool) -> None:
    oid = str(item.get("id") or "").strip()
    label = f"offer {oid or '?'}"
    if not oid:
        errors.append("empty offer id")
        return
    for field in ("brand", "value", "line", "details", "type", "url", "erid"):
        if not str(item.get(field) or "").strip():
            errors.append(f"{label}: empty {field}")
    kind = str(item.get("type") or "")
    if kind and kind not in TYPES:
        errors.append(f"{label}: unknown type {kind}")
    valid_from = check_date(item.get("validFrom"), "validFrom", errors, label)
    until = check_date(item.get("until"), "until", errors, label)
    if valid_from and until and until < valid_from:
        errors.append(f"{label}: until is before validFrom")
    if require_current and until and until < today:
        errors.append(f"{label}: until {until} is before {today}")
    url = str(item.get("url") or "")
    erid = str(item.get("erid") or "")
    if url and not url.startswith("https://"):
        errors.append(f"{label}: url must be https")
    if erid and f"erid={erid}" not in url:
        errors.append(f"{label}: url must contain erid={erid}")
    code = str(item.get("code") or "").strip()
    if code:
        if code in BANNED_CODES:
            errors.append(f"{label}: banned promo code")
        checked = str(item.get("checkedAt") or "").strip()
        source = str(item.get("codeSource") or item.get("source") or "").strip()
        if not checked:
            errors.append(f"{label}: code needs checkedAt")
        else:
            check_date(checked, "checkedAt", errors, label)
        if not source:
            errors.append(f"{label}: code needs codeSource")
    blob = json.dumps(item, ensure_ascii=False)
    if "SHARJAH26" in blob:
        errors.append(f"{label}: contains SHARJAH26")


def validate_overrides(overrides: dict[str, Any], offer_ids: set[str], errors: list[str]) -> None:
    if not isinstance(overrides, dict):
        errors.append("overrides must be an object")
        return
    for oid, row in overrides.items():
        label = f"override {oid}"
        if oid not in offer_ids:
            errors.append(f"{label}: unknown offer id")
        if not isinstance(row, dict):
            errors.append(f"{label}: must be {{ code, checkedAt, source }}")
            continue
        code = str(row.get("code") or "").strip()
        if not code:
            errors.append(f"{label}: empty code")
        if code in BANNED_CODES:
            errors.append(f"{label}: banned promo code")
        checked = str(row.get("checkedAt") or "").strip()
        source = str(row.get("source") or "").strip()
        if not checked:
            errors.append(f"{label}: missing checkedAt")
        else:
            check_date(checked, "checkedAt", errors, label)
        if not source:
            errors.append(f"{label}: missing source")
        if "SHARJAH26" in json.dumps(row, ensure_ascii=False):
            errors.append(f"{label}: contains SHARJAH26")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Validate Travelpayouts offers and promo overrides")
    parser.add_argument("--dump", type=Path, help="JSON dump of offers to validate")
    parser.add_argument("--offers-js", type=Path, default=OFFERS_JS)
    parser.add_argument("--overrides-js", type=Path, default=OVERRIDES_JS)
    parser.add_argument("--today", default="", help="YYYY-MM-DD, default Europe/Moscow today")
    parser.add_argument("--allow-expired", action="store_true", help="do not fail expired until dates")
    args = parser.parse_args(argv)

    today = args.today or moscow_today()
    if not DATE_RE.match(today):
        print("today must be YYYY-MM-DD", file=sys.stderr)
        return 2

    errors: list[str] = []
    try:
        js_offers = extract_offers_from_js(args.offers_js.read_text(encoding="utf-8"))
        overrides = extract_overrides(args.overrides_js.read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print(str(exc), file=sys.stderr)
        return 1

    if not js_offers:
        errors.append("promo_offers.js has no offer() rows")

    ids = [str(item.get("id") or "") for item in js_offers]
    if len(ids) != len(set(ids)):
        errors.append("duplicate offer id in promo_offers.js")

    require_current = not args.allow_expired
    for item in js_offers:
        # JS keeps expired rows; the Mini App hides them by until in Europe/Moscow.
        validate_offer(item, today, errors, require_current=False)

    validate_overrides(overrides, set(ids), errors)

    if args.dump:
        try:
            dump_rows = load_dump(args.dump)
        except (OSError, ValueError, json.JSONDecodeError) as exc:
            print(str(exc), file=sys.stderr)
            return 1
        if not dump_rows:
            errors.append("dump is empty")
        dump_ids: set[str] = set()
        for item in dump_rows:
            if not isinstance(item, dict):
                errors.append("dump row is not an object")
                continue
            oid = str(item.get("id") or "")
            if oid in dump_ids:
                errors.append(f"duplicate dump id {oid}")
            dump_ids.add(oid)
            validate_offer(item, today, errors, require_current=require_current)

    js_text = args.offers_js.read_text(encoding="utf-8")
    over_text = args.overrides_js.read_text(encoding="utf-8")
    if "SHARJAH26" in js_text or "SHARJAH26" in over_text:
        errors.append("SHARJAH26 is present in promo files")

    if errors:
        for line in errors:
            print(line, file=sys.stderr)
        return 1
    print(f"ok: {len(js_offers)} offers, {len(overrides)} overrides, today {today}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
