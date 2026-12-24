/** Trip flight helpers. Partner ticket search is no longer shown in the Mini App. */

import { placeRisk } from "./attention.js";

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

/** Airport choices when the trip names a country, not one city. */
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

/** Two or more saved flights that are not one connection. A connected chain stays one trip. */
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
  if (chain.length) return [{ url: "", title: "" }];
  const origin = cityCode(trip.origin);
  if (!origin) return [];
  const direct = cityCode(trip.destination);
  if (direct) return [{ url: "", title: "" }];
  const country = COUNTRY_VARIANTS[norm(trip.destination)] || COUNTRY_VARIANTS[norm(trip.country)] || null;
  if (!country) return [];
  const built = byRisk(country.map((item) => ({ url: "", title: item.title })));
  if (built.length < 2) return built.map((item) => ({ url: "", title: "" }));
  return built;
}
