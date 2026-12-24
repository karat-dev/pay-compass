/** Add-ons on top of a ticket. Amounts need an https source and a check date. */

import assert from "node:assert/strict";

import { AIRLINE_RECORDS } from "../miniapp/js/attention.js";
import { pinStaleAsOf } from "../miniapp/js/fact_freshness.js";
import { LOYALTY_PROGRAMS } from "../miniapp/js/loyalty_catalog.js";
import { renderShell, shellState } from "../miniapp/js/shell_screens.js";
import { parseShellRoute } from "../miniapp/js/shell_router.js";
import {
  BAGGAGE_TEXT,
  CARD_NOTE,
  CHANGE_TEXT,
  SEAT_TEXT,
  TRANSFER_TEXT,
  cityTransferAddon,
  confirmedRub,
  formatRubRange,
  renderTicketAddons,
  routeAirportChanges,
  ticketAddonQuote,
} from "../miniapp/js/ticket_addons.js";

pinStaleAsOf("2026-12-15");

for (const record of AIRLINE_RECORDS.concat(LOYALTY_PROGRAMS)) {
  assert.equal(record.baggage, undefined, record.id);
  assert.equal(record.seat, undefined, record.id);
}
assert.equal(cityTransferAddon({ destination: "Стамбул", country: "Турция", flights: [] }), null);
assert.equal(confirmedRub({ min: 1000, max: 2000 }), null);
assert.equal(confirmedRub({ min: 1000, max: 2000, source: "http://airline.example/bag", checkedAt: "2026-12-15" }), null);
assert.equal(confirmedRub({ min: 1000, max: 2000, source: "https://airline.example/bag" }), null);

const tbilisi = {
  origin: "Москва",
  destination: "Тбилиси",
  country: "Грузия",
  depart: "2026-12-12",
  flights: [],
};
const plain = ticketAddonQuote(tbilisi, { withBaggage: true });
assert.equal(plain.showTotal, false);
assert.equal(plain.baggageToggle, false);
assert.equal(plain.lines.some((line) => line.kind === "change"), false);
assert.equal(plain.lines.find((line) => line.kind === "baggage").title, BAGGAGE_TEXT);
assert.equal(plain.lines.find((line) => line.kind === "seat").title, SEAT_TEXT);
assert.equal(plain.lines.find((line) => line.kind === "transfer").title, TRANSFER_TEXT);
assert.equal(plain.lines.every((line) => !line.rub), true);

const html = renderTicketAddons(tbilisi, { withBaggage: true });
assert.equal(html.includes("data-addon-total"), false);
assert.equal(html.includes("addon-baggage"), false);
assert.equal(html.includes("₽"), false);
assert.equal(html.includes("не сверено"), false);
assert.match(html, /Сверху к билету/);
assert.match(html, /Багаж — зависит от тарифа, проверьте в выдаче/);
assert.match(html, /Место в салоне — обычно платно, можно не покупать/);
assert.match(html, /Трансфер до города — мало данных/);
assert.match(html, new RegExp(CARD_NOTE));
assert.match(html, /проверьте заранее/);
assert.equal(html.includes("проверь заранее"), false);
assert.equal(html.includes("Смена аэропорта"), false);

const istanbul = {
  origin: "Москва",
  destination: "Стамбул",
  country: "Турция",
  depart: "2026-12-12",
  flights: [{ number: "TK 400", from: "Москва", to: "Стамбул", date: "2026-12-12" }],
};
const ist = renderTicketAddons(istanbul);
assert.match(ist, /data-path="\/guide\/airlines\/turkish-airlines"/);
assert.match(ist, /Подробнее о багаже/);
assert.equal([...ist.matchAll(/Подробнее о багаже/g)].length, 1);
assert.equal(ist.includes("₽"), false);
assert.equal(ist.includes("addon-baggage"), false);
assert.equal(ist.includes("data-addon-total"), false);

const changed = {
  origin: "Москва",
  destination: "Гонконг",
  country: "Гонконг",
  flights: [
    { number: "MU 500", from: "Москва", to: "PVG", date: "2026-12-12" },
    { number: "MU 721", from: "SHA", to: "Гонконг", date: "2026-12-13" },
  ],
};
assert.equal(routeAirportChanges(changed).map((pair) => pair.id).join(","), "pvg-sha");
assert.equal(routeAirportChanges({ destination: "Шанхай", flights: [] }).length, 0);
const changeQuote = ticketAddonQuote(changed, { withBaggage: true });
assert.equal(changeQuote.lines.find((line) => line.id === "change:pvg-sha").title, CHANGE_TEXT);
assert.equal(changeQuote.lines.find((line) => line.id === "change:pvg-sha").rub, undefined);
assert.equal(changeQuote.showTotal, false);
const sameCity = ticketAddonQuote({
  destination: "Шанхай",
  flights: [{ number: "MU 500", from: "Москва", to: "Шанхай", date: "2026-12-12" }],
});
assert.equal(sameCity.lines.some((line) => line.kind === "change"), false);

const sourced = {
  min: 1000,
  max: 2500,
  source: "https://airline.example/bag",
  checkedAt: "2026-12-15",
};
const fixture = [{ id: "fixture", airline: "Fixture", baggage: sourced }];
const off = ticketAddonQuote(tbilisi, { withBaggage: false, carriers: fixture });
const on = ticketAddonQuote(tbilisi, { withBaggage: true, carriers: fixture });
assert.equal(off.baggageToggle, true);
assert.equal(on.baggageToggle, true);
assert.equal(off.showTotal, false);
assert.equal(on.showTotal, true);
assert.deepEqual(on.sum, { min: 1000, max: 2500 });
assert.equal(on.sum.min - off.sum.min, 1000);
const bare = ticketAddonQuote(tbilisi, {
  withBaggage: true,
  carriers: [{ id: "fixture", airline: "Fixture", baggage: { min: 1000, max: 2500 } }],
});
assert.equal(bare.showTotal, false);
assert.equal(bare.baggageToggle, false);
assert.equal(bare.lines.find((line) => line.kind === "baggage").rub, undefined);

const htmlOn = renderTicketAddons(tbilisi, { withBaggage: true, carriers: fixture });
const htmlOff = renderTicketAddons(tbilisi, { withBaggage: false, carriers: fixture });
assert.match(htmlOn, /data-slot="addon-baggage"/);
assert.match(htmlOn, /data-mode="with"[^>]*aria-pressed="true"/);
assert.match(htmlOff, /data-mode="without"[^>]*aria-pressed="true"/);
assert.match(htmlOn, /data-addon-total="1000-2500"/);
assert.equal(htmlOff.includes("data-addon-total"), false);
assert.match(htmlOn, /сверено 15\.12\.2026/);
assert.match(htmlOn, /ut-dot-green/);
assert.equal(htmlOn.includes("не сверено"), false);
assert.equal(htmlOn.includes(`Сверху к билету: +${formatRubRange(1000, 2500)}`), true);
assert.equal(htmlOn.includes("полная цена"), false);

const screen = renderShell(shellState({
  route: parseShellRoute("#/trip"),
  trips: [tbilisi],
}));
assert.match(screen, /data-slot="ticket-addons"[\s\S]*data-slot="attention"/);
assert.equal(screen.includes("data-slot=\"ticket-links\""), false);
assert.equal(screen.includes("addon-baggage"), false);
assert.equal(screen.includes("data-addon-total"), false);
assert.equal(screen.includes("₽"), false);
assert.match(screen, /Багаж — зависит от тарифа/);
assert.equal(screen.includes("полная цена"), false);
assert.equal(screen.includes(CHANGE_TEXT), false);

const twoAirlines = renderTicketAddons({
  origin: "Москва",
  destination: "Стамбул",
  country: "Турция",
  flights: [
    { number: "TK 400", from: "Москва", to: "Стамбул", date: "2026-12-12" },
    { number: "EK 132", from: "Стамбул", to: "Дубай", date: "2026-12-13" },
  ],
});
assert.equal([...twoAirlines.matchAll(/Подробнее о багаже/g)].length, 2);
assert.match(twoAirlines, /Подробнее о багаже · Turkish Airlines/);
assert.match(twoAirlines, /Подробнее о багаже · Emirates/);
