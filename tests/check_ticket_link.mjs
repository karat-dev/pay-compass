/** Mini App no longer builds partner ticket links. */

import assert from "node:assert/strict";
import { DEMO_TRIP, renderShell, shellState } from "../miniapp/js/shell_screens.js";
import { parseShellRoute } from "../miniapp/js/shell_router.js";
import { separateTickets, ticketVariants } from "../miniapp/js/ticket_link.js";

const trip = renderShell(shellState({
  route: parseShellRoute("#/trip"),
  trips: [DEMO_TRIP],
}));
assert.equal(trip.includes("Посмотреть билеты"), false);
assert.equal(trip.includes("data-slot=\"ticket-links\""), false);
assert.equal(trip.includes("партнёрская ссылка"), false);
assert.equal(trip.includes("ticket-link"), false);
assert.match(trip, /data-slot="ticket-addons"/);
assert.match(trip, /data-slot="attention"/);

const china = ticketVariants({
  origin: "Москва",
  destination: "Китай",
  country: "Китай",
  depart: "2026-12-12",
  flights: [],
});
assert.equal(china.length, 2);
assert.deepEqual(china.map((item) => item.title), ["Пекин", "Шанхай"]);
for (const item of china) assert.equal(item.url, "");

assert.equal(separateTickets({
  origin: "Москва",
  destination: "Гонконг",
  flights: [
    { from: "Москва", to: "Гонконг", date: "2026-12-12" },
    { from: "Бангкок", to: "Москва", date: "2026-12-20" },
  ],
}), true);

const legs = renderShell(shellState({
  route: parseShellRoute("#/trip/flight-add"),
  trips: [DEMO_TRIP],
  flightDraft: [
    { number: "SU 204", date: "12.12.2026", legId: "" },
    { number: "", date: "", legId: "" },
  ],
}));
assert.equal(legs.includes("Посмотреть билеты"), false);
assert.equal(legs.includes("ticket-link"), false);
assert.equal(legs.includes("партнёрская ссылка"), false);
