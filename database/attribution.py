"""Source labels from Telegram /start, Mini App links and the landing page.

The label is a short campaign tag, not personal data. It is stored in the
existing user_states JSON so a new profile column is not required.
"""

from __future__ import annotations

import json
import re
from typing import Any, Optional

SUB_ID_RE = re.compile(r"^[a-zA-Z0-9_-]{1,64}$")
PARTNER_SUB_ID_RE = re.compile(r"^[a-z0-9_]+$")
DEFAULT_PARTNER_SUB_ID = "miniapp_route"


def clean_sub_id(raw: Any) -> str:
    """Keep a campaign tag. Drop empty, oversized and non-tag values."""
    if raw is None:
        return ""
    value = str(raw).strip()
    if not SUB_ID_RE.fullmatch(value):
        return ""
    return value


def partner_sub_id(raw: Any, fallback: str = DEFAULT_PARTNER_SUB_ID) -> str:
    """Travelpayouts currently accepts [a-z0-9_]. Keep the marker path unchanged."""
    cleaned = clean_sub_id(raw)
    if not cleaned:
        return fallback
    mapped = cleaned.lower().replace("-", "_")
    if PARTNER_SUB_ID_RE.fullmatch(mapped):
        return mapped
    return fallback


def is_screen_payload(raw: Any) -> bool:
    """Deep-link screens stay screens. Campaign tags are not screens."""
    value = str(raw or "").strip()
    if not value:
        return False
    from api.miniapp_http import normalize_screen

    if value == "trip":
        return True
    return normalize_screen(value) == value


def start_payload(text: str | None) -> str:
    parts = (text or "").split(maxsplit=1)
    if len(parts) < 2:
        return ""
    return parts[1].strip()


def attribution_from_start(text: str | None) -> str:
    payload = start_payload(text)
    if not payload or is_screen_payload(payload):
        return ""
    return clean_sub_id(payload)


def screen_from_payload(text: str | None) -> str:
    payload = start_payload(text)
    if payload and is_screen_payload(payload):
        from api.miniapp_http import normalize_screen

        return normalize_screen(payload)
    return ""


def _state_data(raw: Any) -> dict:
    if isinstance(raw, dict):
        return dict(raw)
    if isinstance(raw, str) and raw:
        try:
            parsed = json.loads(raw)
        except json.JSONDecodeError:
            return {}
        if isinstance(parsed, dict):
            return parsed
    return {}


async def read_user_sub_id(telegram_id: int) -> str:
    from database.client import db

    records = await db.select("user_states", {"user_id": f"eq.{telegram_id}"})
    if not records:
        return ""
    return clean_sub_id(_state_data(records[0].get("data")).get("sub_id"))


async def remember_user_sub_id(telegram_id: int, sub_id: str) -> str:
    """Write the label into user_states.data and keep the rest of the FSM payload."""
    cleaned = clean_sub_id(sub_id)
    if not cleaned:
        return await read_user_sub_id(telegram_id)
    from datetime import datetime, timezone

    from database.client import db

    records = await db.select("user_states", {"user_id": f"eq.{telegram_id}"})
    current = records[0] if records else {}
    data = _state_data(current.get("data"))
    data["sub_id"] = cleaned
    row = {
        "user_id": telegram_id,
        "data": data,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    if current.get("state") is not None:
        row["state"] = current.get("state")
    await db.upsert(table="user_states", data=row, on_conflict="user_id")
    return cleaned


async def stored_sub_id(store: Any, telegram_id: int) -> str:
    reader = getattr(store, "read_sub_id", None)
    if callable(reader):
        return clean_sub_id(await reader(telegram_id))
    try:
        return await read_user_sub_id(telegram_id)
    except Exception:
        return ""


async def persist_sub_id(store: Any, telegram_id: int, sub_id: Optional[str]) -> str:
    cleaned = clean_sub_id(sub_id)
    writer = getattr(store, "save_sub_id", None)
    if cleaned and callable(writer):
        return clean_sub_id(await writer(telegram_id, cleaned))
    if cleaned:
        try:
            return await remember_user_sub_id(telegram_id, cleaned)
        except Exception:
            return cleaned
    return await stored_sub_id(store, telegram_id)
