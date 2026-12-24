"""Partner offers are disabled for the Telegram bot and Mini App."""

from __future__ import annotations

from typing import Dict, List, Optional


def partner_href(partner_id: str, *, project_id: Optional[str] = None) -> Optional[str]:
    return None


def link_replacements() -> Dict[str, str]:
    return {
        "{KIWITAXI_LINK}": "",
        "{GETTRANSFER_LINK}": "",
        "{AIRALO_LINK}": "",
        "{YESIM_LINK}": "",
        "{CHEREHAPA_LINK}": "",
    }


def public_offers() -> List[Dict[str, str]]:
    return []


def checklist_offer_text() -> str:
    return ""


def checklist_offer_html() -> str:
    return ""
