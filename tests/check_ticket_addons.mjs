/** Add-ons on top of a ticket: toggle, missing transfer, no airport change. */

import assert from "node:assert/strict";

import { pinStaleAsOf } from "../miniapp/js/fact_freshness.js";
import { renderShell, shellState } from "../miniapp/js/shell_screens.js";
import { parseShellRoute } from "../miniapp/js/shell_router.js";
import {
  BAGGAGE_INCLUDED,
  CARD_NOTE,
  LOW_DATA,
  SEAT_ADDON,
  cityTransferAddon,
  formatRubRange,
  renderTicketAddons,
  routeAirportChanges,
  ticketAddonQuote,
} from "../miniapp/js/ticket_addons.js";

pinStaleAsOf("2026-12-15");

const tbilisi = {
  origin: "Москва",
  destination: "Тбилиси",
  country: "Грузия",
  depart: "2026-12-12",
  flights: [],
};

const withoutBag = ticketAddonQuote(tbilisi, { withBaggage: false });
const withBag = ticketAddonQuote(tbilisi, { withBaggage: true });
assert.equal(withoutBag.lines.find((line) => line.kind === "baggage").low, true);
assert.equal(withoutBag.lines.some((line) => line.kind === "change"), false);
assert.deepEqual(withoutBag.excluded, ["багаж", "трансфер из аэропорта"]);
assert.deepEqual(withoutBag.sum, { min: SEAT_ADDON.min, max: SEAT_ADDON.max });
assert.deepEqual(withBag.sum, withoutBag.sum);

const istanbul = {
  origin: "Москва",
  destination: "Стамбул",
  country: "Турция",
  depart: "2026-12-12",
  flights: [{ number: "TK 400", from: "Москва", to: "Стамбул", date: "2026-12-12" }],
};
const istOff = ticketAddonQuote(istanbul, { withBaggage: false });
const istOn = ticketAddonQuote(istanbul, { withBaggage: true });
const istBag = istOn.lines.find((line) => line.kind === "baggage");
assert.equal(Boolean(istBag.low), false);
assert.equal(istBag.counted, true);
assert.equal(istOff.lines.find((line) => line.kind === "baggage").counted, false);
assert.deepEqual(istBag.rub, { min: 4500, max: 10000 });
assert.equal(istOn.sum.min - istOff.sum.min, 4500);
assert.equal(istOn.sum.max - istOff.sum.max, 10000);
assert.equal(istOn.excluded.includes("трансфер из аэропорта"), false);
assert.ok(cityTransferAddon(istanbul));
assert.equal(istOn.lines.some((line) => line.kind === "change"), false);

const included = ticketAddonQuote({
  origin: "Москва",
  destination: "Шанхай",
  country: "Китай",
  flights: [{ number: "SU 204", from: "Москва", to: "Шанхай", date: "2026-12-12" }],
}, { withBaggage: true });
const bag = included.lines.find((line) => line.kind === "baggage");
assert.equal(bag.caption, BAGGAGE_INCLUDED);
assert.deepEqual(bag.rub, { min: 0, max: 0 });
assert.equal(included.excluded.includes("багаж"), false);
assert.equal(included.excluded.includes("трансфер из аэропорта"), true);
assert.deepEqual(included.sum, { min: SEAT_ADDON.min, max: SEAT_ADDON.max });
assert.equal(routeAirportChanges({ destination: "Шанхай", flights: [] }).length, 0);

const changed = {
  origin: "Москва",
  destination: "Гонконг",
  country: "Гонконг",
  flights: [
    { number: "MU 500", from: "Москва", to: "PVG", date: "2026-12-12" },
    { number: "MU 721", from: "SHA", to: "Гонконг", date: "2026-12-13" },
  ],
};
const changeOff = ticketAddonQuote(changed, { withBaggage: false });
const changeOn = ticketAddonQuote(changed, { withBaggage: true });
assert.equal(routeAirportChanges(changed).map((pair) => pair.id).join(","), "pvg-sha");
assert.equal(changeOff.lines.some((line) => line.id === "change:pvg-sha"), true);
assert.equal(changeOn.sum.min - changeOff.sum.min, 0);
assert.equal(changeOff.excluded.length, 0);
assert.equal(changeOff.sum.min, SEAT_ADDON.min + 700 + 400);
assert.equal(changeOff.sum.max, SEAT_ADDON.max + 2200 + 3000);

const sameCity = ticketAddonQuote({
  origin: "Москва",
  destination: "Шанхай",
  country: "Китай",
  flights: [{ number: "MU 500", from: "Москва", to: "Шанхай", date: "2026-12-12" }],
}, { withBaggage: true });
assert.equal(sameCity.lines.some((line) => line.kind === "change"), false);

const htmlOff = renderTicketAddons(istanbul, { withBaggage: false });
const htmlOn = renderTicketAddons(istanbul, { withBaggage: true });
assert.match(htmlOff, /data-mode="without"[^>]*aria-pressed="true"/);
assert.match(htmlOn, /data-mode="with"[^>]*aria-pressed="true"/);
assert.equal(htmlOn.includes(LOW_DATA), false);
assert.equal(htmlOn.includes(BAGGAGE_INCLUDED), false);
assert.match(renderTicketAddons({
  origin: "Москва",
  destination: "Шанхай",
  country: "Китай",
  flights: [{ number: "SU 204", from: "Москва", to: "Шанхай", date: "2026-12-12" }],
}, { withBaggage: true }), new RegExp(BAGGAGE_INCLUDED));
assert.match(htmlOn, /можно не покупать/);
assert.match(htmlOn, /проверьте тариф с багажом в выдаче/);
assert.match(htmlOn, /data-path="\/guide\/airlines\/turkish-airlines"/);
assert.match(htmlOn, /Подробнее о багаже/);
assert.match(htmlOn, new RegExp(CARD_NOTE));
assert.match(htmlOn, /не сверено/);
assert.match(htmlOn, /ut-dot-yellow/);
assert.equal(htmlOn.includes("полная цена"), false);
assert.equal(htmlOn.includes("перк"), false);
assert.equal(htmlOn.includes("плюшк"), false);
assert.equal(htmlOff.includes("data-addon=\"change:"), false);
const offTotal = htmlOff.match(/data-addon-total="(\d+)-(\d+)"/);
const onTotal = htmlOn.match(/data-addon-total="(\d+)-(\d+)"/);
assert.equal(Number(onTotal[1]) - Number(offTotal[1]), 4500);
assert.equal(htmlOn.includes(`Сверху к билету: +${formatRubRange(istOn.sum.min, istOn.sum.max)}`), true);

const screen = renderShell(shellState({
  route: parseShellRoute("#/trip"),
  trips: [tbilisi],
}));
assert.match(screen, /data-slot="ticket-links"[\s\S]*data-slot="ticket-addons"[\s\S]*data-slot="attention"/);
assert.match(screen, /data-mode="without"[^>]*aria-pressed="true"/);
assert.match(screen, /без учёта: багаж, трансфер из аэропорта/);
assert.equal(screen.includes("полная цена"), false);
assert.equal(screen.includes("Смена аэропорта на пересадке"), false);
