"""Travelpayouts wrapper around Aviasales search links."""

import json
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit

import pytest

from database.attribution import clean_sub_id, partner_sub_id
from database.partners import aviasales_partner_url, load_partner_config

ROOT = Path(__file__).resolve().parents[1]
EXPECTED = (
    "https://tp.media/r?campaign_id=100&erid=2VtzqvzaupR&marker=765617"
    "&p=4114&sub_id=bot_route&trs=563800"
    "&u=https%3A%2F%2Fwww.aviasales.ru%2Fsearch%2FMOW3110BJS1"
)


def test_partner_link_encodes_search_and_keeps_marker_outside():
    url = aviasales_partner_url(
        "https://www.aviasales.ru/search/MOW3110BJS1",
        sub_id="bot_route",
    )
    assert url == EXPECTED
    query = parse_qs(urlsplit(url).query)
    assert list(query) == ["campaign_id", "erid", "marker", "p", "sub_id", "trs", "u"]
    assert query["campaign_id"] == ["100"]
    assert query["erid"] == ["2VtzqvzaupR"]
    assert query["marker"] == ["765617"]
    assert query["p"] == ["4114"]
    assert query["sub_id"] == ["bot_route"]
    assert query["trs"] == ["563800"]
    inner = unquote(query["u"][0])
    assert inner == "https://www.aviasales.ru/search/MOW3110BJS1"
    assert "marker" not in inner
    assert "?" not in inner


def test_marker_on_the_inner_url_is_not_copied_into_u():
    url = aviasales_partner_url(
        "https://www.aviasales.ru/search/MOW3110BJS1?marker=765617",
        sub_id="miniapp_route",
    )
    inner = unquote(parse_qs(urlsplit(url).query)["u"][0])
    assert inner == "https://www.aviasales.ru/search/MOW3110BJS1"
    assert "sub_id=miniapp_route" in url
    assert inner.count("marker") == 0


def test_date_placeholder_is_encoded_inside_u():
    url = aviasales_partner_url(
        "https://www.aviasales.ru/search/MOW{DDMM}HKG1",
        sub_id="bot_route",
    )
    encoded = parse_qs(urlsplit(url).query, keep_blank_values=True)
    raw_u = urlsplit(url).query.split("u=", 1)[1]
    assert raw_u == "https%3A%2F%2Fwww.aviasales.ru%2Fsearch%2FMOW%7BDDMM%7DHKG1"
    assert unquote(encoded["u"][0]) == "https://www.aviasales.ru/search/MOW{DDMM}HKG1"


def test_sub_id_is_a_short_label():
    with pytest.raises(ValueError):
        aviasales_partner_url("https://www.aviasales.ru/search/MOWBJS1", sub_id="Mini App")


def test_campaign_label_maps_into_partner_sub_id():
    assert clean_sub_id("tg_blog") == "tg_blog"
    assert clean_sub_id("ig-bio") == "ig-bio"
    assert clean_sub_id("landing china") == ""
    assert clean_sub_id("a" * 65) == ""
    assert partner_sub_id("tg_blog") == "tg_blog"
    assert partner_sub_id("ig-bio") == "ig_bio"
    assert partner_sub_id("") == "miniapp_route"
    url = aviasales_partner_url(
        "https://www.aviasales.ru/search/MOW3110BJS1",
        sub_id=partner_sub_id("tg_blog"),
    )
    query = parse_qs(urlsplit(url).query)
    assert query["marker"] == ["765617"]
    assert query["trs"] == ["563800"]
    assert query["sub_id"] == ["tg_blog"]


def test_search_template_lives_in_config_without_a_marker():
    config = load_partner_config()
    rules = json.loads((ROOT / "database" / "data" / "route_model" / "rules.json").read_text(encoding="utf-8"))
    aviasales = config["aviasales"]
    assert aviasales["base"] == "https://tp.media/r"
    assert aviasales["campaign_id"] == "100"
    assert aviasales["p"] == "4114"
    assert aviasales["trs"] == "563800"
    assert aviasales["erid"] == "2VtzqvzaupR"
    assert config["marker"] == "765617"
    assert rules["ticket_url"] == aviasales["search"]
    assert "marker" not in rules["ticket_url"]
