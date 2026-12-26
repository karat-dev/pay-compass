/** Airline page: rating scale and the airline-site link rule. */

import assert from "node:assert/strict";

import { bonusOffer, buySource, rateAirline, renderAirlineBody } from "../miniapp/js/airline_page.js";
import { AIRLINE_RECORDS } from "../miniapp/js/attention.js";
import { pinStaleAsOf } from "../miniapp/js/fact_freshness.js";
import { renderShell, shellState } from "../miniapp/js/shell_screens.js";
import { backTarget, parseShellRoute } from "../miniapp/js/shell_router.js";

pinStaleAsOf("2026-12-15");

const full = { punctuality: 3, safety: 2, convenience: 2 };
const none = rateAirline({ rating: full, bonuses: [], stopover: null });
assert.equal(none.reliability.missing, false);
assert.equal(none.reliability.value, 7);
assert.equal(none.bonuses.value, 0);

const withBonuses = rateAirline({
  rating: full,
  stopover: { type: "stopover", sourceUrl: "https://airline.example/stop", checked: "2026-12-01" },
  bonuses: [
    { type: "transit", sourceUrl: "https://airline.example/tour", checked: "2026-12-01" },
    { type: "hotel", sourceUrl: "https://airline.example/hotel", checked: "2026-12-01" },
    { type: "lounge", sourceUrl: "https://airline.example/lounge", checked: "2026-12-01" },
    { type: "baggage", sourceUrl: "https://airline.example/bag", checked: "2026-12-01" },
    { type: "other", sourceUrl: "http://airline.example/skip", checked: "2026-12-01" },
  ],
});
assert.equal(rateAirline({
  rating: full,
  stopover: { type: "stopover", sourceUrl: "https://airline.example/stop" },
  bonuses: [{ type: "hotel", sourceUrl: "https://airline.example/hotel" }],
}).bonuses.value, 0);
assert.equal(withBonuses.reliability.value, none.reliability.value);
assert.equal(withBonuses.bonuses.value, 3);

const zeros = rateAirline({ rating: { punctuality: 0, safety: 0, convenience: 0 }, bonuses: [] });
assert.equal(zeros.reliability.missing, false);
assert.equal(zeros.reliability.value, 0);
assert.equal(zeros.bonuses.value, 0);

const low = rateAirline({ rating: { punctuality: 3, safety: 2 }, bonuses: [] });
assert.equal(low.reliability.missing, true);
assert.equal(low.reliability.value, null);
assert.equal(low.reliability.parts.find((part) => part.id === "convenience").missing, true);
assert.equal(low.bonuses.value, 0);

const wild = rateAirline({ rating: { punctuality: 4, safety: 2, convenience: 2 }, bonuses: [] });
assert.equal(wild.reliability.missing, true);
assert.equal(wild.reliability.value, null);

assert.deepEqual(bonusOffer({ exclusiveSite: true, sourceUrl: "http://airline.example/only" }), {
  visible: false,
  siteUrl: "",
  tickets: false,
  viaAviasales: false,
});
assert.deepEqual(bonusOffer({ exclusiveSite: true, viaAviasales: true, sourceUrl: "https://airline.example/only" }), {
  visible: false,
  siteUrl: "",
  tickets: false,
  viaAviasales: false,
});
assert.deepEqual(bonusOffer({
  exclusiveSite: true,
  viaAviasales: true,
  sourceUrl: "https://airline.example/only",
  checked: "2026-12-15",
}), {
  visible: true,
  siteUrl: "https://airline.example/only",
  tickets: false,
  viaAviasales: false,
});
assert.deepEqual(bonusOffer({
  exclusiveSite: false,
  viaAviasales: true,
  sourceUrl: "https://airline.example/agent",
  checked: "2026-12-15",
}), {
  visible: true,
  siteUrl: "",
  tickets: true,
  viaAviasales: true,
});
assert.equal(buySource({ sourceUrl: "https://airline.example/home" }), null);
assert.equal(buySource({ buy: { sourceUrl: "https://airline.example/where", text: "На сайте авиакомпании." } }), null);
assert.equal(buySource({
  buy: { sourceUrl: "https://airline.example/where", text: "На сайте авиакомпании.", checked: "2026-12-15" },
}).sourceUrl, "https://airline.example/where");

const fixture = renderAirlineBody({
  id: "fixture",
  airline: "Fixture Air",
  iata: "ZZ",
  program: null,
  record: {
    rating: { punctuality: null, safety: null, convenience: null },
    stopover: null,
    bonuses: [
      {
        id: "site-only",
        type: "hotel",
        title: "Только на сайте",
        text: "Бонус дают только на сайте авиакомпании.",
        sourceUrl: "https://airline.example/only",
        exclusiveSite: true,
        checked: "2026-12-15",
      },
      {
        id: "via",
        type: "transit",
        title: "Стыковка",
        text: "Бонус на пересадке.",
        sourceUrl: "https://airline.example/agent",
        exclusiveSite: false,
        viaAviasales: true,
        checked: "",
      },
      {
        id: "hidden",
        type: "lounge",
        title: "Скрытый зал",
        text: "Без ссылки.",
        sourceUrl: "",
        exclusiveSite: true,
      },
    ],
    buy: { text: "Официальная касса авиакомпании.", sourceUrl: "https://airline.example/where", checked: "" },
  },
});

assert.match(fixture, /мало данных/);
assert.match(fixture, /data-reliability="low"/);
assert.match(fixture, /data-bonus-score="1"/);
assert.match(fixture, /Надёжность и удобство/);
assert.match(fixture, /Бонусы — 1 из 3/);
assert.match(fixture, /data-airline-site="true"/);
assert.match(fixture, /https:\/\/airline\.example\/only/);
assert.equal(fixture.includes("https://airline.example/agent"), false);
assert.equal(fixture.includes("работает через Aviasales"), false);
assert.match(fixture, /сверено 15\.12\.2026/);
assert.equal(fixture.includes("не сверено"), false);
assert.equal(fixture.includes("Скрытый зал"), false);
assert.equal(fixture.includes("Стыковка"), false);
assert.equal(fixture.includes("Где покупать выгоднее"), false);
assert.equal(fixture.includes("data-slot=\"airline-buy\""), false);
assert.equal(fixture.includes("Посмотреть билеты"), false);
assert.equal(fixture.includes("перк"), false);
assert.equal(fixture.includes("плюшк"), false);
assert.equal(fixture.includes("₽"), false);

const noBuy = renderAirlineBody({
  id: "plain",
  airline: "Plain Air",
  iata: "QQ",
  program: { id: "plain", airline: "Plain Air", iata: "QQ", allianceId: "out", program: "Plain Club", zone: "yellow", tag: "" },
  record: { rating: full, bonuses: [], stopover: null },
});
assert.equal(noBuy.includes("Где покупать выгоднее"), false);
assert.equal(noBuy.includes("data-airline-site"), false);
assert.equal(noBuy.includes("Посмотреть билеты"), false);
assert.match(noBuy, /Надёжность и удобство — 7 из 7/);
assert.match(noBuy, /Бонусы — 0 из 3/);
assert.match(noBuy, /мало данных/);
assert.equal(noBuy.includes("Plain Club"), false);

assert.equal(parseShellRoute("#/guide/airlines").name, "loyalty-ref");
assert.equal(parseShellRoute("#/guide/airlines/turkish-airlines").name, "airline");
assert.equal(parseShellRoute("#/guide/airlines/turkish-airlines").slug, "turkish-airlines");
assert.equal(backTarget(parseShellRoute("#/guide/airlines/turkish-airlines")), "/guide/airlines");

const turkish = renderShell(shellState({ route: parseShellRoute("#/guide/airlines/turkish-airlines") }));
assert.match(turkish, /data-slot="airline-page"/);
assert.match(turkish, /data-airline="turkish-airlines"/);
assert.equal(turkish.includes("Touristanbul"), false);
assert.equal(turkish.includes("Бесплатная ночь"), false);
assert.match(turkish, /Стоповеры/);
assert.match(turkish, /мало данных/);
assert.match(turkish, /Бонусы авиакомпании/);
assert.match(turkish, /Подтверждённых бонусов/);
assert.match(turkish, /Miles&amp;Smiles/);
assert.equal(turkish.includes("не сверено"), false);
assert.equal(turkish.includes("сверено "), false);
assert.match(turkish, /turkishairlines\.com/);
assert.equal(turkish.includes("/flights/stopover/"), false);
assert.equal(turkish.includes("Посмотреть билеты"), false);
assert.equal(turkish.includes("Где покупать выгоднее"), false);
assert.equal(turkish.includes("перк"), false);
assert.equal(turkish.includes("плюшк"), false);
assert.equal(turkish.includes("₽"), false);
assert.equal(turkish.includes("USD"), false);

const emirates = renderShell(shellState({ route: parseShellRoute("#/guide/airlines/emirates") }));
assert.equal(emirates.includes("data-airline-site"), false);
assert.match(emirates, /emirates\.com/);
assert.equal(emirates.includes("не сверено"), false);
assert.equal(emirates.includes("Бесплатные отель"), false);
assert.match(emirates, /мало данных/);
assert.equal(emirates.includes("Посмотреть билеты"), false);
assert.match(emirates, /Skywards/);
assert.equal(emirates.includes("USD"), false);
assert.equal(emirates.includes("$"), false);

const mahan = renderShell(shellState({ route: parseShellRoute("#/guide/airlines/mahan-air") }));
assert.match(mahan, /data-sanction="W5"/);
assert.match(mahan, /санкционный список/i);
assert.match(mahan, /сверено 15\.12\.2026/);
assert.match(mahan, /Подтверждённых бонусов/);
assert.match(mahan, /мало данных/);
assert.equal(mahan.includes("перк"), false);

const aeroflot = renderShell(shellState({ route: parseShellRoute("#/guide/airlines/aeroflot") }));
assert.match(aeroflot, /data-reliability="low"/);
assert.match(aeroflot, /Бонусы — 0 из 3/);
assert.match(aeroflot, /Аэрофлот Бонус/);
assert.equal(aeroflot.includes("Где покупать выгоднее"), false);
assert.equal(aeroflot.includes('data-sanction="'), false);

const missing = renderShell(shellState({ route: parseShellRoute("#/guide/airlines/no-such-carrier") }));
assert.match(missing, /Такой авиакомпании в справочнике нет/);

const directory = renderShell(shellState({ route: parseShellRoute("#/guide/airlines"), query: "Turkish" }));
assert.match(directory, /data-path="\/guide\/airlines\/turkish-airlines"/);
assert.match(directory, /Miles&amp;Smiles/);
assert.match(directory, /data-airline-logo="TK"/);
assert.equal(directory.includes("ut-ytag"), false);
assert.equal(directory.includes("28.10.2026"), false);
const list = renderShell(shellState({ route: parseShellRoute("#/guide/airlines") }));
assert.match(list, /data-airline-logo="TK"/);
assert.match(list, /data-airline-logo="CA"/);
assert.match(list, /data-airline-logo="TG"/);
assert.match(list, /ut-air-mark/);
assert.equal(list.includes("ut-ytag"), false);
assert.equal(list.includes("28.10.2026"), false);
assert.match(list, /ut-ref-item/);
const ajet = renderShell(shellState({ route: parseShellRoute("#/guide/airlines"), query: "AJet" }));
assert.equal(ajet.includes("не сверено"), false);
assert.match(ajet, /data-airline-logo="VF"/);

const trip = renderShell(shellState({
  route: parseShellRoute("#/trip"),
  trips: [{
    id: "codes",
    origin: "Москва",
    destination: "Шанхай",
    country: "Китай",
    depart: "2026-12-12",
    ret: "2026-12-20",
    checks: [],
    flights: [
      { id: "su", number: "SU 204", date: "2026-12-12", from: "Москва", to: "Шанхай" },
      { id: "w5", number: "W5 108", date: "2026-12-13", from: "Шанхай", to: "Москва" },
    ],
  }],
}));
assert.match(trip, /data-path="\/guide\/airlines\/aeroflot"/);
assert.match(trip, /data-path="\/guide\/airlines\/mahan-air"/);
assert.match(trip, /data-sanction="W5"/);

const outside = renderShell(shellState({
  route: parseShellRoute("#/trip/flight-add"),
  trips: [{
    id: "draft",
    origin: "Москва",
    destination: "Шанхай",
    country: "Китай",
    depart: "2026-12-12",
    ret: "2026-12-20",
    checks: [],
    flights: [],
  }],
  flightDraft: [{ number: "EK 132", date: "12.12.2026", legId: "" }],
}));
assert.match(outside, /data-path="\/guide\/airlines\/emirates"/);

assert.equal(AIRLINE_RECORDS.some((item) => item.id === "turkish-airlines"), true);
assert.equal(AIRLINE_RECORDS.some((item) => item.id === "emirates"), true);
