"""Route breakdown card: Moscow → Hong Kong via Beijing."""

from bot.keyboards.menu_kb import get_main_menu_kb
from bot.keyboards.route_kb import get_route_keyboard, get_route_section_keyboard
from database.knowledge_base import TELEGRAM_MESSAGE_LIMIT, split_telegram_html
from database.routes import (
    get_route,
    lead_lines,
    load_routes,
    section_buttons,
    tickets_url,
)


def _labels(markup):
    return [button.text for row in markup.inline_keyboard for button in row]


def _callbacks(markup):
    return [button.callback_data for row in markup.inline_keyboard for button in row if button.callback_data]


def _urls(markup):
    return [button.url for row in markup.inline_keyboard for button in row if button.url]


def test_route_card_loads_from_json():
    routes = load_routes()
    assert "mow_hkg_via_pek" in routes
    route = get_route("mow_hkg_via_pek")
    lines = lead_lines(route["text"])
    assert lines[0] == "Москва → Гонконг через Пекин"
    assert any(line.startswith("Виза не нужна для паспорта РФ") for line in lines)
    assert "Китай до 30 дней" in route["text"]
    assert "Гонконг до 14 дней" in route["text"]
    assert "PKX" in route["text"] and "PEK" in route["text"]
    assert "4–5" not in route["text"]
    assert "1,5" not in route["text"]
    assert "umnyturizm.example" not in route["text"]
    assert "Какие авиакомпании летают по маршруту Москва — Гонконг — не исследовано." in route["text"]
    assert len(route["text"]) <= TELEGRAM_MESSAGE_LIMIT

    assert tickets_url(route) is None
    assert route["ticket_links"] == []

    labels = [button["text"] for button in section_buttons(route)]
    assert labels == [
        "Пересадка",
        "Трансфер",
        "Связь",
        "Ввоз и вывоз",
        "Штампы и отметки",
        "Оплата",
    ]
    for button in section_buttons(route):
        body = route["callback_replies"][button["callback_data"]]
        assert body.strip()
        assert "{KIWITAXI_LINK}" not in body
        assert "{GETTRANSFER_LINK}" not in body
        assert "{AIRALO_LINK}" not in body
        assert "{YESIM_LINK}" not in body
        assert "{CHEREHAPA_LINK}" not in body
        assert "{WELCOME_PICKUPS_LINK}" not in body
        assert "{PARTNER_NOTE}" not in body
        assert all(len(page) <= TELEGRAM_MESSAGE_LIMIT for page in split_telegram_html(body))


def test_route_keyboard_and_menu_entry():
    menu = get_main_menu_kb()
    assert "Разбор маршрута" in _labels(menu)
    assert "menu_route_card" in _callbacks(menu)

    keyboard = get_route_keyboard()
    assert "🔎 Найти билеты" not in _labels(keyboard)
    assert _urls(keyboard) == []
    assert "route:mow_hkg_via_pek:connection" in _callbacks(keyboard)
    assert "route:mow_hkg_via_pek:payment" in _callbacks(keyboard)
    assert "back_to_menu" in _callbacks(keyboard)

    payment = get_route_section_keyboard("mow_hkg_via_pek", show_payment_links=True)
    web_apps = [button.web_app.url for row in payment.inline_keyboard for button in row if button.web_app]
    assert any("startapp=section_china_2_pay_on_site" in url for url in web_apps)
    assert any("startapp=section_hong_kong_2_pay_on_site" in url for url in web_apps)
    assert "country_china" not in _callbacks(payment)
    assert "country_hong_kong" not in _callbacks(payment)
    assert "route_open:mow_hkg_via_pek" in _callbacks(payment)
    transfer = get_route("mow_hkg_via_pek")["callback_replies"]["route:mow_hkg_via_pek:transfer"]
    assert "tpk.lv" not in transfer
    assert "erid" not in transfer
    assert "Welcome Pickups" not in transfer
    assert "PLACEHOLDER" not in transfer
    assert "партнёрская ссылка" not in transfer
    assert "{KIWITAXI_LINK}" not in transfer
    link = get_route("mow_hkg_via_pek")["callback_replies"]["route:mow_hkg_via_pek:comms"]
    assert "{AIRALO_LINK}" not in link
    assert "{YESIM_LINK}" not in link
    assert "tp.media" not in link
    assert "tpk.lv" not in link
    assert "erid" not in link
    assert "партнёрская ссылка" not in link
    pay = get_route("mow_hkg_via_pek")["callback_replies"]["route:mow_hkg_via_pek:payment"]
    assert "Компас оплаты → Китай" in pay
    assert "Гонконг" in pay
