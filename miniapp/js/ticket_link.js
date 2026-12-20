/** Partner ticket button for the live shell. Builds links only through searchTicketsUrl. */

import { placeRisk } from "./attention.js";
import { DEFAULT_PARTNER_SUB_ID, partnerSubId, searchTicketsUrl } from "./flow.js";
import { esc } from "./ui.js";

export const TICKET_BUTTON = "Посмотреть билеты";
export const TICKET_NOTE = "партнёрская ссылка";
export const TICKET_SUB_ID = DEFAULT_PARTNER_SUB_ID;

let activeSubId = TICKET_SUB_ID;

export function setTicketSubId(value) {
  activeSubId = partnerSubId(value, TICKET_SUB_ID);
  return activeSubId;
}

export function ticketSubId() {
  return activeSubId || TICKET_SUB_ID;
}

/** Public Aviasales wrapper. Same fields as config/partners.json. */
export const TICKET_PARTNER = {
  base: "https://tp.media/r",
  campaign_id: "100",
  erid: "2VtzqvzaupR",
  marker: "765617",
  p: "4114",
  trs: "563800",
  search: "https://www.aviasales.ru/search/{origin}{date}{destination}1",
};

const CITY_IATA = {
  "москва": "MOW",
  "санкт-петербург": "LED",
  "казань": "KZN",
  "екатеринбург": "SVX",
  "новосибирск": "OVB",
  "шанхай": "SHA",
  "пекин": "BJS",
  "гонконг": "HKG",
  "бангкок": "BKK",
  "пхукет": "HKT",
  "стамбул": "IST",
  "дубай": "DXB",
  "тбилиси": "TBS",
};

/** Airport choices when the trip names a country, not one city. From route tickets. */
const COUNTRY_VARIANTS = {
  "китай": [
    { code: "BJS", title: "Пекин" },
    { code: "SHA", title: "Шанхай" },
  ],
  "таиланд": [
    { code: "BKK", title: "Бангкок" },
    { code: "HKT", title: "Пхукет" },
  ],
  "оаэ": [{ code: "DXB", title: "Дубай" }],
  "турция": [{ code: "IST", title: "Стамбул" }],
  "грузия": [{ code: "TBS", title: "Тбилиси" }],
  "гонконг": [{ code: "HKG", title: "Гонконг" }],
};

function norm(value) {
  return String(value || "").trim().toLowerCase().replaceAll("ё", "е");
}

function cityCode(name) {
  return CITY_IATA[norm(name)] || "";
}

function ticketUrl(legs) {
  const input = legs.length === 1
    ? { origin: legs[0].origin, destination: legs[0].destination, depart: legs[0].depart }
    : { segments: legs };
  return searchTicketsUrl({
    ...input,
    partner: TICKET_PARTNER,
    subId: ticketSubId(),
  });
}

function flightChain(trip) {
  const flights = Array.isArray(trip.flights) ? trip.flights : [];
  const legs = flights.map((flight, index) => ({
    origin: cityCode(flight && flight.from),
    destination: cityCode(flight && flight.to),
    depart: /^\d{4}-\d{2}-\d{2}$/.test(flight && flight.date) ? flight.date : "",
    index,
  }));
  if (legs.length < 2 || legs.some((leg) => !leg.origin || !leg.destination)) return [];
  legs.sort((a, b) => (a.depart < b.depart ? -1 : a.depart > b.depart ? 1 : a.index - b.index));
  for (let index = 1; index < legs.length; index += 1) {
    if (legs[index].origin !== legs[index - 1].destination) return [];
  }
  return legs;
}

/** Two or more saved flights that are not one connection. A connected chain stays one ticket search. */
export function separateTickets(trip) {
  const flights = Array.isArray(trip && trip.flights) ? trip.flights : [];
  if (flights.length < 2) return false;
  if (flights.some((flight) => flight && flight.separateTicket === true)) return true;
  if (flights.some((flight) => !cityCode(flight && flight.from) || !cityCode(flight && flight.to))) return false;
  return flightChain(trip).length === 0;
}

function byRisk(items) {
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => placeRisk(a.item.title) - placeRisk(b.item.title) || a.index - b.index)
    .map((entry) => entry.item);
}

export function ticketVariants(trip) {
  if (!trip) return [];
  const chain = flightChain(trip);
  if (chain.length) {
    const url = ticketUrl(chain);
    return url ? [{ url, title: "" }] : [];
  }
  const origin = cityCode(trip.origin);
  if (!origin) return [];
  const direct = cityCode(trip.destination);
  if (direct) {
    const url = ticketUrl([{ origin, destination: direct, depart: trip.depart }]);
    return url ? [{ url, title: "" }] : [];
  }
  const country = COUNTRY_VARIANTS[norm(trip.destination)] || COUNTRY_VARIANTS[norm(trip.country)] || null;
  if (!country) return [];
  const built = byRisk(country.map((item) => {
    const url = ticketUrl([{ origin, destination: item.code, depart: trip.depart }]);
    return url ? { url, title: item.title } : null;
  }).filter(Boolean));
  if (built.length < 2) return built.map((item) => ({ url: item.url, title: "" }));
  return built;
}

export function renderTicketButton(url) {
  if (!url) return "";
  return `<button type="button" class="ut-primary ut-save" data-shell="ticket-link" data-url="${esc(url)}">${TICKET_BUTTON}</button>`;
}

/** Partner wrapper when the screen has no route to search. Same marker as a trip search. */
export function partnerSearchUrl(target = "https://www.aviasales.ru/") {
  const page = String(target || "");
  if (!page.startsWith("https://")) return "";
  const link = TICKET_PARTNER;
  const pairs = [
    ["campaign_id", link.campaign_id],
    ["erid", link.erid],
    ["marker", link.marker],
    ["p", link.p],
    ["sub_id", ticketSubId()],
    ["trs", link.trs],
    ["u", page],
  ];
  const query = pairs.map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`).join("&");
  return `${link.base}?${query}`;
}

function ticketButton(url) {
  return renderTicketButton(url);
}

export function renderTicketButtons(trip) {
  const variants = ticketVariants(trip);
  if (!variants.length) return "";
  const buttons = variants.map((item) => {
    const caption = item.title ? `<p class="ut-caption">${esc(item.title)}</p>` : "";
    return `${caption}${ticketButton(item.url)}`;
  }).join("");
  return `<div data-slot="ticket-links">${buttons}<p class="ut-caption">${TICKET_NOTE}</p></div>`;
}

export function legTicketButton(from, to, depart) {
  const origin = cityCode(from);
  const destination = cityCode(to);
  if (!origin || !destination) return "";
  const url = ticketUrl([{ origin, destination, depart }]);
  if (!url) return "";
  return `<button type="button" class="ut-primary" data-shell="ticket-link" data-url="${esc(url)}">${TICKET_BUTTON}</button>`;
}
