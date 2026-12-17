/** Example promo codes. Client-side only: no payment and no server. */

import { factDot, lineCheckLabel } from "./fact_stamp.js";
import { esc } from "./ui.js";
import { dotDate } from "./memo_content.js";

export const PROMO_FILTERS = [
  { id: "all", label: "Все" },
  { id: "stay", label: "Жильё" },
  { id: "tour", label: "Туры" },
  { id: "esim", label: "eSIM" },
  { id: "trip", label: "Для моей поездки" },
];

export const PROMO_FOOT = "Сверенных примеров промокодов нет. Суммы и сроки без источника и даты сверки не показываем. Оплаты здесь нет.";

export const PROMOS = [
  {
    id: "avito",
    service: "Avito Путешествия",
    value: "1 500 ₽",
    kind: "stay",
    line: "Жильё от 10 000 ₽",
    until: "2027-06-30",
    audience: "только новым",
    newbie: true,
    places: [],
    code: "",
    zone: "yellow",
    checked: "",
  },
  {
    id: "level",
    service: "Level Travel",
    value: "5 000 ₽",
    kind: "tour",
    line: "Туры от 200 000 ₽, Centara",
    until: "2027-06-30",
    audience: "",
    places: [],
    code: "",
    zone: "yellow",
    checked: "",
  },
];

export function moscowToday(now = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Moscow",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);
    const pick = (type) => parts.find((part) => part.type === type).value;
    return `${pick("year")}-${pick("month")}-${pick("day")}`;
  } catch {
    return "";
  }
}

/** A promo whose until date is before today (Europe/Moscow) is not current. No until date stays visible. */
export function promoIsCurrent(promo, today) {
  const until = String((promo && promo.until) || "");
  const day = String(today || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(until) || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return true;
  return until >= day;
}

export function currentPromos(promos, today) {
  const day = today || moscowToday();
  return (Array.isArray(promos) ? promos : []).filter((item) => promoIsCurrent(item, day));
}

/** A promo example is shown only with an https source and a check date. */
export function promoFact(promo) {
  return {
    sourceUrl: promo && (promo.sourceUrl || promo.source),
    sourceKind: promo && promo.zone === "green" ? "official" : "media",
    checked: promo && promo.checked,
    zone: promo && promo.zone,
  };
}

export function promoVisible(promo) {
  return Boolean(lineCheckLabel(promoFact(promo)));
}

/** Official checked promos stamp «сверено ДД.ММ.ГГГГ». Anything else has no stamp. */
export function promoStamp(promo) {
  const fact = promoFact(promo);
  const label = lineCheckLabel(fact);
  if (!label) return { zone: "yellow", label: "" };
  return { zone: factDot(fact), label };
}

export function bannerPromo(promos, today) {
  return currentPromos(promos, today)[0] || null;
}

function tripBlob(trip) {
  return `${(trip && trip.destination) || ""} ${(trip && trip.country) || ""}`.toLowerCase();
}

export function filterPromos(promos, filter, query, trip, today) {
  const needle = String(query || "").trim().toLowerCase();
  return currentPromos(promos, today).filter((item) => {
    if (filter === "stay" || filter === "tour" || filter === "esim") {
      if (item.kind !== filter) return false;
    }
    if (filter === "trip") {
      const blob = tripBlob(trip);
      const hit = (item.places || []).some((place) => blob.includes(place));
      if (!hit) return false;
    }
    if (!needle) return true;
    const hay = `${item.service} ${item.line}`.toLowerCase();
    return hay.includes(needle);
  });
}

export function promoCodeBlock(promo, open) {
  const code = String((promo && promo.code) || "").trim();
  if (!code) return "";
  const id = esc(promo.id || "");
  if (open) {
    return `<p class="ut-code">Пример промокода: ${esc(code)}</p><button type="button" class="ut-promo-btn" data-shell="promo" data-id="${id}">Скрыть промокод</button>`;
  }
  return `<button type="button" class="ut-promo-btn" data-shell="promo" data-id="${id}">Показать промокод</button>`;
}

function promoOpen(state, id) {
  const map = state && state.openPromos;
  return Boolean(map && map[id]);
}

function examplesLink() {
  return `<section class="ut-promo" data-slot="home-promo">
      <p class="ut-fine">Сверенных примеров промокодов нет.</p>
      <button type="button" class="ut-linkish" data-shell="route" data-path="/promo">Промокоды ›</button>
    </section>`;
}

export function renderHomePromo(state, promos = PROMOS) {
  const list = Array.isArray(promos) ? promos : [];
  const promo = bannerPromo(list);
  if (!promo || !promoVisible(promo)) return list.length ? examplesLink() : "";
  const stamp = promoStamp(promo);
  const until = dotDate(promo.until);
  const value = promo.bannerValue || promo.value;
  const line = promo.bannerLine || promo.line;
  const mark = promo.mark || String(promo.service || "?").slice(0, 1);
  const fine = [promo.limitNote, stamp.label].filter(Boolean).join(" · ");
  return `<section class="ut-promo" data-slot="home-promo" data-promo="${esc(promo.id)}">
      <div class="ut-promo-top"><span class="ut-partner">Партнёр</span><button type="button" class="ut-linkish" data-shell="route" data-path="/promo">Все промокоды ›</button></div>
      <div class="ut-promo-brand"><span>${esc(mark)}</span><span><b>${esc(promo.service)}</b><small>${until ? `до ${esc(until)}` : ""}</small></span></div>
      <p class="ut-promo-value">${esc(value)}</p>
      <p class="ut-promo-line">${esc(line)}</p>
      ${promoCodeBlock(promo, promoOpen(state, promo.id))}
      <p class="ut-fine">${esc(fine)}<br>Шаблон баннера · тема «Обычная»</p>
    </section>`;
}

export function renderPromo(state) {
  const filter = state.promoKind || "all";
  const trip = state.trips && state.trips[0];
  const chips = PROMO_FILTERS.map((item) => {
    const on = filter === item.id;
    return `<button type="button" class="ut-chip${on ? " is-on" : ""}" data-shell="promo-kind" data-id="${item.id}" aria-pressed="${on ? "true" : "false"}">${item.label}</button>`;
  }).join("");
  const hits = filterPromos(PROMOS, filter, state.query, trip).filter(promoVisible);
  const cards = hits.map((item) => {
    const until = dotDate(item.until);
    const stamp = promoStamp(item);
    const who = item.newbie
      ? `<span class="ut-promo-warn">только новым</span>`
      : esc(item.audience || "");
    const tail = [esc(item.line), until ? `до ${esc(until)}` : "", who].filter(Boolean).join(" · ");
    return `<article class="ut-promo-card" data-promo="${esc(item.id)}">
      <div class="ut-promo-card-top"><b>${esc(item.service)}</b><span>${esc(item.value)}</span></div>
      <p>${tail}</p>
      ${stamp.label ? `<p class="ut-ver"><i class="ut-dot ut-dot-${stamp.zone}"></i>${esc(stamp.label)}</p>` : ""}
      ${promoCodeBlock(item, promoOpen(state, item.id))}
    </article>`;
  }).join("");
  const empty = cards
    ? ""
    : `<p class="ut-lead">${filter === "trip" ? "Для этой поездки в примере промокодов нет." : filter === "esim" ? "В примере нет промокодов eSIM." : "Ничего не нашли."}</p>`;
  return `<header class="ut-header"><h1 class="ut-h1"><button type="button" class="ut-back" data-shell="back" aria-label="Назад">‹</button>Промокоды</h1><button type="button" class="ut-sos" data-shell="sos">SOS</button></header>
    <label class="ut-search"><span aria-hidden="true">🔍</span><input data-shell-field="search" type="search" enterkeyhint="search" autocomplete="off" placeholder="Сервис или страна" value="${esc(state.query || "")}"></label>
    <div class="ut-chips">${chips}</div>
    <div data-slot="promo">${cards}${empty}</div>
    <p class="ut-promo-note">${PROMO_FOOT}</p>`;
}
