/** Example promo codes. Client-side only: no payment and no server. */

import { esc } from "./ui.js";
import { dotDate } from "./memo_content.js";

export const PROMO_FILTERS = [
  { id: "all", label: "Все" },
  { id: "stay", label: "Жильё" },
  { id: "tour", label: "Туры" },
  { id: "esim", label: "eSIM" },
  { id: "trip", label: "Для моей поездки" },
];

export const PROMOS = [
  {
    id: "yandex",
    service: "Яндекс Путешествия",
    value: "25%",
    kind: "stay",
    line: "Жильё в Шардже",
    until: "2026-11-30",
    audience: "для всех",
    places: ["шардж", "оаэ"],
  },
  {
    id: "avito",
    service: "Avito Путешествия",
    value: "1 500 ₽",
    kind: "stay",
    line: "Жильё от 10 000 ₽",
    until: "2026-12-31",
    audience: "только новым",
    newbie: true,
    places: [],
  },
  {
    id: "level",
    service: "Level Travel",
    value: "5 000 ₽",
    kind: "tour",
    line: "Туры от 200 000 ₽, Centara",
    until: "2026-12-31",
    audience: "",
    places: [],
  },
];

function tripBlob(trip) {
  return `${(trip && trip.destination) || ""} ${(trip && trip.country) || ""}`.toLowerCase();
}

export function filterPromos(promos, filter, query, trip) {
  const needle = String(query || "").trim().toLowerCase();
  return promos.filter((item) => {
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

export function renderPromo(state) {
  const filter = state.promoKind || "all";
  const trip = state.trips && state.trips[0];
  const chips = PROMO_FILTERS.map((item) => {
    const on = filter === item.id;
    return `<button type="button" class="ut-chip${on ? " is-on" : ""}" data-shell="promo-kind" data-id="${item.id}" aria-pressed="${on ? "true" : "false"}">${item.label}</button>`;
  }).join("");
  const hits = filterPromos(PROMOS, filter, state.query, trip);
  const cards = hits.map((item) => {
    const until = dotDate(item.until);
    const audience = item.newbie
      ? `<span class="ut-promo-warn">только новым</span> · <span class="ut-promo-ok">вы: новый ✓</span>`
      : esc(item.audience);
    const tail = [esc(item.line), until ? `до ${esc(until)}` : "", audience].filter(Boolean).join(" · ");
    return `<article class="ut-promo-card">
      <div class="ut-promo-card-top"><b>${esc(item.service)}</b><span>${esc(item.value)}</span></div>
      <p>${tail}</p>
    </article>`;
  }).join("");
  const empty = cards
    ? ""
    : `<p class="ut-lead">${filter === "trip" ? "Для этой поездки в примере промокодов нет." : filter === "esim" ? "В примере нет промокодов eSIM." : "Ничего не нашли."}</p>`;
  return `<header class="ut-header"><h1 class="ut-h1"><button type="button" class="ut-back" data-shell="back" aria-label="Назад">‹</button>Промокоды</h1><button type="button" class="ut-sos" data-shell="sos">SOS</button></header>
    <label class="ut-search"><span aria-hidden="true">🔍</span><input data-shell-field="search" type="search" enterkeyhint="search" autocomplete="off" placeholder="Сервис или страна" value="${esc(state.query || "")}"></label>
    <div class="ut-chips">${chips}</div>
    <div data-slot="promo">${cards}${empty}</div>
    <p class="ut-promo-note">«Новый пользователь» берётся из примера по каждому сервису. Пример, не сверено. Оплаты здесь нет.</p>`;
}
