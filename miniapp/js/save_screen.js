/** Unified save sheet: large sections and one trip. Sub-items are chosen in the memo, not here. */

import { SAVE_SECTIONS, stayText, tripForGuideSave } from "./memo_content.js";
import { esc } from "./ui.js";

function tripTitle(trip) {
  const origin = (trip && trip.origin) || "Москва";
  const destination = (trip && trip.destination) || "направление";
  return `${origin} → ${destination}`;
}

export function renderSave(state) {
  const trips = Array.isArray(state.trips) ? state.trips : [];
  const selectedId = state.saveTripId || (trips[0] && trips[0].id) || "";
  const rawTrip = trips.find((item) => item.id === selectedId) || trips[0] || null;
  const guideSlug = state.route && state.route.tab === "guide" ? String(state.route.slug || "") : "";
  const trip = tripForGuideSave(rawTrip, guideSlug);
  const chosen = new Set(state.saveSections || []);
  const rows = SAVE_SECTIONS.map((item) => {
    const on = chosen.has(item.id);
    return `<button type="button" class="ut-checkrow" data-shell="save-section" data-id="${item.id}" aria-pressed="${on ? "true" : "false"}">
      <span class="ut-box${on ? " is-on" : ""}" aria-hidden="true">${on ? "✓" : ""}</span><span>${item.label}</span>
    </button>`;
  }).join("");
  const names = SAVE_SECTIONS.filter((item) => chosen.has(item.id)).map((item) => `«${item.label}»`);
  const summary = !trip
    ? "Если поездки ещё нет — сначала выберите или создайте поездку."
    : names.length
      ? `${names.join(" и ")} — в комплект поездки ${tripTitle(trip)}.`
      : "Выберите разделы и поездку.";
  const ready = Boolean(trip && names.length && !state.saveBusy);
  const sent = state.saveSent;
  const sentHtml = sent
    ? `<div class="ut-sent"><b>${sent.delivered ? "📄 Отправлено в чат" : "📄 Файл на устройстве"}</b><div>${esc(sent.title)} · ${esc(sent.stay)}</div></div>`
    : "";
  const destination = trip
    ? `<section class="ut-destination"><b>В поездку: ${esc(tripTitle(trip))}</b><div class="ut-hint">${esc(stayText(trip.depart, trip.ret))}</div><button type="button" class="ut-quiet" data-shell="save-next-trip">Выбрать другую поездку ›</button></section>`
    : `<section class="ut-destination"><b>Поездка не выбрана</b><div class="ut-hint">Сначала создайте поездку</div><button type="button" class="ut-quiet" data-shell="route" data-path="/trip">К поездке ›</button></section>`;
  return `<header class="ut-header"><h1 class="ut-h1"><button type="button" class="ut-back" data-shell="back" aria-label="Назад">‹</button>Сохранить</h1><button type="button" class="ut-sos" data-shell="sos">SOS</button></header>
    <p class="ut-hint ut-save-lead">Выберите разделы и поездку</p>
    ${destination}
    <p class="ut-hint">Это разделы информации, не список подготовки к поездке.</p>
    <section class="ut-save-group">${rows}</section>
    <section class="ut-save-summary"><h2>Будет сохранено</h2><p>${esc(summary)}</p></section>
    <button type="button" class="ut-primary ut-save${ready ? "" : " is-idle"}" data-shell="save-confirm" aria-disabled="${ready ? "false" : "true"}">Подтвердить сохранение</button>
    ${sentHtml}
    <button type="button" class="ut-secondary ut-inline-btn" data-shell="save-download" ${sent ? "" : "hidden"}>Скачать PDF</button>
    ${trip ? "" : `<p class="ut-hint">Если поездки ещё нет — сначала выберите или создайте поездку.</p>`}`;
}
