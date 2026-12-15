import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { searchTicketsUrl } from "../miniapp/js/flow.js";
import { DEMO_TRIP, renderShell, shellState } from "../miniapp/js/shell_screens.js";
import { parseShellRoute } from "../miniapp/js/shell_router.js";
import { TICKET_BUTTON, TICKET_PARTNER, ticketVariants } from "../miniapp/js/ticket_link.js";

const config = JSON.parse(readFileSync(new URL("../config/partners.json", import.meta.url), "utf8"));
const aviasales = config.aviasales;
for (const key of ["base", "campaign_id", "erid", "p", "trs", "search"]) {
  assert.equal(TICKET_PARTNER[key], aviasales[key], key);
}
assert.equal(TICKET_PARTNER.marker, String(config.marker));
assert.equal(TICKET_PARTNER.marker, "765617");

function inner(url) {
  return new URL(url).searchParams.get("u");
}

const partner = TICKET_PARTNER;
const simple = searchTicketsUrl({
  origin: "MOW",
  destination: "SHA",
  depart: "2026-12-12",
  partner,
  subId: "miniapp_route",
});
assert.match(simple, /marker=765617/);
assert.equal(inner(simple), "https://www.aviasales.ru/search/MOW1212SHA1");
assert.equal(inner(simple).includes("marker"), false);

const multi = searchTicketsUrl({
  segments: [
    { origin: "MOW", destination: "KZN", depart: "2026-12-12" },
    { origin: "KZN", destination: "SHA", depart: "2026-12-13" },
  ],
  partner,
  subId: "miniapp_route",
});
assert.match(multi, /marker=765617/);
const multiPath = inner(multi);
assert.equal(multiPath, "https://www.aviasales.ru/search/MOW1212KZN1312SHA1");
for (const code of ["MOW", "KZN", "SHA"]) assert.equal(multiPath.includes(code), true, code);
assert.equal(multiPath.includes("marker"), false);
assert.equal(searchTicketsUrl({
  segments: [
    { origin: "MOW", destination: "HKG", depart: "2026-12-12" },
    { origin: "BKK", destination: "MOW", depart: "2026-12-20" },
  ],
  partner,
  subId: "miniapp_route",
}), "");

const trip = renderShell(shellState({
  route: parseShellRoute("#/trip"),
  trips: [DEMO_TRIP],
}));
assert.match(trip, new RegExp(`data-slot="ticket-links"[\\s\\S]*${TICKET_BUTTON}`));
assert.equal([...trip.matchAll(new RegExp(TICKET_BUTTON, "g"))].length, 1);
const tripUrl = trip.match(/data-slot="ticket-links"[\s\S]*?data-url="([^"]+)"/);
assert.ok(tripUrl);
const decoded = tripUrl[1].replaceAll("&amp;", "&");
assert.match(decoded, /marker=765617/);
assert.equal(inner(decoded), "https://www.aviasales.ru/search/MOW1212SHA1");
const tripWithoutAddons = trip.replace(/<section class="ut-seg" data-slot="ticket-addons">[\s\S]*?<\/section>/, "");
assert.match(trip, /data-slot="ticket-addons"/);
assert.equal(tripWithoutAddons.includes("₽"), false);
assert.equal(/\d[\s\u00a0]?(руб|USD|EUR)/.test(trip), false);

const china = ticketVariants({
  origin: "Москва",
  destination: "Китай",
  country: "Китай",
  depart: "2026-12-12",
  flights: [],
});
assert.equal(china.length, 2);
assert.equal(inner(china[0].url), "https://www.aviasales.ru/search/MOW1212BJS1");
assert.equal(inner(china[1].url), "https://www.aviasales.ru/search/MOW1212SHA1");
for (const item of china) assert.match(item.url, /marker=765617/);

const chain = ticketVariants({
  origin: "Москва",
  destination: "Шанхай",
  depart: "2026-12-12",
  flights: [
    { from: "Москва", to: "Казань", date: "2026-12-12" },
    { from: "Казань", to: "Шанхай", date: "2026-12-13" },
  ],
});
assert.equal(chain.length, 1);
assert.equal(inner(chain[0].url), "https://www.aviasales.ru/search/MOW1212KZN1312SHA1");

const unknown = renderShell(shellState({
  route: parseShellRoute("#/trip"),
  trips: [{ ...DEMO_TRIP, origin: "Атлантида", destination: "Лиссабон" }],
}));
assert.equal(unknown.includes(TICKET_BUTTON), false);
assert.equal(unknown.includes("data-slot=\"ticket-links\""), false);

const legs = renderShell(shellState({
  route: parseShellRoute("#/trip/flight-add"),
  trips: [DEMO_TRIP],
  flightDraft: [
    { number: "SU 204", date: "12.12.2026", legId: "" },
    { number: "", date: "", legId: "" },
  ],
}));
const legButtons = [...legs.matchAll(/data-shell="ticket-link"/g)];
assert.equal(legButtons.length, 2);
assert.equal([...legs.matchAll(new RegExp(TICKET_BUTTON, "g"))].length, 2);
assert.match(legs, /MOW1212KZN1/);
assert.match(legs, /KZN1212SHA1/);
assert.match(legs, /marker=765617/);
