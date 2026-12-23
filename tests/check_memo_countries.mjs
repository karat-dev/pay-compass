/** PDF memo for the six MVP countries: catalog facts, QR hosts, wrapping. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pinStaleAsOf } from "../miniapp/js/fact_freshness.js";

pinStaleAsOf("2026-12-15");
const { buildMemo } = await import("../miniapp/js/memo_content.js");
const { buildMemoPdf, readMemoPdf } = await import("../miniapp/js/memo_pdf.js");
const { qrMatrix } = await import("../miniapp/js/qr_code.js");
const { visibleSectionFacts } = await import("../miniapp/js/country_hub.js");
const { GATHERING_COUNTRY_TEXT, GATHERING_TEXT } = await import("../miniapp/js/gathering.js");

const SECTIONS = ["entry", "pay", "link", "insurance", "transport"];
const TRIPS = [
  { slug: "china", country: "Китай", destination: "Шанхай", entry: /Безвиз для паспорта РФ до 30 дней/ },
  { slug: "hong_kong", country: "Гонконг", destination: "Гонконг", entry: /въезд без визы до 14 дней/ },
  { slug: "thailand", country: "Таиланд", destination: "Бангкок", entry: /въезд без визы до 30 дней/ },
  { slug: "uae", country: "ОАЭ", destination: "Дубай", entry: /въезд без визы до 90 дней/ },
  { slug: "turkey", country: "Турция", destination: "Стамбул", entry: /въезд без визы до 60 дней/ },
  { slug: "georgia", country: "Грузия", destination: "Тбилиси", entry: /въезд без визы до 1 года/ },
];

const fontBytes = readFileSync(new URL("../miniapp/fonts/DejaVuSans.ttf", import.meta.url));

function compact(text) {
  return String(text || "").replace(/\u00A0/g, " ").replace(/\s+/g, "");
}

for (const trip of TRIPS) {
  const memo = buildMemo({
    trip: {
      origin: "Москва",
      destination: trip.destination,
      country: trip.country,
      depart: "2026-12-12",
      ret: "2026-12-20",
    },
    sections: SECTIONS,
    created: "2026-12-23",
  });
  const memoText = JSON.stringify(memo);
  assert.match(memo.blocks[0].lines.join(" "), trip.entry, `${trip.slug} entry`);
  assert.equal(memo.blocks[0].lines.some((line) => line.startsWith("Собираем данные")), false, `${trip.slug} entry gathering`);
  assert.equal(visibleSectionFacts(trip.slug, "pay").length > 0, true, `${trip.slug} pay catalog`);
  assert.equal(memo.blocks[1].lines.some((line) => line.startsWith("Собираем данные")), false, `${trip.slug} pay gathering`);
  assert.equal(visibleSectionFacts(trip.slug, "transport").length > 0, true, `${trip.slug} transport catalog`);
  assert.equal(memo.blocks[4].lines.some((line) => line.startsWith("Собираем данные")), false, `${trip.slug} transport gathering`);
  assert.equal(memo.blocks[2].lines[0], GATHERING_COUNTRY_TEXT, `${trip.slug} link`);
  assert.equal(memo.blocks[3].lines[0], GATHERING_COUNTRY_TEXT, `${trip.slug} insurance`);
  assert.equal(memoText.includes(GATHERING_TEXT), false, `${trip.slug} city gathering`);
  assert.equal(memo.subtitle.includes("Гонконг · Гонконг"), false, `${trip.slug} subtitle`);
  if (trip.slug === "hong_kong") assert.match(memo.subtitle, /^Гонконг · /);
  assert.equal(memo.links.length > 0, true, `${trip.slug} qr`);
  for (const link of memo.links) {
    assert.match(String(link.url || ""), /^https:\/\//, `${trip.slug} qr url`);
    assert.equal(Boolean(link.host), true, `${trip.slug} qr host`);
    const qr = qrMatrix(link.url, { mask: 0 });
    assert.equal(qr.modules.length, qr.size, `${trip.slug} qr size`);
    assert.equal(qr.modules[0][0], 1, `${trip.slug} qr finder`);
  }
  if (trip.slug === "china") {
    assert.match(memoText, /около 55 минут/);
    assert.equal(memoText.includes("короче: 55 минут"), false);
    assert.equal(memo.links.some((item) => item.url.includes("support.mts.ru") && item.host === "support.mts.ru"), true);
  }

  const pdf = buildMemoPdf(memo, fontBytes);
  const read = readMemoPdf(pdf);
  assert.equal(read.pages, 2, `${trip.slug} pages`);
  assert.equal(read.text.includes("Подробности не поместились"), false, `${trip.slug} overflow`);
  assert.equal(read.text.includes("Гонконг · Гонконг"), false, `${trip.slug} pdf subtitle`);
  const flat = compact(read.text);
  for (const block of memo.blocks) {
    for (const line of block.lines) {
      assert.equal(flat.includes(compact(line).slice(0, 48)), true, `${trip.slug} missing ${line.slice(0, 60)}`);
    }
  }
  for (const link of memo.links) {
    assert.equal(read.links.includes(link.url), true, `${trip.slug} pdf qr ${link.url}`);
    assert.equal(flat.includes(compact(link.host)), true, `${trip.slug} pdf host ${link.host}`);
  }
  const pdfLines = read.text.split("\n");
  for (let i = 0; i < pdfLines.length; i += 1) {
    const line = pdfLines[i];
    if (/—$/.test(line) || /сверено$/.test(line) || /наш замер$/.test(line) || /последняя сверка$/.test(line)) {
      assert.fail(`${trip.slug} stamp split: ${line} || ${pdfLines[i + 1] || ""}`);
    }
  }
}

console.log("memo countries ok");
