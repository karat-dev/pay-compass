/** Add-ons on top of a ticket. Not the ticket price.
 *  A ruble figure is shown and counted only when the record has an https source and checkedAt.
 *  Otherwise the row is words only: no amount and no «не сверено» stamp.
 */

import { AIRPORT_PAIRS, airlineByCode } from "./attention.js";
import { factDot, lineCheckLabel } from "./fact_stamp.js";
import { airlineCodeFromNumber, guideSlugFor } from "./trip_flow.js";
import { TRANSPORT_CATALOG } from "./transport_catalog.js";
import { esc } from "./ui.js";

export const ADDON_TITLE = "Сверху к билету";
export const BAGGAGE_TEXT = "Багаж — зависит от тарифа, проверьте в выдаче";
export const SEAT_TEXT = "Место в салоне — обычно платно, можно не покупать";
export const SEAT_FREE = "Место в салоне — бесплатно";
export const TRANSFER_TEXT = "Трансфер до города — мало данных";
export const CHANGE_TEXT = "Смена аэропорта — заложите время и деньги на переезд";
export const CARD_NOTE = "доплаты на сайте авиакомпании могут требовать зарубежную карту — проверьте заранее";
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

function httpsUrl(value) {
  return /^https:\/\//.test(String(value || ""));
}

/** A sum exists only with an https source and a check date. Amounts without them are ignored. */
export function confirmedRub(policy) {
  if (!policy || !httpsUrl(policy.source)) return null;
  const checkedAt = String(policy.checkedAt || "");
  if (!/^\d{4}-\d{2}-\d{2}/.test(checkedAt)) return null;
  if (policy.free === true) return { min: 0, max: 0, source: policy.source, checkedAt };
  const min = Number(policy.min);
  const max = Number(policy.max);
  if (!Number.isFinite(min) || !Number.isFinite(max)) return null;
  return { min, max, source: policy.source, checkedAt };
}

function stampFor(rub) {
  return {
    sourceKind: "official",
    sourceUrl: rub.source,
    checked: rub.checkedAt,
    zone: "green",
  };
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
  const rub = confirmedRub(record && record.baggage);
  const id = record && record.id ? `baggage:${record.id}` : "baggage";
  const namedTitle = named && record && record.airline ? `Багаж · ${record.airline}` : "Багаж";
  if (!rub) {
    return { id, kind: "baggage", title: named && record ? `${namedTitle} — зависит от тарифа, проверьте в выдаче` : BAGGAGE_TEXT, airlineId: record && record.id };
  }
  return {
    id,
    kind: "baggage",
    title: namedTitle,
    rub,
    counted: withBaggage === true,
    confirmed: true,
    stamp: stampFor(rub),
    airlineId: record && record.id,
  };
}

function seatLine(record, named) {
  const policy = record && record.seat;
  const rub = confirmedRub(policy);
  const id = record && record.id ? `seat:${record.id}` : "seat";
  const base = named && record && record.airline ? `Место в салоне · ${record.airline}` : "Место в салоне";
  if (rub && policy && policy.free === true) {
    return {
      id,
      kind: "seat",
      title: named && record && record.airline ? `${base} — бесплатно` : SEAT_FREE,
      rub,
      counted: true,
      confirmed: true,
      stamp: stampFor(rub),
      airlineId: record && record.id,
    };
  }
  if (rub) {
    return {
      id,
      kind: "seat",
      title: base,
      rub,
      counted: true,
      confirmed: true,
      stamp: stampFor(rub),
      airlineId: record && record.id,
    };
  }
  return {
    id,
    kind: "seat",
    title: named && record ? `${base} — обычно платно, можно не покупать` : SEAT_TEXT,
    aside: true,
    airlineId: record && record.id,
  };
}

function endPlaces(trip) {
  const flights = flightsOf(trip);
  const last = flights.length ? flights[flights.length - 1] : null;
  return [norm(last && last.to), norm(trip && trip.destination)].filter(Boolean);
}

/** Confirmed airport-to-city sum on an existing taxi fact (`cityAddon`). None of the current facts have one. */
export function cityTransferAddon(trip) {
  const slug = guideSlugFor(trip);
  const block = slug && TRANSPORT_CATALOG[slug];
  const tariffs = (block && block.tariffs) || [];
  const places = endPlaces(trip);
  for (const item of tariffs) {
    const addon = item && item.cityAddon;
    const rub = confirmedRub(addon);
    if (!rub) continue;
    const names = (addon.places || []).map(norm);
    if (names.some((name) => places.includes(name))) return rub;
  }
  return null;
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
  const carriers = Array.isArray(options.carriers) ? options.carriers : routeCarriers(trip);
  const lines = [];
  if (!carriers.length) lines.push(baggageLine(null, withBaggage, false));
  else for (const record of carriers) lines.push(baggageLine(record, withBaggage, carriers.length > 1));
  if (!carriers.length) lines.push(seatLine(null, false));
  else for (const record of carriers) lines.push(seatLine(record, carriers.length > 1));
  const transfer = confirmedRub(options.transfer) || cityTransferAddon(trip);
  if (!transfer) {
    lines.push({ id: "transfer", kind: "transfer", title: TRANSFER_TEXT });
  } else {
    lines.push({
      id: "transfer",
      kind: "transfer",
      title: "Трансфер до города",
      rub: transfer,
      counted: true,
      confirmed: true,
      stamp: stampFor(transfer),
    });
  }
  const airportAddons = options.airportAddons || {};
  for (const pair of routeAirportChanges(trip)) {
    const rub = confirmedRub(airportAddons[pair.id] || pair.addon);
    if (!rub) {
      lines.push({ id: `change:${pair.id}`, kind: "change", title: CHANGE_TEXT });
      continue;
    }
    lines.push({
      id: `change:${pair.id}`,
      kind: "change",
      title: "Смена аэропорта",
      rub,
      counted: true,
      confirmed: true,
      stamp: stampFor(rub),
    });
  }
  const sum = lines.reduce((acc, line) => {
    if (!line.counted || !line.rub) return acc;
    return { min: acc.min + line.rub.min, max: acc.max + line.rub.max };
  }, { min: 0, max: 0 });
  const showTotal = lines.some((line) => line.counted && line.rub);
  const baggageToggle = lines.some((line) => line.kind === "baggage" && line.confirmed);
  const airlines = carriers
    .filter((record) => record.id)
    .map((record) => ({ id: record.id, airline: record.airline || "" }));
  return { lines, sum, showTotal, baggageToggle, withBaggage, airlines };
}

function stampHtml(fact) {
  const label = lineCheckLabel(fact);
  if (!label) return "";
  const dot = factDot(fact);
  return `<p class="ut-ver"><i class="ut-dot ut-dot-${dot}"></i>${esc(label)}</p>`;
}

function rowHtml(line) {
  const money = line.rub ? formatRubRange(line.rub.min, line.rub.max) : "";
  const stamp = line.stamp ? stampHtml(line.stamp) : "";
  const outside = line.aside ? " is-out" : "";
  const sum = money ? `<span class="ut-addon-sum">${esc(money)}</span>` : "";
  return `<div class="ut-addon-row${outside}" data-addon="${esc(line.id)}" data-counted="${line.counted ? "true" : "false"}">
    <div><b>${esc(line.title)}</b>${stamp}</div>
    ${sum}
  </div>`;
}

export function renderTicketAddons(trip, options = {}) {
  if (!trip) return "";
  const quote = ticketAddonQuote(trip, options);
  const withBaggage = quote.withBaggage;
  const rows = quote.lines.map(rowHtml).join("");
  const toggle = quote.baggageToggle
    ? `<div class="ut-chips ut-chips-tight" data-slot="addon-baggage">
      <button type="button" class="ut-opt${withBaggage ? "" : " is-on"}" data-shell="addon-baggage" data-mode="without" aria-pressed="${withBaggage ? "false" : "true"}">без багажа</button>
      <button type="button" class="ut-opt${withBaggage ? " is-on" : ""}" data-shell="addon-baggage" data-mode="with" aria-pressed="${withBaggage ? "true" : "false"}">с багажом</button>
    </div>`
    : "";
  const total = quote.showTotal
    ? `<p class="ut-addon-total" data-addon-total="${quote.sum.min}-${quote.sum.max}">${esc(ADDON_TITLE)}: +${esc(formatRubRange(quote.sum.min, quote.sum.max))}</p>`
    : "";
  const links = quote.airlines.length === 1
    ? `<p><button type="button" class="ut-inline-link" data-shell="route" data-path="/guide/airlines/${esc(quote.airlines[0].id)}" data-airline="${esc(quote.airlines[0].id)}">${esc(BAGGAGE_LINK)}</button></p>`
    : quote.airlines.map((item) => (
      `<p><button type="button" class="ut-inline-link" data-shell="route" data-path="/guide/airlines/${esc(item.id)}" data-airline="${esc(item.id)}">${esc(BAGGAGE_LINK)} · ${esc(item.airline)}</button></p>`
    )).join("");
  return `<section class="ut-seg" data-slot="ticket-addons">
    <div class="ut-seg-head"><h2>${esc(ADDON_TITLE)}</h2></div>
    ${toggle}
    ${rows}
    ${total}
    ${links}
    <p class="ut-fine">${esc(CARD_NOTE)}</p>
  </section>`;
}
