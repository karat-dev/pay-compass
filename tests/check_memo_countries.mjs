/** PDF memo for the six MVP countries: catalog facts, QR hosts, wrapping. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pinStaleAsOf } from "../miniapp/js/fact_freshness.js";

pinStaleAsOf("2026-12-15");
const { buildMemo, tripForGuideSave } = await import("../miniapp/js/memo_content.js");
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

const fonts = {
  regular: readFileSync(new URL("../miniapp/fonts/DejaVuSans.ttf", import.meta.url)),
  bold: readFileSync(new URL("../miniapp/fonts/DejaVuSans-Bold.ttf", import.meta.url)),
};

function compact(text) {
  return String(text || "").replace(/\u00A0/g, " ").replace(/\s+/g, "");
}

assert.equal(fonts.bold.length >= 30000 && fonts.bold.length <= 45000, true, "bold subset size");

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
  for (const block of memo.blocks) {
    assert.equal(Array.isArray(block.facts), true, `${trip.slug} facts ${block.title}`);
    assert.equal(block.facts.length <= 4, true, `${trip.slug} digest ${block.title}`);
    if (block.extra > 0) {
      assert.match(block.more, new RegExp(`^Ещё ${block.extra} подробност(?:ь|и|ей) — в приложении$`), `${trip.slug} more ${block.title}`);
      assert.equal(block.lines.at(-1), block.more, `${trip.slug} more line ${block.title}`);
    }
  }
  const qrTitles = memo.links.map((link) => link.title);
  assert.equal(new Set(qrTitles).size, qrTitles.length, `${trip.slug} qr titles unique`);
  assert.equal(qrTitles.filter((title) => title === "Транспорт").length, 0, `${trip.slug} qr transport label`);
  for (const link of memo.links) {
    assert.match(String(link.url || ""), /^https:\/\//, `${trip.slug} qr url`);
    assert.equal(Boolean(link.host), true, `${trip.slug} qr host`);
    assert.equal(String(link.url).includes("itunes.apple.com/search"), false, `${trip.slug} qr itunes`);
    assert.equal(/\.(csv|json|xml)(?:[?#]|$)/i.test(link.url), false, `${trip.slug} qr raw file`);
    assert.equal(String(link.url).includes("/api/"), false, `${trip.slug} qr api`);
    assert.equal(Boolean(link.title) && link.title !== "Транспорт", true, `${trip.slug} qr title ${link.title}`);
    const qr = qrMatrix(link.url, { mask: 0 });
    assert.equal(qr.modules.length, qr.size, `${trip.slug} qr size`);
    assert.equal(qr.modules[0][0], 1, `${trip.slug} qr finder`);
  }
  const transportFacts = (memo.blocks.find((block) => block.title === "Транспорт") || {}).facts || [];
  for (const fact of transportFacts) {
    assert.equal(/^(EN|ZH|RU)(,\s*(EN|ZH|RU))+$/.test(fact.text), false, `${trip.slug} lang fragment ${fact.text}`);
    assert.equal(fact.text === "все 7 городов в списке направлений на главной", false, `${trip.slug} unlabeled ride`);
    assert.equal(fact.text === "доступен, есть поездки в/из аэропортов", false, `${trip.slug} unlabeled bolt`);
    assert.equal(fact.text === "Tbilisi в списке городов", false, `${trip.slug} unlabeled tbilisi`);
    assert.equal(fact.text.startsWith("штаб-квартира в Стамбуле"), false, `${trip.slug} unlabeled hq`);
  }
  if (trip.slug === "china") {
    assert.equal(transportFacts.some((fact) => fact.text.startsWith("Welcome Pickups:") || fact.text.startsWith("AMap Global:")), true);
    assert.equal(transportFacts.some((fact) => fact.text.startsWith("Транспортная карта:")), true);
    assert.equal(memo.links.some((item) => String(item.url).includes("itunes.apple.com")), false);
  }
  if (trip.slug === "georgia") {
    assert.equal(transportFacts.some((fact) => fact.text.startsWith("Bolt:")), true);
  }
  if (trip.slug === "turkey") {
    assert.equal(transportFacts.some((fact) => fact.text.startsWith("BiTaksi:") || fact.text.startsWith("Uber:")), true);
  }
  if (trip.slug === "china") {
    assert.equal(memo.links.some((item) => item.url.includes("support.mts.ru") && item.host === "support.mts.ru"), true);
    assert.match(memoText, /Мой МТС/);
  }

  const pdf = buildMemoPdf(memo, fonts);
  const raw = Buffer.from(pdf).toString("latin1");
  assert.equal(raw.includes("DejaVuSans-Bold"), true, `${trip.slug} bold font`);
  assert.equal(raw.includes("/F2"), true, `${trip.slug} F2`);
  const read = readMemoPdf(pdf);
  assert.equal(read.pages, 2, `${trip.slug} pages`);
  assert.equal(read.text.includes("Подробности не поместились"), false, `${trip.slug} overflow`);
  assert.equal(read.text.includes("Гонконг · Гонконг"), false, `${trip.slug} pdf subtitle`);
  assert.match(read.text, /Москва/);
  assert.match(read.text, new RegExp(trip.destination));
  assert.match(read.text, /Официальные ссылки/);
  assert.match(read.text, /Источники и свежесть/);
  const flat = compact(read.text);
  for (const block of memo.blocks) {
    for (const fact of block.facts) {
      assert.equal(flat.includes(compact(fact.text).slice(0, 48)), true, `${trip.slug} missing ${fact.text.slice(0, 60)}`);
      if (fact.stamp) {
        assert.equal(flat.includes(compact(fact.stamp)), true, `${trip.slug} stamp ${fact.stamp}`);
      }
    }
    if (block.more) assert.equal(flat.includes(compact(block.more)), true, `${trip.slug} more pdf ${block.title}`);
  }
  for (const link of memo.links) {
    assert.equal(read.links.includes(link.url), true, `${trip.slug} pdf qr ${link.url}`);
    assert.equal(flat.includes(compact(link.host)), true, `${trip.slug} pdf host ${link.host}`);
  }
  const pdfLines = read.text.split("\n");
  for (let i = 0; i < pdfLines.length; i += 1) {
    const line = pdfLines[i];
    if (/сверено$/.test(line) || /наш замер$/.test(line) || /последняя сверка$/.test(line) || /источник от$/.test(line) || /По опыту путешественников ·$/.test(line)) {
      assert.fail(`${trip.slug} stamp split: ${line} || ${pdfLines[i + 1] || ""}`);
    }
    if (/(сверено|наш замер|источник от|последняя сверка|По опыту путешественников ·)$/.test(line) && /^\d{2}\.\d{2}\.\d{4}/.test(pdfLines[i + 1] || "")) {
      assert.fail(`${trip.slug} stamp date split: ${line} || ${pdfLines[i + 1] || ""}`);
    }
  }

  const fallback = readMemoPdf(buildMemoPdf(memo, fonts.regular));
  assert.equal(fallback.pages, 2, `${trip.slug} fallback pages`);
  assert.equal(fallback.text.includes("Подробности не поместились"), false, `${trip.slug} fallback overflow`);
  assert.match(fallback.text, /Москва/);
}

const dubaiTrip = {
  origin: "Москва",
  destination: "Дубай",
  country: "ОАЭ",
  depart: "2026-12-12",
  ret: "2026-12-20",
};
const thailandSave = tripForGuideSave(dubaiTrip, "thailand");
assert.equal(thailandSave.country, "Таиланд");
assert.equal(thailandSave.destination, "Таиланд");
const thailandMemo = buildMemo({
  trip: thailandSave,
  slug: "thailand",
  sections: SECTIONS,
  created: "2026-12-23",
});
assert.match(thailandMemo.title, /Таиланд/);
assert.equal(thailandMemo.title.includes("Дубай"), false);
assert.match(thailandMemo.blocks[0].lines.join(" "), /въезд без визы до 30 дней/);
assert.equal(JSON.stringify(thailandMemo).includes("ОАЭ"), false);

console.log("memo countries ok");
