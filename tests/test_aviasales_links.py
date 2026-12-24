"""Partner Aviasales wrapping is disabled for the Telegram bot and Mini App."""

import json
from pathlib import Path

from database.attribution import clean_sub_id, partner_sub_id
from database.partners import partner_href, public_offers
from database.routes import get_route, tickets_url

ROOT = Path(__file__).resolve().parents[1]


def test_partner_ticket_links_are_not_built():
    assert tickets_url(get_route("mow_hkg_via_pek")) is None
    assert get_route("mow_china")["ticket_links"] == []
    assert partner_href("kiwitaxi") is None
    assert public_offers() == []


def test_campaign_label_maps_into_partner_sub_id():
    assert clean_sub_id("tg_blog") == "tg_blog"
    assert clean_sub_id("ig-bio") == "ig-bio"
    assert clean_sub_id("landing china") == ""
    assert clean_sub_id("a" * 65) == ""
    assert partner_sub_id("tg_blog") == "tg_blog"
    assert partner_sub_id("ig-bio") == "ig_bio"
    assert partner_sub_id("") == "miniapp_route"


def test_partner_config_no_longer_serves_telegram_ads():
    config = json.loads((ROOT / "config" / "partners.json").read_text(encoding="utf-8"))
    assert config["status"] == "disabled"
    blob = json.dumps(config)
    for needle in ("tp.media", "tpk.lv", "563800", "erid", "765617"):
        assert needle not in blob
