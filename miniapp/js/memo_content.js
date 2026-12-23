/** Trip memo text. Only the static catalogs. Personal cards, passport and loyalty numbers stay out. */

import { visibleSectionFacts } from "./country_hub.js";
import { isFactStale } from "./fact_freshness.js";
import { lineCheckLabel, shouldShowFact } from "./fact_stamp.js";
import { GATHERING_COUNTRY_TEXT, GATHERING_TEXT } from "./gathering.js";
import { guideSlugFor } from "./trip_flow.js";

export const SAVE_SECTIONS = [
  { id: "entry", label: "Въезд" },
  { id: "pay", label: "Оплата" },
  { id: "link", label: "Связь" },
  { id: "insurance", label: "Страховка" },
  { id: "transport", label: "Транспорт" },
];

export const MEMO_BOT = "@TravelPaymentsGuideBot";
export const MEMO_BOT_URL = "https://t.me/TravelPaymentsGuideBot";

const BLOCKED = ["OA" + "G", "CA" + "AC"];
const MONTHS = [
  "января", "февраля", "марта", "апреля", "мая", "июня",
  "июля", "августа", "сентября", "октября", "ноября", "декабря",
];

export function dotDate(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
  if (!match) return "";
  return `${match[3]}.${match[2]}.${match[1]}`;
}

function isoParts(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
  if (!match) return null;
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year: Number(match[1]), month, day };
}

export function stayText(depart, ret) {
  const start = isoParts(depart);
  const end = isoParts(ret);
  if (!start) return "Даты не указаны";
  const startText = `${start.day} ${MONTHS[start.month - 1]} ${start.year}`;
  if (!end) return startText;
  if (start.year === end.year && start.month === end.month) {
    return `${start.day}–${end.day} ${MONTHS[start.month - 1]} ${start.year}`;
  }
  return `${startText} – ${end.day} ${MONTHS[end.month - 1]} ${end.year}`;
}

function clean(value, limit = 80) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, limit);
}

function safeText(value) {
  const text = clean(value, 500);
  if (!text) return "";
  if (BLOCKED.some((token) => text.includes(token))) return "";
  return text;
}

function moscowIso(now) {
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

const CITY_ALIASES = [
  ["пекин", "beijing"], ["beijing", "beijing"],
  ["шанхай", "shanghai"], ["shanghai", "shanghai"],
  ["гуанчжоу", "guangzhou"], ["guangzhou", "guangzhou"],
  ["гонконг", "hong_kong"], ["hong kong", "hong_kong"], ["hongkong", "hong_kong"],
  ["бангкок", "bangkok"], ["bangkok", "bangkok"],
  ["пхукет", "phuket"], ["phuket", "phuket"],
  ["дубай", "dubai"], ["dubai", "dubai"],
  ["стамбул", "istanbul"], ["istanbul", "istanbul"],
  ["анталь", "antalya"], ["antalya", "antalya"],
  ["тбилиси", "tbilisi"], ["tbilisi", "tbilisi"],
  ["батуми", "batumi"], ["batumi", "batumi"],
];

const AIRPORT_CITY = {
  PVG: "shanghai",
  SHA: "shanghai",
  PEK: "beijing",
  PKX: "beijing",
  HKG: "hong_kong",
  BKK: "bangkok",
  DMK: "bangkok",
  HKT: "phuket",
  DXB: "dubai",
  DWC: "dubai",
  AUH: "abu_dhabi",
  IST: "istanbul",
  SAW: "istanbul",
  TBS: "tbilisi",
};

const TRANSPORT_TOPICS = new Set([
  "taxi",
  "ride",
  "metro",
  "transport",
  "checkin_close",
  "airport_pair",
  "airport_city",
  "public_transport",
  "fare_open_data",
  "bus",
  "rail",
  "physical_card",
]);

const COUNTRY_SECTIONS = new Set(["entry", "pay", "link", "insurance"]);

function cityKey(trip) {
  const blob = `${trip.destination || ""} ${trip.country || ""}`.toLowerCase();
  for (const [alias, city] of CITY_ALIASES) {
    if (blob.includes(alias)) return city;
  }
  return "";
}

function hostOf(url) {
  const match = /^https?:\/\/([^/]+)/i.exec(String(url || ""));
  if (!match) return "";
  return match[1].toLowerCase().replace(/^www\./, "");
}

function factText(fact) {
  const fare = fact && fact.lines && fact.lines[0] && fact.lines[0].minFare;
  if (fare) {
    return `Такси ${fact.service || ""} в зоне аэропорта: посадка от ${fare} ${fact.currency || ""}.`.replace(/\s+/g, " ").trim();
  }
  return fact.text || fact.availability || "";
}

function pushFact(lines, links, fact, title) {
  if (!fact || fact.unknown || !shouldShowFact(fact)) return;
  const text = safeText(factText(fact));
  if (!text) return;
  const label = lineCheckLabel(fact);
  lines.push(label ? `${text} — ${label}` : text);
  if (fact.sourceUrl && fact.sourceKind === "official" && fact.zone === "green" && !isFactStale(fact)) {
    links.push({
      url: fact.sourceUrl,
      title,
      host: fact.sourceLabel || hostOf(fact.sourceUrl),
    });
  }
}

function inferredCity(fact, slug) {
  const city = String((fact && fact.city) || "").trim().toLowerCase();
  if (city && city !== slug) return city;
  const airports = String((fact && fact.airport) || "").split("/").map((item) => item.trim()).filter((item) => item && item !== "—");
  const mapped = [...new Set(airports.map((code) => AIRPORT_CITY[code]).filter(Boolean))];
  if (mapped.length === 1) return mapped[0];
  const blob = `${(fact && fact.id) || ""} ${(fact && fact.direction) || ""}`;
  if (/pvg|sha/i.test(blob)) return "shanghai";
  if (/pek|pkx/i.test(blob)) return "beijing";
  return "";
}

function factFitsTrip(fact, trip, slug) {
  const city = cityKey(trip);
  if (!city) return true;
  const factCity = inferredCity(fact, slug);
  if (!factCity) return true;
  return factCity === city;
}

function gatheringFor(id) {
  return COUNTRY_SECTIONS.has(id) ? GATHERING_COUNTRY_TEXT : GATHERING_TEXT;
}

function catalogBlock(id, trip, slug) {
  const lines = [];
  const links = [];
  if (!slug) return { lines: [gatheringFor(id)], links };
  let facts = visibleSectionFacts(slug, id);
  if (id === "transport") {
    const fitted = facts.filter((fact) => factFitsTrip(fact, trip, slug));
    const lead = fitted.filter((fact) => TRANSPORT_TOPICS.has(String(fact.topic || "")) || (fact.lines && fact.lines[0] && fact.lines[0].minFare));
    facts = lead.length ? lead : fitted;
  }
  const seen = new Set();
  const title = (SAVE_SECTIONS.find((item) => item.id === id) || {}).label || "";
  for (const fact of facts) {
    const text = safeText(factText(fact));
    if (!text || seen.has(text)) continue;
    seen.add(text);
    pushFact(lines, links, fact, title);
  }
  return { lines, links };
}

function blockFor(id, trip, slug) {
  return catalogBlock(id, trip, slug);
}

const TITLES = {
  entry: ["Въезд", "правила из справочника"],
  pay: ["Оплата в стране", "не список личных карт"],
  link: ["Связь", "из справочника"],
  insurance: ["Страховка", "из справочника"],
  transport: ["Транспорт", "полезное из справочника"],
};

export function sectionForRoute(route) {
  const name = String((route && route.name) || "");
  const section = String((route && route.section) || "");
  if (SAVE_SECTIONS.some((item) => item.id === section)) return section;
  if (name.includes("transport")) return "transport";
  if (name.includes("pay")) return "pay";
  return "";
}

export function buildMemo(input) {
  const source = input || {};
  const trip = source.trip || {};
  const origin = clean(trip.origin, 40) || "Город вылета";
  const destination = clean(trip.destination, 40) || "Город назначения";
  const country = clean(trip.country, 40);
  const slug = guideSlugFor({ country, destination });
  const chosen = SAVE_SECTIONS.map((item) => item.id).filter((id) => (source.sections || []).includes(id));
  const created = dotDate(source.created || moscowIso(source.now || new Date()));
  const blocks = [];
  const links = [];
  for (const id of chosen) {
    const built = blockFor(id, { origin, destination, country }, slug);
    const [title, hint] = TITLES[id];
    blocks.push({ title, hint, lines: built.lines.length ? built.lines : [gatheringFor(id)] });
    for (const link of built.links) {
      if (!links.some((item) => item.url === link.url)) links.push(link);
    }
  }
  const chips = SAVE_SECTIONS.filter((item) => chosen.includes(item.id)).map((item) => item.label);
  const samePlace = country && destination && country.toLowerCase() === destination.toLowerCase();
  const place = samePlace ? country : [country, destination].filter(Boolean).join(" · ");
  return {
    title: `${origin} → ${destination}`,
    subtitle: `${place || "Поездка"} · ${stayText(trip.depart, trip.ret)} · Europe/Moscow`,
    chips: chips.length ? chips : ["Разделы не выбраны"],
    disclaimer: "Это не единственная актуальная справка на дату вылета. Сведения взяты из справочника приложения и могут измениться. Личные карты, паспорт и номера программ в памятку не входят.",
    blocks,
    links: links.slice(0, 4),
    sourceRows: [
      { k: "Дата формирования PDF", v: created ? `${created} · Europe/Moscow` : "дата не указана" },
      { k: "Состав разделов", v: chips.join(" + ") || "пусто" },
      { k: "Личные карты и паспорт", v: "не включены" },
    ],
    footnote: "Проверка фиксирует текст справочника, а не актуальность в день поездки.",
    botUrl: MEMO_BOT_URL,
    formed: created,
  };
}
