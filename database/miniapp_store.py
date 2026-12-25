"""Mini App profile, trip, checklist progress, inaccuracy reports, memo feedback and support requests.

Production writes go to the existing Supabase project with the service-role key.
Local runs without that key use a JSON file so the app still works against the
real country data. The browser never receives the service-role key.
"""

from __future__ import annotations

import json
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Protocol
from uuid import uuid4
from zoneinfo import ZoneInfo

import httpx

from config.settings import settings

ROOT = Path(__file__).resolve().parents[1]
LOCAL_STORE_PATH = ROOT / "miniapp" / ".local-data" / "store.json"


class StoreError(Exception):
    pass


def supabase_is_configured() -> bool:
    url = (settings.SUPABASE_URL or "").strip().lower()
    key = (settings.SUPABASE_KEY or "").strip()
    if not url.startswith("https://"):
        return False
    if any(token in url for token in ("localhost", "127.0.0.1", "your-project", "example.com")):
        return False
    if not key or key.startswith("mock") or "your-" in key or "your_" in key:
        return False
    return True


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def citizenship_value(fields: Dict[str, Any]) -> str:
    """Only a Russian passport is offered. Missing values stay on that default."""
    value = fields.get("citizenship") or "ru"
    if value != "ru":
        raise ValueError("Пока доступно только гражданство РФ.")
    return "ru"


def profile_row(telegram_id: int, fields: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "telegram_id": telegram_id,
        "bank_id": fields["bank_id"],
        "departure_city_id": fields["departure_city_id"],
        "favorite_countries": list(fields.get("favorite_countries") or []),
        "notify_checklist": bool(fields.get("notify_checklist", True)),
        "notify_trip": bool(fields.get("notify_trip", True)),
        "notify_alerts": bool(fields.get("notify_alerts", False)),
        "consent_given": bool(fields.get("consent_given")),
        "onboarding_completed": bool(fields.get("onboarding_completed")),
        "intro_seen": bool(fields.get("intro_seen")),
        "citizenship": citizenship_value(fields),
        "updated_at": _now(),
    }


def trip_row(telegram_id: int, fields: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "telegram_id": telegram_id,
        "destination_slug": fields["destination_slug"],
        "departure_city_id": fields.get("departure_city_id"),
        "depart_date": fields.get("depart_date"),
        "return_date": fields.get("return_date"),
        "updated_at": _now(),
    }


MEMO_FEEDBACK_CATEGORY = "pdf"
MEMO_FEEDBACK_TEMPLATE = "v4_branded"
MEMO_FEEDBACK_MAX_CHARS = 2000
SUPPORT_MAX_CHARS = 2000
SUPPORT_MAX_SCREEN_CHARS = 120
SUPPORT_MAX_SCREENSHOT_BYTES = 2_000_000
SUPPORT_MAX_PDF_BYTES = 3_000_000
SUPPORT_MAX_ATTACHMENTS = 4
SUPPORT_SCREENSHOT_MIMES = frozenset({"image/png", "image/jpeg", "image/webp"})
SUPPORT_PDF_MIME = "application/pdf"


def memo_feedback_row(telegram_id: int, fields: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "id": str(fields.get("id") or uuid4()),
        "telegram_id": telegram_id,
        "category": MEMO_FEEDBACK_CATEGORY,
        "template_version": MEMO_FEEDBACK_TEMPLATE,
        "body": fields.get("body") or "",
        "trip_id": fields.get("trip_id") or None,
        "country_slug": fields.get("country_slug") or None,
        "created_at": fields.get("created_at") or _now(),
    }


def public_memo_feedback(row: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if not row:
        return None
    return {
        "id": row.get("id"),
        "category": row.get("category") or MEMO_FEEDBACK_CATEGORY,
        "template_version": row.get("template_version") or MEMO_FEEDBACK_TEMPLATE,
    }


SUPPORT_STATUSES = frozenset({"open", "waiting_user", "closed"})
SUPPORT_SENDERS = frozenset({"user", "admin", "ai"})


_MOSCOW = ZoneInfo("Europe/Moscow")
_UUID_HEX = frozenset("0123456789abcdef")


def support_ticket_hex(request_id: Any) -> str:
    return str(request_id or "").strip().replace("-", "").lower()


def support_ticket_code(request_id: Any) -> str:
    raw = str(request_id or "").strip()
    hex_id = support_ticket_hex(raw)
    if len(hex_id) >= 6 and all(ch in _UUID_HEX for ch in hex_id):
        return f"#S-{hex_id[:6].upper()}"
    return f"#S-{raw}" if raw else ""


def support_lookup_id(request_id: Any) -> str:
    value = str(request_id or "").strip()
    if value.upper().startswith("#S-"):
        value = value[3:].strip()
    return value


def is_support_uuid(value: str) -> bool:
    text = str(value or "").strip()
    parts = text.split("-")
    if len(parts) != 5:
        return False
    lengths = (8, 4, 4, 4, 12)
    return all(len(part) == size and all(ch in "0123456789abcdefABCDEF" for ch in part) for part, size in zip(parts, lengths))


def support_prefix_bounds(request_id: Any) -> Optional[tuple]:
    hex_id = support_ticket_hex(support_lookup_id(request_id))
    if len(hex_id) != 6 or any(ch not in _UUID_HEX for ch in hex_id):
        return None
    start = f"{hex_id}00-0000-0000-0000-000000000000"
    nxt = int(hex_id, 16) + 1
    end = None if nxt > 0xFFFFFF else f"{nxt:06x}00-0000-0000-0000-000000000000"
    return start, end


def support_moscow_date(value: Any) -> str:
    parsed = None
    text = str(value or "").strip()
    if text.endswith("Z"):
        text = text[:-1] + "+00:00"
    if text:
        try:
            parsed = datetime.fromisoformat(text)
        except ValueError:
            parsed = None
    if parsed is None:
        parsed = datetime.now(timezone.utc)
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(_MOSCOW).strftime("%d.%m.%Y")


def support_user_title(number: int, created_at: Any) -> str:
    return f"Обращение #{int(number)} · {support_moscow_date(created_at)}"


def support_numbers_for_rows(rows: List[Dict[str, Any]]) -> Dict[str, int]:
    ordered = sorted(
        rows,
        key=lambda row: (str(row.get("created_at") or ""), str(row.get("id") or "")),
    )
    return {str(row.get("id")): index + 1 for index, row in enumerate(ordered) if row.get("id")}


def attach_support_user_label(payload: Optional[Dict[str, Any]], number: Optional[int], created_at: Any) -> Optional[Dict[str, Any]]:
    if not payload or not number:
        return payload
    title = support_user_title(int(number), created_at)
    payload["number"] = int(number)
    payload["label"] = title
    payload["title"] = title
    return payload


def support_request_row(telegram_id: int, fields: Dict[str, Any]) -> Dict[str, Any]:
    screenshot_bytes = fields.get("screenshot_bytes")
    created = fields.get("created_at") or _now()
    status = fields.get("status") if fields.get("status") in SUPPORT_STATUSES else "open"
    return {
        "id": str(fields.get("id") or uuid4()),
        "telegram_id": telegram_id,
        "body": fields.get("body") or "",
        "screen": fields.get("screen") or "",
        "screenshot_name": fields.get("screenshot_name") or None,
        "screenshot_mime": fields.get("screenshot_mime") or None,
        "screenshot_bytes": int(screenshot_bytes) if screenshot_bytes else None,
        "status": status,
        "created_at": created,
        "updated_at": fields.get("updated_at") or created,
        "closed_at": fields.get("closed_at") or None,
    }


def public_support_request(row: Optional[Dict[str, Any]], *, number: Optional[int] = None) -> Optional[Dict[str, Any]]:
    if not row:
        return None
    request_id = row.get("id")
    payload = {
        "id": request_id,
        "code": support_ticket_code(request_id) if request_id else "",
        "screen": row.get("screen") or "",
        "status": row.get("status") or "open",
        "has_screenshot": bool(row.get("screenshot_name") or row.get("screenshot_bytes")),
        "created_at": row.get("created_at"),
        "updated_at": row.get("updated_at") or row.get("created_at"),
    }
    return attach_support_user_label(payload, number, row.get("created_at"))


def support_message_row(telegram_id: int, fields: Dict[str, Any]) -> Dict[str, Any]:
    sender = fields.get("sender") if fields.get("sender") in SUPPORT_SENDERS else "user"
    return {
        "request_id": str(fields.get("request_id") or ""),
        "telegram_id": telegram_id,
        "sender": sender,
        "text": fields.get("text") or "",
        "telegram_file_id": fields.get("telegram_file_id") or None,
        "mime_type": fields.get("mime_type") or None,
        "telegram_message_id": fields.get("telegram_message_id") or None,
        "created_at": fields.get("created_at") or _now(),
    }


def public_support_message(row: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if not row:
        return None
    return {
        "id": row.get("id"),
        "request_id": row.get("request_id"),
        "sender": row.get("sender") or "user",
        "text": row.get("text") or "",
        "has_screenshot": bool(row.get("telegram_file_id") or row.get("screenshot_data_url") or row.get("mime_type")),
        "has_attachment": bool(row.get("telegram_file_id") or row.get("screenshot_data_url") or row.get("mime_type")),
        "mime_type": row.get("mime_type") or None,
        "created_at": row.get("created_at"),
    }


def last_staff_support_message(messages: Optional[List[Dict[str, Any]]] = None) -> Optional[Dict[str, Any]]:
    found = None
    for item in messages or []:
        if not item:
            continue
        if str(item.get("sender") or "user") in {"admin", "ai"}:
            found = item
    return found


def public_support_list_item(
    row: Dict[str, Any],
    messages_count: int = 0,
    *,
    number: Optional[int] = None,
    messages: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    request_id = row.get("id")
    preview = str(row.get("body") or row.get("preview") or "").strip()
    last_staff = last_staff_support_message(messages)
    payload = {
        "id": request_id,
        "code": support_ticket_code(request_id),
        "status": row.get("status") or "open",
        "screen": row.get("screen") or "",
        "preview": preview[:140],
        "created_at": row.get("created_at"),
        "updated_at": row.get("updated_at") or row.get("created_at"),
        "messages_count": int(messages_count or 0),
        "last_admin_message_at": (last_staff or {}).get("created_at"),
        "last_admin_message_id": (last_staff or {}).get("id"),
    }
    return attach_support_user_label(payload, number, row.get("created_at")) or payload


def progress_row(telegram_id: int, fields: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "telegram_id": telegram_id,
        "item_id": fields["item_id"],
        "instruction_id": fields.get("instruction_id"),
        "kind": fields.get("kind") or "step",
        "completed": bool(fields.get("completed")),
        "updated_at": _now(),
    }


def public_profile(row: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if not row:
        return None
    favorites = row.get("favorite_countries") or []
    if isinstance(favorites, str):
        try:
            favorites = json.loads(favorites)
        except json.JSONDecodeError:
            favorites = []
    return {
        "bank_id": row.get("bank_id"),
        "departure_city_id": row.get("departure_city_id"),
        "favorite_countries": list(favorites),
        "notify_checklist": bool(row.get("notify_checklist", True)),
        "notify_trip": bool(row.get("notify_trip", True)),
        "notify_alerts": bool(row.get("notify_alerts", False)),
        "consent_given": bool(row.get("consent_given")),
        "onboarding_completed": bool(row.get("onboarding_completed")),
        "intro_seen": bool(row.get("intro_seen")),
        "citizenship": row.get("citizenship") or "ru",
    }


def public_trip(row: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if not row:
        return None
    return {
        "destination_slug": row.get("destination_slug"),
        "departure_city_id": row.get("departure_city_id"),
        "depart_date": row.get("depart_date"),
        "return_date": row.get("return_date"),
    }


def public_progress(rows: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    items = []
    for row in rows:
        items.append({
            "item_id": row.get("item_id"),
            "instruction_id": row.get("instruction_id"),
            "kind": row.get("kind") or "step",
            "completed": bool(row.get("completed")),
        })
    return items


class Rest(Protocol):
    async def select(self, table: str, params: Dict[str, str]) -> List[Dict[str, Any]]:
        ...

    async def upsert(self, table: str, data: Dict[str, Any], on_conflict: str) -> Dict[str, Any]:
        ...

    async def insert(self, table: str, data: Dict[str, Any]) -> Dict[str, Any]:
        ...

    async def update(self, table: str, data: Dict[str, Any], params: Dict[str, str]) -> List[Dict[str, Any]]:
        ...

    async def delete(self, table: str, params: Dict[str, str]) -> List[Dict[str, Any]]:
        ...


class HttpxRest:
    def __init__(self, url: str, key: str):
        self.rest = url.rstrip("/") + "/rest/v1"
        self.headers = {
            "apikey": key,
            "Authorization": f"Bearer {key}",
            "Content-Type": "application/json",
        }

    async def select(self, table: str, params: Dict[str, str]) -> List[Dict[str, Any]]:
        return await self._request("GET", table, params=params)

    async def upsert(self, table: str, data: Dict[str, Any], on_conflict: str) -> Dict[str, Any]:
        headers = dict(self.headers)
        headers["Prefer"] = "resolution=merge-duplicates,return=representation"
        rows = await self._request(
            "POST",
            table,
            params={"on_conflict": on_conflict},
            json_body=data,
            headers=headers,
        )
        if isinstance(rows, list) and rows:
            return rows[0]
        return data

    async def insert(self, table: str, data: Dict[str, Any]) -> Dict[str, Any]:
        headers = dict(self.headers)
        headers["Prefer"] = "return=representation"
        rows = await self._request("POST", table, json_body=data, headers=headers)
        if isinstance(rows, list) and rows:
            return rows[0]
        return data

    async def update(self, table: str, data: Dict[str, Any], params: Dict[str, str]) -> List[Dict[str, Any]]:
        headers = dict(self.headers)
        headers["Prefer"] = "return=representation"
        rows = await self._request("PATCH", table, params=params, json_body=data, headers=headers)
        if isinstance(rows, list):
            return rows
        return []

    async def delete(self, table: str, params: Dict[str, str]) -> List[Dict[str, Any]]:
        headers = dict(self.headers)
        headers["Prefer"] = "return=minimal"
        await self._request("DELETE", table, params=params, headers=headers)
        return []

    async def _request(
        self,
        method: str,
        table: str,
        *,
        params: Optional[Dict[str, str]] = None,
        json_body: Any = None,
        headers: Optional[Dict[str, str]] = None,
    ) -> Any:
        try:
            async with httpx.AsyncClient(timeout=12) as client:
                response = await client.request(
                    method,
                    f"{self.rest}/{table}",
                    params=params,
                    json=json_body,
                    headers=headers or self.headers,
                )
                response.raise_for_status()
        except httpx.HTTPError as exc:
            raise StoreError("Не удалось сохранить данные. Проверьте миграцию Supabase и ключ.") from exc
        if not response.content:
            return []
        return response.json()


class SupabaseMiniappStore:
    def __init__(self, rest: Rest):
        self.rest = rest

    async def get_bundle(self, telegram_id: int) -> Dict[str, Any]:
        eq = {"telegram_id": f"eq.{telegram_id}"}
        profiles = await self.rest.select("miniapp_profiles", eq)
        trips = await self.rest.select("miniapp_trips", eq)
        progress = await self.rest.select("miniapp_progress", eq)
        profile = public_profile(profiles[0] if profiles else None)
        return {
            "profile": profile,
            "trip": public_trip(trips[0] if trips else None),
            "progress": public_progress(progress),
            "intro_seen": bool(profile and profile.get("intro_seen")),
            "sub_id": await self.read_sub_id(telegram_id),
        }

    async def read_sub_id(self, telegram_id: int) -> str:
        from database.attribution import clean_sub_id, _state_data

        rows = await self.rest.select("user_states", {"user_id": f"eq.{telegram_id}"})
        if not rows:
            return ""
        return clean_sub_id(_state_data(rows[0].get("data")).get("sub_id"))

    async def save_sub_id(self, telegram_id: int, sub_id: str) -> str:
        from database.attribution import _state_data, clean_sub_id

        cleaned = clean_sub_id(sub_id)
        if not cleaned:
            return await self.read_sub_id(telegram_id)
        rows = await self.rest.select("user_states", {"user_id": f"eq.{telegram_id}"})
        current = rows[0] if rows else {}
        data = _state_data(current.get("data"))
        data["sub_id"] = cleaned
        row = {
            "user_id": telegram_id,
            "data": data,
            "updated_at": _now(),
        }
        if current.get("state") is not None:
            row["state"] = current.get("state")
        await self.rest.upsert("user_states", row, "user_id")
        return cleaned

    async def save_profile(self, telegram_id: int, fields: Dict[str, Any]) -> Dict[str, Any]:
        fields = dict(fields)
        existing = await self.rest.select("miniapp_profiles", {"telegram_id": f"eq.{telegram_id}"})
        if existing and existing[0].get("intro_seen"):
            fields["intro_seen"] = True
        row = profile_row(telegram_id, fields)
        saved = await self.rest.upsert("miniapp_profiles", row, "telegram_id")
        return public_profile(saved) or public_profile(row)

    async def mark_intro_seen(self, telegram_id: int) -> Dict[str, Any]:
        existing = await self.rest.select("miniapp_profiles", {"telegram_id": f"eq.{telegram_id}"})
        if existing:
            fields = dict(existing[0])
            fields["intro_seen"] = True
        else:
            fields = {
                "bank_id": None,
                "departure_city_id": None,
                "favorite_countries": [],
                "notify_checklist": True,
                "notify_trip": True,
                "notify_alerts": False,
                "consent_given": False,
                "onboarding_completed": False,
                "intro_seen": True,
            }
        row = profile_row(telegram_id, fields)
        saved = await self.rest.upsert("miniapp_profiles", row, "telegram_id")
        profile = public_profile(saved) or public_profile(row)
        return {"intro_seen": True, "profile": profile}

    async def save_trip(self, telegram_id: int, fields: Dict[str, Any]) -> Dict[str, Any]:
        row = trip_row(telegram_id, fields)
        saved = await self.rest.upsert("miniapp_trips", row, "telegram_id")
        return public_trip(saved) or public_trip(row)

    async def save_progress(self, telegram_id: int, fields: Dict[str, Any]) -> Dict[str, Any]:
        row = progress_row(telegram_id, fields)
        saved = await self.rest.upsert("miniapp_progress", row, "telegram_id,item_id")
        return public_progress([saved])[0]

    async def add_report(self, telegram_id: int, fields: Dict[str, Any]) -> Dict[str, Any]:
        row = {
            "id": str(uuid4()),
            "telegram_id": telegram_id,
            "fact_id": fields["fact_id"],
            "country_slug": fields.get("country_slug"),
            "section_key": fields.get("section_key"),
            "instruction_id": fields.get("instruction_id"),
            "fact_text": fields.get("fact_text") or "",
            "comment": fields.get("comment") or "",
            "created_at": _now(),
        }
        saved = await self.rest.insert("miniapp_fact_reports", row)
        return {"id": saved.get("id") or row["id"], "fact_id": row["fact_id"]}

    async def add_memo_feedback(self, telegram_id: int, fields: Dict[str, Any]) -> Dict[str, Any]:
        row = memo_feedback_row(telegram_id, fields)
        saved = await self.rest.insert("miniapp_memo_feedback", row)
        return public_memo_feedback(saved) or public_memo_feedback(row)

    async def add_support_request(self, telegram_id: int, fields: Dict[str, Any]) -> Dict[str, Any]:
        row = support_request_row(telegram_id, fields)
        saved = await self.rest.insert("miniapp_support_requests", row)
        public = public_support_request(saved) or public_support_request(row)
        await self.add_support_message(telegram_id, {
            "request_id": (public or {}).get("id") or row["id"],
            "sender": "user",
            "text": row["body"],
            "mime_type": row.get("screenshot_mime"),
        })
        labeled = await self.labeled_support_request(telegram_id, (public or {}).get("id") or row["id"])
        return labeled or public

    async def get_support_request(self, request_id: str) -> Optional[Dict[str, Any]]:
        needle = support_lookup_id(request_id)
        if is_support_uuid(needle):
            rows = await self.rest.select("miniapp_support_requests", {"id": f"eq.{needle}"})
            return rows[0] if rows else None
        bounds = support_prefix_bounds(needle)
        if not bounds:
            return None
        start, end = bounds
        params = {"id": f"gte.{start}"} if not end else {"and": f"(id.gte.{start},id.lt.{end})"}
        rows = await self.rest.select("miniapp_support_requests", params)
        matches = [
            row for row in rows
            if support_ticket_hex(row.get("id")).startswith(support_ticket_hex(needle))
        ]
        return matches[0] if len(matches) == 1 else None

    async def labeled_support_request(self, telegram_id: int, request_id: str) -> Optional[Dict[str, Any]]:
        row = await self.get_support_request(request_id)
        if not row or int(row.get("telegram_id") or 0) != int(telegram_id):
            return public_support_request(row) if row else None
        listed = await self.list_support_requests(telegram_id)
        public = public_support_request(row)
        for item in listed:
            if str(item.get("id")) == str(row.get("id")):
                public = public_support_request(row, number=item.get("number"))
                break
        return public

    async def list_support_requests(self, telegram_id: int) -> List[Dict[str, Any]]:
        rows = await self.rest.select(
            "miniapp_support_requests",
            {"telegram_id": f"eq.{telegram_id}", "order": "updated_at.desc"},
        )
        numbers = support_numbers_for_rows(rows)
        items = []
        for row in rows:
            messages = await self.list_support_messages(str(row.get("id") or ""))
            items.append(public_support_list_item(
                row,
                len(messages),
                number=numbers.get(str(row.get("id"))),
                messages=messages,
            ))
        return items

    async def update_support_request(self, request_id: str, fields: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        payload = dict(fields)
        payload["updated_at"] = payload.get("updated_at") or _now()
        rows = await self.rest.update("miniapp_support_requests", payload, {"id": f"eq.{request_id}"})
        return rows[0] if rows else None

    async def add_support_message(self, telegram_id: int, fields: Dict[str, Any]) -> Dict[str, Any]:
        row = support_message_row(telegram_id, fields)
        saved = await self.rest.insert("miniapp_support_messages", row)
        return public_support_message(saved) or public_support_message(row) or {}

    async def list_support_messages(self, request_id: str) -> List[Dict[str, Any]]:
        rows = await self.rest.select(
            "miniapp_support_messages",
            {"request_id": f"eq.{request_id}", "order": "created_at.asc"},
        )
        return [public_support_message(row) or {} for row in rows]

    async def get_support_message(self, message_id: Any) -> Optional[Dict[str, Any]]:
        rows = await self.rest.select("miniapp_support_messages", {"id": f"eq.{message_id}"})
        return rows[0] if rows else None

    async def patch_support_message(self, message_id: Any, fields: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        rows = await self.rest.update("miniapp_support_messages", fields, {"id": f"eq.{message_id}"})
        return rows[0] if rows else None

    async def latest_support_request(self, telegram_id: int) -> Optional[Dict[str, Any]]:
        rows = await self.rest.select(
            "miniapp_support_requests",
            {"telegram_id": f"eq.{telegram_id}", "order": "updated_at.desc"},
        )
        active = [row for row in rows if (row.get("status") or "open") in {"open", "waiting_user"}]
        if active:
            return active[0]
        return rows[0] if rows else None

    async def get_support_topic(self, telegram_id: int) -> Optional[Dict[str, Any]]:
        rows = await self.rest.select("support_user_topics", {"telegram_id": f"eq.{telegram_id}"})
        return rows[0] if rows else None

    async def get_support_topic_by_thread(self, group_chat_id: int, topic_id: int) -> Optional[Dict[str, Any]]:
        rows = await self.rest.select(
            "support_user_topics",
            {"group_chat_id": f"eq.{group_chat_id}", "topic_id": f"eq.{topic_id}"},
        )
        return rows[0] if rows else None

    async def save_support_topic(self, telegram_id: int, fields: Dict[str, Any]) -> Dict[str, Any]:
        existing = await self.get_support_topic(telegram_id)
        row = {
            "telegram_id": telegram_id,
            "group_chat_id": int(fields["group_chat_id"]),
            "topic_id": int(fields["topic_id"]),
            "topic_title": fields.get("topic_title") or "",
            "updated_at": _now(),
        }
        last_push = fields.get("last_push_message_id")
        if last_push in (None, "") and existing:
            last_push = existing.get("last_push_message_id")
        if last_push not in (None, ""):
            row["last_push_message_id"] = int(last_push)
        return await self.rest.upsert("support_user_topics", row, "telegram_id")

    async def save_support_push_id(self, telegram_id: int, message_id: int) -> Optional[Dict[str, Any]]:
        existing = await self.get_support_topic(telegram_id)
        if not existing:
            return None
        rows = await self.rest.update(
            "support_user_topics",
            {"last_push_message_id": int(message_id), "updated_at": _now()},
            {"telegram_id": f"eq.{telegram_id}"},
        )
        return rows[0] if rows else existing

    async def add_fact_check_decision(self, fields: Dict[str, Any]) -> Dict[str, Any]:
        row = {
            "country": fields.get("country") or "",
            "fact_ref": fields.get("fact_ref") or "",
            "decision_text": fields.get("decision_text") or "",
            "admin_telegram_id": int(fields["admin_telegram_id"]),
            "source_chat_id": fields.get("source_chat_id"),
            "source_message_id": fields.get("source_message_id"),
            "created_at": _now(),
        }
        return await self.rest.insert("fact_check_decisions", row)

    async def delete_user(self, telegram_id: int) -> None:
        eq = {"telegram_id": f"eq.{telegram_id}"}
        await self.rest.delete("miniapp_progress", eq)
        await self.rest.delete("miniapp_fact_reports", eq)
        await self.rest.delete("miniapp_memo_feedback", eq)
        await self.rest.delete("miniapp_support_messages", eq)
        await self.rest.delete("miniapp_support_requests", eq)
        await self.rest.delete("support_user_topics", eq)
        await self.rest.delete("miniapp_trips", eq)
        await self.rest.delete("miniapp_profiles", eq)


class FileMiniappStore:
    def __init__(self, path: Path):
        self.path = path
        self._lock = threading.Lock()

    def _read(self) -> Dict[str, Any]:
        if not self.path.exists():
            return {
                "profiles": {},
                "trips": {},
                "progress": {},
                "reports": [],
                "feedback": [],
                "support": [],
                "support_messages": [],
                "support_topics": {},
                "fact_decisions": [],
                "sub_ids": {},
                "support_message_seq": 0,
            }
        try:
            data = json.loads(self.path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            raise StoreError("Локальное хранилище повреждено.") from exc
        data.setdefault("feedback", [])
        data.setdefault("support", [])
        data.setdefault("support_messages", [])
        data.setdefault("support_topics", {})
        data.setdefault("fact_decisions", [])
        data.setdefault("sub_ids", {})
        data.setdefault("support_message_seq", 0)
        return data

    def _write(self, data: Dict[str, Any]) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")

    async def get_bundle(self, telegram_id: int) -> Dict[str, Any]:
        key = str(telegram_id)
        with self._lock:
            data = self._read()
        profile = public_profile(data["profiles"].get(key))
        return {
            "profile": profile,
            "trip": public_trip(data["trips"].get(key)),
            "progress": public_progress(list((data["progress"].get(key) or {}).values())),
            "intro_seen": bool(profile and profile.get("intro_seen")),
            "sub_id": await self.read_sub_id(telegram_id),
        }

    async def read_sub_id(self, telegram_id: int) -> str:
        from database.attribution import clean_sub_id

        key = str(telegram_id)
        with self._lock:
            data = self._read()
        return clean_sub_id((data.get("sub_ids") or {}).get(key))

    async def save_sub_id(self, telegram_id: int, sub_id: str) -> str:
        from database.attribution import clean_sub_id

        cleaned = clean_sub_id(sub_id)
        if not cleaned:
            return await self.read_sub_id(telegram_id)
        key = str(telegram_id)
        with self._lock:
            data = self._read()
            data.setdefault("sub_ids", {})[key] = cleaned
            self._write(data)
        return cleaned

    async def save_profile(self, telegram_id: int, fields: Dict[str, Any]) -> Dict[str, Any]:
        fields = dict(fields)
        key = str(telegram_id)
        with self._lock:
            data = self._read()
            previous = data["profiles"].get(key) or {}
            if previous.get("intro_seen"):
                fields["intro_seen"] = True
            row = profile_row(telegram_id, fields)
            data["profiles"][key] = row
            self._write(data)
        return public_profile(row)

    async def mark_intro_seen(self, telegram_id: int) -> Dict[str, Any]:
        key = str(telegram_id)
        with self._lock:
            data = self._read()
            previous = data["profiles"].get(key)
            if previous:
                previous["intro_seen"] = True
                previous["updated_at"] = _now()
                row = previous
            else:
                row = profile_row(telegram_id, {
                    "bank_id": None,
                    "departure_city_id": None,
                    "favorite_countries": [],
                    "consent_given": False,
                    "onboarding_completed": False,
                    "intro_seen": True,
                })
            data["profiles"][key] = row
            self._write(data)
        return {"intro_seen": True, "profile": public_profile(row)}

    async def save_trip(self, telegram_id: int, fields: Dict[str, Any]) -> Dict[str, Any]:
        row = trip_row(telegram_id, fields)
        key = str(telegram_id)
        with self._lock:
            data = self._read()
            data["trips"][key] = row
            self._write(data)
        return public_trip(row)

    async def save_progress(self, telegram_id: int, fields: Dict[str, Any]) -> Dict[str, Any]:
        row = progress_row(telegram_id, fields)
        key = str(telegram_id)
        with self._lock:
            data = self._read()
            bucket = data["progress"].setdefault(key, {})
            bucket[row["item_id"]] = row
            self._write(data)
        return public_progress([row])[0]

    async def add_report(self, telegram_id: int, fields: Dict[str, Any]) -> Dict[str, Any]:
        row = {
            "id": str(uuid4()),
            "telegram_id": telegram_id,
            "fact_id": fields["fact_id"],
            "country_slug": fields.get("country_slug"),
            "section_key": fields.get("section_key"),
            "instruction_id": fields.get("instruction_id"),
            "fact_text": fields.get("fact_text") or "",
            "comment": fields.get("comment") or "",
            "created_at": _now(),
        }
        with self._lock:
            data = self._read()
            data["reports"].append(row)
            self._write(data)
        return {"id": row["id"], "fact_id": row["fact_id"]}

    async def add_memo_feedback(self, telegram_id: int, fields: Dict[str, Any]) -> Dict[str, Any]:
        row = memo_feedback_row(telegram_id, fields)
        with self._lock:
            data = self._read()
            data["feedback"].append(row)
            self._write(data)
        return public_memo_feedback(row)

    async def add_support_request(self, telegram_id: int, fields: Dict[str, Any]) -> Dict[str, Any]:
        row = support_request_row(telegram_id, fields)
        stored = dict(row)
        if fields.get("screenshot_data_url"):
            stored["screenshot_data_url"] = fields.get("screenshot_data_url")
        with self._lock:
            data = self._read()
            data.setdefault("support", []).append(stored)
            self._write(data)
        await self.add_support_message(telegram_id, {
            "request_id": row["id"],
            "sender": "user",
            "text": row["body"],
            "mime_type": row.get("screenshot_mime"),
            "screenshot_data_url": fields.get("screenshot_data_url"),
        })
        labeled = await self.labeled_support_request(telegram_id, row["id"])
        return labeled or public_support_request(row)

    async def get_support_request(self, request_id: str) -> Optional[Dict[str, Any]]:
        needle = support_lookup_id(request_id)
        with self._lock:
            rows = list(self._read().get("support") or [])
        for row in rows:
            if str(row.get("id")) == needle:
                return row
        prefix = support_ticket_hex(needle)
        if len(prefix) == 6 and all(ch in _UUID_HEX for ch in prefix):
            matches = [row for row in rows if support_ticket_hex(row.get("id")).startswith(prefix)]
            if len(matches) == 1:
                return matches[0]
        return None

    async def labeled_support_request(self, telegram_id: int, request_id: str) -> Optional[Dict[str, Any]]:
        row = await self.get_support_request(request_id)
        if not row or int(row.get("telegram_id") or 0) != int(telegram_id):
            return public_support_request(row) if row else None
        listed = await self.list_support_requests(telegram_id)
        public = public_support_request(row)
        for item in listed:
            if str(item.get("id")) == str(row.get("id")):
                public = public_support_request(row, number=item.get("number"))
                break
        return public

    async def list_support_requests(self, telegram_id: int) -> List[Dict[str, Any]]:
        with self._lock:
            data = self._read()
            rows = [row for row in data.get("support") or [] if int(row.get("telegram_id") or 0) == int(telegram_id)]
            messages = list(data.get("support_messages") or [])
        numbers = support_numbers_for_rows(rows)
        rows.sort(key=lambda row: str(row.get("updated_at") or row.get("created_at") or ""), reverse=True)
        items = []
        for row in rows:
            ticket_messages = [
                public_support_message(item) or {}
                for item in messages
                if str(item.get("request_id")) == str(row.get("id"))
            ]
            ticket_messages.sort(key=lambda item: str(item.get("created_at") or ""))
            items.append(public_support_list_item(
                row,
                len(ticket_messages),
                number=numbers.get(str(row.get("id"))),
                messages=ticket_messages,
            ))
        return items

    async def update_support_request(self, request_id: str, fields: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        with self._lock:
            data = self._read()
            found = None
            for row in data.get("support") or []:
                if str(row.get("id")) == str(request_id):
                    row.update(fields)
                    row["updated_at"] = fields.get("updated_at") or _now()
                    found = row
                    break
            self._write(data)
        return found

    async def add_support_message(self, telegram_id: int, fields: Dict[str, Any]) -> Dict[str, Any]:
        row = support_message_row(telegram_id, fields)
        with self._lock:
            data = self._read()
            seq = int(data.get("support_message_seq") or 0) + 1
            data["support_message_seq"] = seq
            stored = dict(row)
            stored["id"] = seq
            if fields.get("screenshot_data_url"):
                stored["screenshot_data_url"] = fields.get("screenshot_data_url")
            data.setdefault("support_messages", []).append(stored)
            self._write(data)
        return public_support_message(stored) or {}

    async def list_support_messages(self, request_id: str) -> List[Dict[str, Any]]:
        with self._lock:
            rows = [
                row
                for row in self._read().get("support_messages") or []
                if str(row.get("request_id")) == str(request_id)
            ]
        rows.sort(key=lambda row: str(row.get("created_at") or ""))
        return [public_support_message(row) or {} for row in rows]

    async def get_support_message(self, message_id: Any) -> Optional[Dict[str, Any]]:
        with self._lock:
            rows = list(self._read().get("support_messages") or [])
        for row in rows:
            if str(row.get("id")) == str(message_id):
                return row
        return None

    async def patch_support_message(self, message_id: Any, fields: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        with self._lock:
            data = self._read()
            found = None
            for row in data.get("support_messages") or []:
                if str(row.get("id")) == str(message_id):
                    row.update(fields)
                    found = row
                    break
            self._write(data)
        return found

    async def latest_support_request(self, telegram_id: int) -> Optional[Dict[str, Any]]:
        with self._lock:
            rows = [
                row
                for row in self._read().get("support") or []
                if int(row.get("telegram_id") or 0) == int(telegram_id)
            ]
        rows.sort(key=lambda row: str(row.get("updated_at") or row.get("created_at") or ""), reverse=True)
        active = [row for row in rows if (row.get("status") or "open") in {"open", "waiting_user"}]
        if active:
            return active[0]
        return rows[0] if rows else None

    async def get_support_topic(self, telegram_id: int) -> Optional[Dict[str, Any]]:
        with self._lock:
            topics = self._read().get("support_topics") or {}
        row = topics.get(str(telegram_id))
        return dict(row) if isinstance(row, dict) else None

    async def get_support_topic_by_thread(self, group_chat_id: int, topic_id: int) -> Optional[Dict[str, Any]]:
        with self._lock:
            topics = self._read().get("support_topics") or {}
        for row in topics.values():
            if int(row.get("group_chat_id") or 0) == int(group_chat_id) and int(row.get("topic_id") or 0) == int(topic_id):
                return dict(row)
        return None

    async def save_support_topic(self, telegram_id: int, fields: Dict[str, Any]) -> Dict[str, Any]:
        with self._lock:
            data = self._read()
            previous = (data.get("support_topics") or {}).get(str(telegram_id)) or {}
            last_push = fields.get("last_push_message_id")
            if last_push in (None, ""):
                last_push = previous.get("last_push_message_id")
            row = {
                "telegram_id": telegram_id,
                "group_chat_id": int(fields["group_chat_id"]),
                "topic_id": int(fields["topic_id"]),
                "topic_title": fields.get("topic_title") or "",
                "created_at": fields.get("created_at") or previous.get("created_at") or _now(),
                "updated_at": _now(),
            }
            if last_push not in (None, ""):
                row["last_push_message_id"] = int(last_push)
            data.setdefault("support_topics", {})[str(telegram_id)] = row
            self._write(data)
        return row

    async def save_support_push_id(self, telegram_id: int, message_id: int) -> Optional[Dict[str, Any]]:
        with self._lock:
            data = self._read()
            topics = data.setdefault("support_topics", {})
            row = topics.get(str(telegram_id))
            if not isinstance(row, dict):
                return None
            row["last_push_message_id"] = int(message_id)
            row["updated_at"] = _now()
            topics[str(telegram_id)] = row
            self._write(data)
        return dict(row)

    async def add_fact_check_decision(self, fields: Dict[str, Any]) -> Dict[str, Any]:
        with self._lock:
            data = self._read()
            seq = len(data.get("fact_decisions") or []) + 1
            row = {
                "id": seq,
                "country": fields.get("country") or "",
                "fact_ref": fields.get("fact_ref") or "",
                "decision_text": fields.get("decision_text") or "",
                "admin_telegram_id": int(fields["admin_telegram_id"]),
                "source_chat_id": fields.get("source_chat_id"),
                "source_message_id": fields.get("source_message_id"),
                "created_at": _now(),
            }
            data.setdefault("fact_decisions", []).append(row)
            self._write(data)
        return row

    async def delete_user(self, telegram_id: int) -> None:
        key = str(telegram_id)
        with self._lock:
            data = self._read()
            data["profiles"].pop(key, None)
            data["trips"].pop(key, None)
            data["progress"].pop(key, None)
            data.setdefault("sub_ids", {}).pop(key, None)
            data.setdefault("support_topics", {}).pop(key, None)
            data["reports"] = [row for row in data["reports"] if str(row.get("telegram_id")) != key]
            data["feedback"] = [row for row in data.get("feedback") or [] if str(row.get("telegram_id")) != key]
            data["support"] = [row for row in data.get("support") or [] if str(row.get("telegram_id")) != key]
            data["support_messages"] = [
                row for row in data.get("support_messages") or [] if str(row.get("telegram_id")) != key
            ]
            self._write(data)

    def raw_reports(self) -> List[Dict[str, Any]]:
        with self._lock:
            return list(self._read()["reports"])

    def raw_feedback(self) -> List[Dict[str, Any]]:
        with self._lock:
            return list(self._read().get("feedback") or [])

    def raw_support(self) -> List[Dict[str, Any]]:
        with self._lock:
            return list(self._read().get("support") or [])

    def raw_support_messages(self) -> List[Dict[str, Any]]:
        with self._lock:
            return list(self._read().get("support_messages") or [])

    def raw_support_topics(self) -> Dict[str, Any]:
        with self._lock:
            return dict(self._read().get("support_topics") or {})

    def raw_fact_decisions(self) -> List[Dict[str, Any]]:
        with self._lock:
            return list(self._read().get("fact_decisions") or [])


_store: Any = None


def build_default_store() -> Any:
    if supabase_is_configured():
        return SupabaseMiniappStore(HttpxRest(settings.SUPABASE_URL, settings.SUPABASE_KEY))
    return FileMiniappStore(LOCAL_STORE_PATH)


def get_store() -> Any:
    global _store
    if _store is None:
        _store = build_default_store()
    return _store


def set_store(store: Any) -> None:
    global _store
    _store = store


async def delete_miniapp_user(telegram_id: int) -> None:
    try:
        await get_store().delete_user(telegram_id)
        from database.community_service import delete_community_user

        delete_community_user(telegram_id)
    except StoreError:
        raise
    except Exception as exc:
        raise StoreError("Не удалось удалить данные Mini App.") from exc
