from __future__ import annotations

from urllib.parse import urlencode

from aiogram.types import InlineKeyboardButton, InlineKeyboardMarkup, WebAppInfo

from config.settings import settings


def miniapp_url(screen: str | None = None, sub_id: str | None = None) -> str:
    from database.attribution import clean_sub_id

    base = (settings.MINIAPP_URL or "").strip() or "http://127.0.0.1:4173/miniapp/"
    if not base.endswith("/"):
        base += "/"
    params = {}
    if screen:
        params["startapp"] = screen
    cleaned = clean_sub_id(sub_id)
    if cleaned:
        params["sub_id"] = cleaned
    if not params:
        return base
    return base + "?" + urlencode(params)


def get_miniapp_open_keyboard(
    screen: str | None = None,
    label: str = "Открыть приложение",
    sub_id: str | None = None,
) -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text=label, web_app=WebAppInfo(url=miniapp_url(screen, sub_id)))],
    ])


def get_start_keyboard(screen: str | None = None, sub_id: str | None = None) -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text="Открыть приложение", web_app=WebAppInfo(url=miniapp_url(screen, sub_id)))],
        [InlineKeyboardButton(text="📄 Политика конфиденциальности", callback_data="onboarding_show_privacy")],
    ])
