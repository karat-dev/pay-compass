from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import field_validator
from typing import Optional, Union, Any

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # Telegram Bot. TELEGRAM_BOT_TOKEN is the name to set. BOT_TOKEN is only a fallback.
    TELEGRAM_BOT_TOKEN: str = ""
    BOT_TOKEN: str = "mock_token_for_dev"
    ADMIN_TELEGRAM_ID: int = 0
    # Optional dedicated support chat. 0 means fall back to ADMIN_TELEGRAM_ID.
    SUPPORT_CHAT_ID: int = 0
    # Optional private admin forum with Topics. 0 falls back to ADMIN_TELEGRAM_ID in a private chat.
    SUPPORT_GROUP_ID: int = 0
    BOT_NAME: str = "TravelPayBot"
    # Public @username without @. Empty until set. Never hard-code a live username in links.
    BOT_USERNAME: str = ""
    WEBHOOK_SECRET: str = "travelpay_webhook_secret"
    VERCEL_URL: Optional[str] = None

    # Supabase
    SUPABASE_URL: str = "http://localhost:54321"
    SUPABASE_KEY: str = "mock_service_key"

    # Telethon (safely accept empty string or None)
    TELEGRAM_API_ID: Optional[int] = None
    TELEGRAM_API_HASH: Optional[str] = None
    TELETHON_SESSION_STRING: Optional[str] = None

    @field_validator("TELEGRAM_API_ID", mode="before")
    @classmethod
    def parse_api_id(cls, v: Any) -> Optional[int]:
        if v is None or v == "" or (isinstance(v, str) and not v.strip()):
            return None
        return int(v)

    @field_validator("ADMIN_TELEGRAM_ID", "SUPPORT_CHAT_ID", "SUPPORT_GROUP_ID", mode="before")
    @classmethod
    def parse_optional_telegram_id(cls, v: Any) -> int:
        if v is None or v == "" or (isinstance(v, str) and not v.strip()):
            return 0
        return int(v)

    @field_validator("TELEGRAM_API_HASH", "TELETHON_SESSION_STRING", mode="before")
    @classmethod
    def parse_empty_strings(cls, v: Any) -> Optional[str]:
        if v is None or (isinstance(v, str) and not v.strip()):
            return None
        return v

    @field_validator("BOT_USERNAME", mode="before")
    @classmethod
    def strip_bot_username(cls, v: Any) -> str:
        if v is None:
            return ""
        name = str(v).strip()
        if name.startswith("@"):
            name = name[1:]
        return name

    # Scrapers
    RSHB_UNIONPAY_URL: str = "https://www.rshb.ru/natural/cards/tariffs/unionpay"

    # Stars Pricing
    STARS_PRICE_90_DAYS: int = 150

    # Telegram Mini App. URL must be https in production (BotFather menu button).
    # MINIAPP_DEV_AUTH accepts the local "dev:<id>" initData. Leave it unset on Vercel.
    MINIAPP_URL: str = "http://127.0.0.1:4173/miniapp/"
    MINIAPP_DEV_AUTH: bool = False
    MINIAPP_INITDATA_MAX_AGE_SECONDS: int = 86400

settings = Settings()


_MOCK_BOT_TOKEN = "mock_token_for_dev"


def _clean_token(value: Any) -> str:
    if isinstance(value, str):
        return value.strip()
    return ""


def bot_token() -> str:
    """Bot token from TELEGRAM_BOT_TOKEN, then BOT_TOKEN. Never log the result."""
    import os

    primary = _clean_token(os.environ.get("TELEGRAM_BOT_TOKEN")) or _clean_token(settings.TELEGRAM_BOT_TOKEN)
    if primary:
        return primary
    return _clean_token(os.environ.get("BOT_TOKEN")) or _clean_token(settings.BOT_TOKEN)


def telegram_bot_token_configured() -> bool:
    """True when a token is set under either name. The mock default does not count. The value is never returned."""
    token = bot_token()
    return bool(token) and token != _MOCK_BOT_TOKEN


def bot_username() -> str:
    return settings.BOT_USERNAME or ""


def bot_url(text: Optional[str] = None) -> Optional[str]:
    """t.me link for the product bot. None until BOT_USERNAME is set."""
    name = bot_username()
    if not name:
        return None
    from urllib.parse import quote

    url = f"https://t.me/{name}"
    if text:
        url = f"{url}?text={quote(text)}"
    return url
