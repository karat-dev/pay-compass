/** Airline card. Reliability and bonuses are separate scores.
 *  Change RATING_SCALE to retune the draft marks. Missing parts stay «мало данных».
 *  A bonus is shown only with an https source and a check date. The airline site is linked only when the bonus is exclusive to that site.
 */

import { AIRLINE_RECORDS, confirmedSanction, renderSanctionBadge } from "./attention.js";
import { factDot, lineCheckLabel } from "./fact_stamp.js";
import {
  LOYALTY_PROGRAMS,
  allianceLabel,
  programFact,
  programLabel,
} from "./loyalty_catalog.js";
import { renderTicketButton } from "./ticket_link.js";
import { esc } from "./ui.js";

export const LOW_DATA = "мало данных";
export const VIA_AVIASALES = "работает через Aviasales";
export const AIRLINE_SITE = "На сайте авиакомпании";

/** Draft scale. Reliability max is the sum of the parts. Bonus points are a count of groups, capped by bonusMax. */
export const RATING_SCALE = {
  parts: [
    { id: "punctuality", label: "Пунктуальность", max: 3 },
    { id: "safety", label: "Безопасность", max: 2 },
    { id: "convenience", label: "Удобство", max: 2, hint: "багаж в тарифе, онлайн-регистрация" },
  ],
  bonusMax: 3,
  bonusGroups: [
    { id: "stopover", types: ["stopover", "transit"] },
    { id: "stay", types: ["hotel", "lounge"] },
    { id: "other", types: ["baggage", "other"] },
  ],
};

function codesOf(item) {
  return String((item && item.iata) || "")
    .toUpperCase()
    .split("/")
    .map((part) => part.trim())
    .filter(Boolean);
}

function httpsUrl(value) {
  return /^https:\/\//.test(String(value || ""));
}

function emptyRecord(item) {
  return {
    id: item.id,
    airline: item.airline,
    iata: item.iata,
    sourceUrl: "",
    checked: "",
    rating: {},
    stopover: null,
    bonuses: [],
  };
}

export function airlineModel(slug) {
  const id = String(slug || "").trim().toLowerCase();
  if (!id) return null;
  const record = AIRLINE_RECORDS.find((item) => item.id === id) || null;
  let program = LOYALTY_PROGRAMS.find((item) => item.id === id) || null;
  if (!program && record) {
    const codes = codesOf(record);
    program = LOYALTY_PROGRAMS.find((item) => codesOf(item).some((code) => codes.includes(code))) || null;
  }
  if (!record && !program) return null;
  const base = program || record;
  return {
    id: base.id,
    airline: (record && record.airline) || program.airline,
    iata: (record && record.iata) || program.iata,
    program,
    record: record || emptyRecord(base),
  };
}

function stopoverItems(record) {
  const stop = record && record.stopover;
  if (!stop) return [];
  const list = Array.isArray(stop) ? stop : [stop];
  return list.map((item) => ({ ...item, type: item.type || "stopover" }));
}

function checkedIso(value) {
  return /^\d{4}-\d{2}-\d{2}/.test(String(value || ""));
}

function sourcedItems(record) {
  return stopoverItems(record)
    .concat(Array.isArray(record && record.bonuses) ? record.bonuses : [])
    .filter((item) => httpsUrl(item && item.sourceUrl) && checkedIso(item && item.checked));
}

export function rateAirline(record) {
  const rating = (record && record.rating) || {};
  const parts = RATING_SCALE.parts.map((part) => {
    const raw = rating[part.id];
    const blank = raw === null || raw === undefined || raw === "";
    const value = Number(raw);
    const ok = !blank && Number.isInteger(value) && value >= 0 && value <= part.max;
    return {
      id: part.id,
      label: part.label,
      max: part.max,
      missing: !ok,
      value: ok ? value : null,
    };
  });
  const missing = parts.some((part) => part.missing);
  const reliability = {
    max: parts.reduce((sum, part) => sum + part.max, 0),
    missing,
    value: missing ? null : parts.reduce((sum, part) => sum + part.value, 0),
    parts,
  };
  const items = sourcedItems(record);
  const groups = RATING_SCALE.bonusGroups.map((group) => ({
    id: group.id,
    hit: items.some((item) => group.types.includes(item.type)),
  }));
  const bonuses = {
    max: RATING_SCALE.bonusMax,
    value: Math.min(RATING_SCALE.bonusMax, groups.filter((group) => group.hit).length),
    groups,
  };
  return { reliability, bonuses };
}

/** Site link only for an exclusive bonus with an https source. Otherwise the ticket button. */
export function bonusOffer(item) {
  if (!item || !httpsUrl(item.sourceUrl) || !checkedIso(item.checked)) {
    return { visible: false, siteUrl: "", tickets: false, viaAviasales: false };
  }
  const exclusive = item.exclusiveSite === true;
  return {
    visible: true,
    siteUrl: exclusive ? String(item.sourceUrl) : "",
    tickets: !exclusive,
    viaAviasales: !exclusive && item.viaAviasales === true,
  };
}

export function buySource(record) {
  const buy = record && record.buy;
  if (!buy || !httpsUrl(buy.sourceUrl) || !checkedIso(buy.checked)) return null;
  return buy;
}

export function ratingLegend() {
  const parts = RATING_SCALE.parts.map((part) => {
    const hint = part.hint ? ` (${part.hint})` : "";
    return `${part.label.toLowerCase()} 0–${part.max}${hint}`;
  }).join(", ");
  const max = RATING_SCALE.parts.reduce((sum, part) => sum + part.max, 0);
  return `Надёжность и удобство — сумма до ${max}: ${parts}. Если по пункту нет данных, пишем «мало данных» и не ставим цифру. Бонусы считаются отдельно, от 0 до ${RATING_SCALE.bonusMax}: стоповер или транзитная программа, отель или зал, прочее. Ноль бонусов не снижает надёжность.`;
}

function stampFor(item) {
  const fact = {
    sourceUrl: item && item.sourceUrl,
    sourceKind: "official",
    checked: (item && item.checked) || "",
    zone: item && item.checked ? "green" : "yellow",
  };
  const label = lineCheckLabel(fact);
  if (!label) return "";
  const dot = factDot(fact);
  return `<p class="ut-ver"><i class="ut-dot ut-dot-${dot}"></i>${esc(label)}</p>`;
}

function scoreLine(score) {
  if (score.missing || score.value === null) return LOW_DATA;
  return `${score.value} из ${score.max}`;
}

function offerHtml(item, ticketUrl) {
  const offer = bonusOffer(item);
  if (!offer.visible) return "";
  const via = offer.viaAviasales ? `<p data-via-aviasales="true">${esc(VIA_AVIASALES)}</p>` : "";
  const site = offer.siteUrl
    ? `<p><a href="${esc(offer.siteUrl)}" data-shell="source-link" data-url="${esc(offer.siteUrl)}" data-airline-site="true">${esc(AIRLINE_SITE)}</a></p>`
    : "";
  const tickets = offer.tickets ? renderTicketButton(ticketUrl) : "";
  return `<div class="ut-attention-point" data-bonus="${esc(item.id || item.type || "bonus")}">
    <h3>${esc(item.title || "Бонус")}</h3>
    <p>${esc(item.text || "")}</p>
    ${via}${site}${tickets}${stampFor(item)}
  </div>`;
}

function ratingHtml(record) {
  const score = rateAirline(record);
  const parts = score.reliability.parts.map((part) => (
    `<p>${esc(part.label)} — ${part.missing ? LOW_DATA : `${part.value} из ${part.max}`}</p>`
  )).join("");
  return `<section class="ut-seg" data-slot="airline-rating">
    <div class="ut-seg-head"><h2>Рейтинг</h2></div>
    <p data-reliability="${score.reliability.missing ? "low" : score.reliability.value}">Надёжность и удобство — ${esc(scoreLine(score.reliability))}</p>
    <details class="ut-rating-help">
      <summary aria-label="Как устроена шкала">?</summary>
      <p>${esc(ratingLegend())}</p>
    </details>
    ${parts}
    <p data-bonus-score="${score.bonuses.value}">Бонусы — ${score.bonuses.value} из ${score.bonuses.max}</p>
  </section>`;
}

function loyaltyHtml(program) {
  if (!program) {
    return `<section class="ut-seg" data-slot="airline-loyalty"><div class="ut-seg-head"><h2>Программа лояльности</h2></div><p>В справочнике нет программы лояльности этой авиакомпании.</p></section>`;
  }
  const fact = programFact(program);
  const label = lineCheckLabel(fact);
  if (!label) {
    return `<section class="ut-seg" data-slot="airline-loyalty">
      <div class="ut-seg-head"><h2>Программа лояльности</h2></div>
      <p>${esc(program.airline)}</p>
      <p>мало данных</p>
    </section>`;
  }
  const dot = factDot(fact);
  const meaning = dot === "green" ? "официальный источник" : "неофициальный источник";
  const link = fact.sourceUrl
    ? `<p><a href="${esc(fact.sourceUrl)}" data-shell="source-link" data-url="${esc(fact.sourceUrl)}">Сайт программы</a></p>`
    : "";
  return `<section class="ut-seg" data-slot="airline-loyalty">
    <div class="ut-seg-head"><h2>Программа лояльности</h2></div>
    <p><i class="ut-dot ut-dot-${dot}" title="${meaning}"></i>${esc(programLabel(program.program))}</p>
    <p>Альянс: ${esc(allianceLabel(program.allianceId))}</p>
    ${link}
    <p class="ut-ver"><i class="ut-dot ut-dot-${dot}"></i>${esc(label)}</p>
    <p>Правила начисления — на сайте программы.</p>
  </section>`;
}

function buyHtml(record) {
  const buy = buySource(record);
  if (!buy) return "";
  const url = String(buy.sourceUrl);
  return `<section class="ut-seg" data-slot="airline-buy">
    <div class="ut-seg-head"><h2>Где покупать выгоднее</h2></div>
    <p>${esc(buy.text || "")}</p>
    <p><a href="${esc(url)}" data-shell="source-link" data-url="${esc(url)}">${esc(buy.sourceTitle || "Источник")}</a></p>
    ${stampFor(buy)}
  </section>`;
}

export function renderAirlineBody(model, options = {}) {
  if (!model) return "";
  const record = model.record || {};
  const ticketUrl = options.ticketUrl || "";
  const bonuses = (Array.isArray(record.bonuses) ? record.bonuses : []).map((item) => offerHtml(item, ticketUrl)).join("");
  const bonusBlock = bonuses || `<p>${esc("Подтверждённых бонусов с официального сайта пока нет.")}</p>`;
  const stops = stopoverItems(record).map((item) => offerHtml(item, ticketUrl)).join("");
  const stopBlock = stops || `<p>${esc(LOW_DATA)}</p>`;
  const sanction = renderSanctionBadge(record);
  return `<div data-slot="airline-page" data-airline="${esc(model.id)}">
    <p class="ut-lead">${esc(model.airline)} · ${esc(model.iata || "")}</p>
    ${sanction}
    ${ratingHtml(record)}
    <section class="ut-seg" data-slot="airline-bonuses">
      <div class="ut-seg-head"><h2>Бонусы авиакомпании</h2></div>
      ${bonusBlock}
    </section>
    <section class="ut-seg" data-slot="airline-stopover">
      <div class="ut-seg-head"><h2>Стоповеры</h2></div>
      ${stopBlock}
    </section>
    ${loyaltyHtml(model.program)}
    ${buyHtml(record)}
  </div>`;
}
