/** Live payment and transport catalogs for every guide country.
 *  A country page must not fall back to the country gathering card.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { derivePaymentBlock, PAYMENT_CATALOG } from "../miniapp/js/payment_catalog.js";
import { deriveLiveTransport, TRANSPORT_CATALOG } from "../miniapp/js/transport_catalog.js";
import { GATHERING_COUNTRY_TEXT } from "../miniapp/js/gathering.js";
import { renderShell, shellState } from "../miniapp/js/shell_screens.js";
import { parseShellRoute } from "../miniapp/js/shell_router.js";

const SLUGS = ["china", "turkey", "thailand", "uae", "georgia", "hong_kong"];
const VISA_NAME = {
  turkey: "Turkey",
  thailand: "Thailand",
  uae: "UAE",
  georgia: "Georgia",
  hong_kong: "Hong Kong",
};

const countries = JSON.parse(readFileSync(new URL("../database/data/countries.json", import.meta.url), "utf8"));
const airports = JSON.parse(readFileSync(new URL("../database/data/airport_facts_2026-10-27.json", import.meta.url), "utf8"));
const rides = readFileSync(new URL("../database/data/ride_services_research.jsonl", import.meta.url), "utf8")
  .trim()
  .split("\n")
  .filter(Boolean)
  .map((line) => JSON.parse(line));
const visas = JSON.parse(readFileSync(new URL("../database/data/visa_regimes.json", import.meta.url), "utf8"));

function transportCount(block) {
  const transfers = (block.transfers && block.transfers.facts) || [];
  return ["metro", "tariffs", "rides", "airports", "cards", "rental"]
    .reduce((sum, key) => sum + ((block[key] || []).length), transfers.length);
}

for (const slug of SLUGS) {
  const pay = PAYMENT_CATALOG[slug];
  const transport = TRANSPORT_CATALOG[slug];
  assert.ok(pay && pay.lines.length > 0, `${slug} payment`);
  assert.ok(pay.guide && pay.guide.payChips.length > 0, `${slug} guide`);
  assert.ok(transport && transportCount(transport) > 0, `${slug} transport`);

  const country = renderShell(shellState({ route: parseShellRoute(`#/guide/${slug}`) }));
  assert.equal(country.includes(GATHERING_COUNTRY_TEXT), false, `${slug} country`);
  assert.match(country, new RegExp(`data-slug="${slug}"`));

  const payScreen = renderShell(shellState({ route: parseShellRoute(`#/guide/${slug}/pay`) }));
  assert.equal(payScreen.includes(GATHERING_COUNTRY_TEXT), false, `${slug} pay`);
  assert.equal(payScreen.includes("Собираем данные по этому городу — добавим, как только сверим"), false, `${slug} pay city`);
  assert.match(payScreen, /data-slot="country-pay"/);

  const transportScreen = renderShell(shellState({ route: parseShellRoute(`#/guide/${slug}/transport`) }));
  assert.equal(transportScreen.includes(GATHERING_COUNTRY_TEXT), false, `${slug} transport page`);
  assert.match(transportScreen, /data-slot="guide-transport"/);
  assert.match(transportScreen, /Метро/);
  assert.equal(transportScreen.includes("Собираем данные по этому городу — добавим, как только сверим"), false, `${slug} transport city`);
}

for (const slug of Object.keys(VISA_NAME)) {
  assert.deepEqual(PAYMENT_CATALOG[slug], derivePaymentBlock(countries.countries[slug].sections, slug), slug);
  assert.deepEqual(TRANSPORT_CATALOG[slug], deriveLiveTransport(slug, {
    sections: countries.countries[slug].sections,
    airports,
    rides,
    visa: visas.find((row) => row.country === VISA_NAME[slug]),
  }), slug);
}

const rendered = SLUGS.map((slug) => renderShell(shellState({ route: parseShellRoute(`#/guide/${slug}/pay`) }))).join("\n");
assert.match(rendered, /Т-Банк/);
assert.match(rendered, /ВТБ/);
assert.match(rendered, /Мой МТС/);
assert.match(rendered, /TBC/);
assert.equal(rendered.includes("открытие 6 000"), false);
assert.equal(rendered.includes("4 500 ₽"), false);
assert.equal(rendered.includes("Mashreq без комиссии"), false);
assert.equal(rendered.includes("atb.su"), false);
assert.equal(rendered.includes("-lp-"), false);
assert.equal(rendered.includes("/debetcards/"), false);
assert.equal(JSON.stringify(PAYMENT_CATALOG).includes("https://www.atb.su/"), false);

const chinaPay = PAYMENT_CATALOG.china.lines;
assert.equal(chinaPay.every((line) => line.unverifiedStamp || line.sourceUrl.startsWith("https://") || line.sourceHeld === true), true);
assert.equal(chinaPay.some((line) => line.text.includes("T-Bank Pay") && line.sourceUrl.includes("rbc.ru")), true);

const heldSales = {
  fact_type: "fact",
  text: "пример",
  source: "https://www.atb.su/atb-karta-unionpay-lp-6/",
  source_kind: "official",
  date_verified: "2026-12-23",
  checked_at: "2026-12-23",
  zone: "yellow",
};
const heldLines = derivePaymentBlock({ "5_atms": { facts: [heldSales] } }, "uae").lines.filter((line) => !line.unverifiedStamp);
assert.equal(heldLines.length, 1);
assert.equal(heldLines[0].sourceHeld, true);
assert.equal(heldLines[0].sourceUrl, "");

const unsourced = derivePaymentBlock({
  "2_pay_on_site": { facts: [{ fact_type: "fact", text: "Mashreq без комиссии банкомата.", source: null, checked_at: "2026-10-13", source_kind: "media" }] },
}, "uae").lines.filter((line) => !line.unverifiedStamp);
assert.equal(unsourced.length, 0);
