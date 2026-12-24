/** Attention section and sanctioned-carrier plaque. */

import assert from "node:assert/strict";

import {
  AIRLINE_RECORDS,
  ATTENTION_TITLE,
  MEANING_TITLE,
  NOT_LEGAL,
  SELF_TRANSFER_TEXT,
  attentionPoints,
  confirmedSanction,
  matchedPairs,
  placeRisk,
  renderAttention,
  renderSanctionBadge,
} from "../miniapp/js/attention.js";
import { pinStaleAsOf } from "../miniapp/js/fact_freshness.js";
import { DEMO_TRIP, renderShell, shellState } from "../miniapp/js/shell_screens.js";
import { parseShellRoute } from "../miniapp/js/shell_router.js";
import { TICKET_BUTTON, separateTickets, ticketVariants } from "../miniapp/js/ticket_link.js";

pinStaleAsOf("2026-12-15");

const OFAC = "https://sanctionssearch.ofac.treas.gov/Details.aspx?id=12927";

assert.equal(AIRLINE_RECORDS.filter((item) => confirmedSanction(item)).map((item) => item.airline).join(","), "Mahan Air");
assert.equal(confirmedSanction(AIRLINE_RECORDS[0]).sourceUrl, OFAC);

assert.equal(renderSanctionBadge({
  airline: "Test Air",
  iata: "ZZ",
  sanction: { flag: true, sourceUrl: "https://example.com/list", sourceTitle: "Example list", checked: "2026-12-15", sourceKind: "official", meaning: "Короткий смысл." },
}).includes("https://example.com/list"), true);
assert.equal(renderSanctionBadge({
  airline: "Quiet Air",
  iata: "QQ",
  sanction: { flag: false, sourceUrl: "https://example.com/list", sourceTitle: "Example list", checked: "2026-12-15", sourceKind: "official" },
}), "");
assert.equal(renderSanctionBadge({
  airline: "No Source",
  iata: "NS",
  sanction: { flag: true, sourceUrl: "", sourceTitle: "нет ссылки", checked: "2026-12-15" },
}), "");
assert.equal(renderSanctionBadge({ airline: "Plain", iata: "SU" }), "");

const shanghai = renderShell(shellState({
  route: parseShellRoute("#/trip"),
  trips: [DEMO_TRIP],
}));
assert.match(shanghai, new RegExp(`data-slot="attention"[\\s\\S]*${ATTENTION_TITLE}`));
assert.match(shanghai, /Самостоятельная пересадка/);
assert.match(shanghai, /Короткая стыковка/);
assert.match(shanghai, /Смена аэропорта/);
assert.match(shanghai, /Санкционный перевозчик/);
assert.match(shanghai, /PVG и SHA/);
assert.match(shanghai, /210 минут/);
assert.match(shanghai, /срок сверки истёк · последняя сверка 28\.03\.2025/);
assert.equal(shanghai.includes("PEK и PKX (Пекин)"), false);
assert.match(shanghai, new RegExp(SELF_TRANSFER_TEXT.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
assert.equal([...shanghai.matchAll(new RegExp(SELF_TRANSFER_TEXT.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g"))].length, 1);
assert.equal(shanghai.includes("дешевле"), false);
const shanghaiWithoutAddons = shanghai.replace(/<section class="ut-seg" data-slot="ticket-addons">[\s\S]*?<\/section>/, "");
assert.equal(shanghaiWithoutAddons.includes("₽"), false);
assert.equal([...shanghai.matchAll(new RegExp(TICKET_BUTTON, "g"))].length, 1);
assert.equal(shanghai.includes('data-sanction="'), false);

const chinaNames = matchedPairs({ destination: "Китай", country: "Китай" }).map((item) => item.id);
assert.deepEqual(chinaNames, ["pek-pkx", "pvg-sha"]);
const beijing = attentionPoints({ destination: "Пекин", country: "Китай" }).map((item) => item.id);
assert.equal(beijing.includes("pair-pek-pkx"), false);
assert.equal(beijing.includes("pair-pvg-sha"), false);
assert.equal(beijing.includes("buffer-pvg-sha"), false);
const istanbul = matchedPairs({ destination: "Стамбул", country: "Турция" }).map((item) => item.id);
assert.deepEqual(istanbul, ["ist-saw"]);
assert.deepEqual(matchedPairs({ destination: "Тбилиси", country: "Грузия" }), []);
assert.deepEqual(matchedPairs({ destination: "Пхукет", country: "Таиланд" }).map((item) => item.id), []);

const plain = { origin: "Москва", destination: "Гонконг", country: "Гонконг", flights: [] };
assert.equal(separateTickets(plain), false);
const connected = separateTickets({
  flights: [
    { from: "Москва", to: "Казань", date: "2026-12-12" },
    { from: "Казань", to: "Шанхай", date: "2026-12-13" },
  ],
});
assert.equal(connected, false);
const split = {
  origin: "Москва",
  destination: "Гонконг",
  country: "Гонконг",
  flights: [
    { from: "Москва", to: "Гонконг", date: "2026-12-12" },
    { from: "Бангкок", to: "Москва", date: "2026-12-20" },
  ],
};
assert.equal(separateTickets(split), true);
const splitHtml = renderAttention(split, { separate: true });
assert.match(splitHtml, /не складываются в одну стыковку/);
assert.match(splitHtml, /data-self-transfer="true"/);
const chainHtml = renderAttention({ destination: "Шанхай", country: "Китай" }, { separate: false });
assert.equal(chainHtml.includes("не складываются в одну стыковку"), false);

const thailand = ticketVariants({
  origin: "Москва",
  destination: "Таиланд",
  country: "Таиланд",
  depart: "2026-12-12",
  flights: [],
});
assert.deepEqual(thailand.map((item) => item.title), ["Пхукет", "Бангкок"]);
assert.equal(placeRisk("Пхукет"), 0);
assert.equal(placeRisk("Бангкок"), 1);
assert.equal(placeRisk("Пекин"), placeRisk("Шанхай"));

const mahanTrip = renderShell(shellState({
  route: parseShellRoute("#/trip"),
  trips: [{
    ...DEMO_TRIP,
    flights: [{ id: "w5", number: "W5 108", date: "2026-12-12", from: "Москва", to: "Шанхай" }],
  }],
}));
const badges = [...mahanTrip.matchAll(/data-sanction="W5"/g)];
assert.equal(badges.length >= 1, true);
assert.match(mahanTrip, new RegExp(OFAC.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
assert.match(mahanTrip, new RegExp(MEANING_TITLE));
assert.match(mahanTrip, new RegExp(NOT_LEGAL));
assert.match(mahanTrip, /сверено 15\.12\.2026/);
assert.match(mahanTrip, /Mahan Air \(W5\) есть среди рейсов поездки/);
assert.equal([...mahanTrip.matchAll(new RegExp(TICKET_BUTTON, "g"))].length, 1);

const aeroflot = renderShell(shellState({
  route: parseShellRoute("#/trip"),
  trips: [{
    ...DEMO_TRIP,
    flights: [{ id: "su", number: "SU 204", date: "2026-12-12", from: "Казань", to: "Шанхай" }],
  }],
}));
assert.equal(aeroflot.includes('data-sanction="'), false);

const directory = renderShell(shellState({
  route: parseShellRoute("#/guide/airlines"),
  query: "Mahan",
}));
assert.match(directory, /data-airline-notice="mahan-air"/);
assert.match(directory, /data-sanction="W5"/);
assert.match(directory, new RegExp(OFAC.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
assert.match(directory, /сверено 15\.12\.2026/);

const turkish = renderShell(shellState({
  route: parseShellRoute("#/guide/airlines"),
  query: "Turkish",
}));
assert.equal(turkish.includes('data-sanction="'), false);
assert.equal(turkish.includes(OFAC), false);
assert.match(turkish, /Miles&amp;Smiles/);

const sky = renderShell(shellState({
  route: parseShellRoute("#/guide/airlines"),
  alliance: "sky",
}));
assert.equal(sky.includes("Mahan Air"), false);

const open = renderShell(shellState({
  route: parseShellRoute("#/guide/airlines"),
}));
assert.match(open, /data-sanction="W5"/);

const draft = renderShell(shellState({
  route: parseShellRoute("#/trip/flight-add"),
  trips: [DEMO_TRIP],
  flightDraft: [
    { number: "W5 108", date: "12.12.2026", legId: "" },
    { number: "", date: "", legId: "" },
  ],
}));
assert.match(draft, /data-sanction="W5"/);
assert.match(draft, /data-source-url="https:\/\/sanctionssearch\.ofac\.treas\.gov\/Details\.aspx\?id=12927"/);
