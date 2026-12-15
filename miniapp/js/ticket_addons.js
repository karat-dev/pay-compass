/** Add-ons on top of a ticket. Not the ticket price.
 *  Baggage comes from the airline record. A cabin seat is the unpaid line with no amount,
 *  unless seat.free is set together with an https source and checkedAt. A city transfer uses AIRPORT_CITY_ADDON
 *  only when that id is already an airport-taxi fact. An airport change comes from AIRPORT_PAIRS
 *  and only when the saved flights name both airports. Empty checked stays «не сверено».
 */

import { AIRPORT_PAIRS, airlineByCode } from "./attention.js";
import { factDot, lineCheckLabel } from "./fact_stamp.js";
import { airlineCodeFromNumber, guideSlugFor } from "./trip_flow.js";
import { AIRPORT_CITY_ADDON, TRANSPORT_CATALOG } from "./transport_catalog.js";
import { esc } from "./ui.js";

export const ADDON_TITLE = "Сверху к билету";
export const BAGGAGE_HINT = "проверьте тариф с багажом в выдаче";
export const BAGGAGE_INCLUDED = "включён в эконом";
export const SEAT_FREE = "бесплатно";
export const SEAT_PAID = "обычно платно, можно не покупать, не входит в итог";
export const LOW_DATA = "мало данных";
export const CARD_NOTE = "доплаты на сайте авиакомпании могут требовать зарубежную карту — проверь заранее";
export const BAGGAGE_LINK = "Подробнее о багаже";

function norm(value) {
  return String(value || "").trim().toLowerCase().replaceAll("ё", "е");
}

function group(value) {
  return String(Math.round(Number(value) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
}

export function formatRubRange(min, max) {
  const left = group(min);
  const right = group(max);
  if (left === right) return `${left} ₽`;
  return `${left}–${right} ₽`;
}

function flightsOf(trip) {
  return Array.isArray(trip && trip.flights) ? trip.flights : [];
}

function routeCarriers(trip) {
  const seen = new Set();
  const found = [];
  for (const flight of flightsOf(trip)) {
    const record = airlineByCode(airlineCodeFromNumber(flight && flight.number));
    const id = record && (record.id || record.iata);
    if (!record || !id || seen.has(id)) continue;
    seen.add(id);
    found.push(record);
  }
  return found;
}

function baggageLine(record, withBaggage, named) {
  const policy = record && record.baggage;
  const id = `baggage:${(record && record.id) || "carrier"}`;
  const title = named && record && record.airline ? `Багаж · ${record.airline}` : "Багаж";
  if (!policy || policy.included == null) {
    return { id, kind: "baggage", title, gap: "багаж", low: true, airlineId: record && record.id };
  }
  const included = policy.included === true;
  const rub = included
    ? { min: 0, max: 0 }
    : { min: Number(policy.min), max: Number(policy.max) };
  const ready = Number.isFinite(rub.min) && Number.isFinite(rub.max);
  if (!ready) {
    return { id, kind: "baggage", title, gap: "багаж", low: true, airlineId: record.id };
  }
  return {
    id,
    kind: "baggage",
    title,
    rub,
    caption: included ? BAGGAGE_INCLUDED : "",
    counted: withBaggage,
    checked: policy.checked || "",
    airlineId: record.id,
  };
}

function httpsUrl(value) {
  return /^https:\/\//.test(String(value || ""));
}

/** Free only with an https source and a check date. Anything else stays the unpaid line, with no amount. */
export function seatIsFree(policy) {
  if (!policy || policy.free !== true) return false;
  return httpsUrl(policy.source) && /^\d{4}-\d{2}-\d{2}/.test(String(policy.checkedAt || ""));
}

export function seatPresentation(record, named) {
  const policy = record && record.seat;
  const base = named && record && record.airline ? `Место в салоне · ${record.airline}` : "Место в салоне";
  const id = record && record.id ? `seat:${record.id}` : "seat";
  if (seatIsFree(policy)) {
    return {
      id,
      kind: "seat",
      title: `${base} — ${SEAT_FREE}`,
      rub: { min: 0, max: 0 },
      counted: true,
      stamp: {
        sourceKind: "official",
        sourceUrl: policy.source,
        checked: policy.checkedAt,
        zone: "green",
      },
      airlineId: record.id,
    };
  }
  return {
    id,
    kind: "seat",
    title: `${base} — ${SEAT_PAID}`,
    aside: true,
    counted: false,
    airlineId: record && record.id,
  };
}

function endPlaces(trip) {
  const flights = flightsOf(trip);
  const last = flights.length ? flights[flights.length - 1] : null;
  return [norm(last && last.to), norm(trip && trip.destination)].filter(Boolean);
}

/** One airport-to-city range for the arrival city. No tariff → null, the row stays «мало данных». */
export function cityTransferAddon(trip) {
  const slug = guideSlugFor(trip);
  const block = slug && TRANSPORT_CATALOG[slug];
  const tariffs = (block && block.tariffs) || [];
  const places = endPlaces(trip);
  const hits = tariffs.filter((item) => {
    const rub = item && AIRPORT_CITY_ADDON[item.id];
    if (!rub || !Number.isFinite(Number(rub.min)) || !Number.isFinite(Number(rub.max))) return false;
    return (rub.places || []).map(norm).some((name) => places.includes(name));
  });
  if (!hits.length) return null;
  return {
    min: Math.min(...hits.map((item) => Number(AIRPORT_CITY_ADDON[item.id].min))),
    max: Math.max(...hits.map((item) => Number(AIRPORT_CITY_ADDON[item.id].max))),
    checked: "",
    ids: hits.map((item) => item.id),
  };
}

/** Both airport codes must be on the saved flights. A city name alone is not a change of airport. */
export function routeAirportChanges(trip) {
  const blob = flightsOf(trip)
    .flatMap((flight) => [flight && flight.from, flight && flight.to])
    .filter(Boolean)
    .join(" ")
    .toUpperCase();
  return AIRPORT_PAIRS.filter((pair) => pair.codes.every((code) => new RegExp(`\\b${code}\\b`).test(blob)));
}

export function ticketAddonQuote(trip, options = {}) {
  const withBaggage = options.withBaggage === true;
  const carriers = routeCarriers(trip);
  const lines = [];
  if (!carriers.length) {
    lines.push({ id: "baggage", kind: "baggage", title: "Багаж", gap: "багаж", low: true });
  } else {
    for (const record of carriers) lines.push(baggageLine(record, withBaggage, carriers.length > 1));
  }
  if (!carriers.length) {
    lines.push(seatPresentation(null, false));
  } else {
    for (const record of carriers) lines.push(seatPresentation(record, carriers.length > 1));
  }
  const transfer = cityTransferAddon(trip);
  if (!transfer) {
    lines.push({
      id: "transfer",
      kind: "transfer",
      title: "Трансфер из аэропорта до города",
      gap: "трансфер из аэропорта",
      low: true,
    });
  } else {
    lines.push({
      id: "transfer",
      kind: "transfer",
      title: "Трансфер из аэропорта до города",
      rub: { min: transfer.min, max: transfer.max },
      counted: true,
      checked: transfer.checked || "",
    });
  }
  for (const pair of routeAirportChanges(trip)) {
    const addon = pair.addon;
    const ready = addon && Number.isFinite(Number(addon.min)) && Number.isFinite(Number(addon.max));
    if (!ready) {
      lines.push({
        id: `change:${pair.id}`,
        kind: "change",
        title: `Смена аэропорта на пересадке: ${pair.label}`,
        gap: "смена аэропорта",
        low: true,
      });
      continue;
    }
    lines.push({
      id: `change:${pair.id}`,
      kind: "change",
      title: `Смена аэропорта на пересадке: ${pair.label}`,
      rub: { min: Number(addon.min), max: Number(addon.max) },
      counted: true,
      checked: addon.checked || "",
    });
  }
  const sum = lines.reduce((acc, line) => {
    if (!line.counted || !line.rub) return acc;
    return { min: acc.min + line.rub.min, max: acc.max + line.rub.max };
  }, { min: 0, max: 0 });
  const excluded = [];
  for (const line of lines) {
    if (line.low && line.gap && !excluded.includes(line.gap)) excluded.push(line.gap);
  }
  const airlines = carriers
    .filter((record) => record.id)
    .map((record) => ({ id: record.id, airline: record.airline || "" }));
  return { lines, sum, excluded, withBaggage, airlines };
}

function stampHtml(fact) {
  const source = fact || { unverifiedStamp: true, zone: "yellow" };
  const label = lineCheckLabel(source);
  const text = label || "не сверено";
  const dot = label ? factDot(source) : "yellow";
  return `<p class="ut-ver"><i class="ut-dot ut-dot-${dot}"></i>${esc(text)}</p>`;
}

function rowHtml(line) {
  const money = line.low
    ? LOW_DATA
    : (line.rub ? formatRubRange(line.rub.min, line.rub.max) : "");
  const caption = line.caption ? `<p class="ut-sub">${esc(line.caption)}</p>` : "";
  const stamp = line.low ? "" : stampHtml(line.stamp);
  const outside = line.aside ? " is-out" : "";
  const sum = money ? `<span class="ut-addon-sum">${esc(money)}</span>` : "";
  return `<div class="ut-addon-row${outside}" data-addon="${esc(line.id)}" data-low="${line.low ? "true" : "false"}" data-counted="${line.counted ? "true" : "false"}">
    <div><b>${esc(line.title)}</b>${caption}${stamp}</div>
    ${sum}
  </div>`;
}

export function renderTicketAddons(trip, options = {}) {
  if (!trip) return "";
  const quote = ticketAddonQuote(trip, options);
  const withBaggage = quote.withBaggage;
  const rows = quote.lines.map(rowHtml).join("");
  const hint = quote.lines.some((line) => line.kind === "baggage")
    ? `<p class="ut-sub">${esc(BAGGAGE_HINT)}</p>`
    : "";
  const total = formatRubRange(quote.sum.min, quote.sum.max);
  const excluded = quote.excluded.length
    ? `<p class="ut-sub" data-addon-excluded="true">без учёта: ${esc(quote.excluded.join(", "))}</p>`
    : "";
  const links = quote.airlines.map((item) => (
    `<p><button type="button" class="ut-inline-link" data-shell="route" data-path="/guide/airlines/${esc(item.id)}" data-airline="${esc(item.id)}">${esc(BAGGAGE_LINK)}</button></p>`
  )).join("");
  return `<section class="ut-seg" data-slot="ticket-addons">
    <div class="ut-seg-head"><h2>${esc(ADDON_TITLE)}</h2></div>
    <div class="ut-chips ut-chips-tight" data-slot="addon-baggage">
      <button type="button" class="ut-opt${withBaggage ? "" : " is-on"}" data-shell="addon-baggage" data-mode="without" aria-pressed="${withBaggage ? "false" : "true"}">без багажа</button>
      <button type="button" class="ut-opt${withBaggage ? " is-on" : ""}" data-shell="addon-baggage" data-mode="with" aria-pressed="${withBaggage ? "true" : "false"}">с багажом</button>
    </div>
    ${rows}
    ${hint}
    <p class="ut-addon-total" data-addon-total="${quote.sum.min}-${quote.sum.max}">${esc(ADDON_TITLE)}: +${esc(total)}</p>
    ${excluded}
    ${links}
    <p class="ut-fine">${esc(CARD_NOTE)}</p>
  </section>`;
}
