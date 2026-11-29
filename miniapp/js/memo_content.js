/** Trip memo text. Only the static catalogs. Personal cards, passport and loyalty numbers stay out. */

import { CHINA_GUIDE, PAYMENT_CATALOG } from "./payment_catalog.js";
import { TRANSPORT_CATALOG, TRANSPORT_UNKNOWN } from "./transport_catalog.js";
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

const BANK_TOKENS = ["ВТБ", "РСХБ", "АТБ", "Сбербанк", "Сбер", "Тинькофф", "Т-Банк", "Альфа", "ICBC", "Bank of China"];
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
  if (BANK_TOKENS.some((token) => text.includes(token))) return "";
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

function sourceSentence(fact) {
  const date = dotDate(fact.checked);
  const dated = date ? `проверено ${date}` : "";
  const label = fact.sourceLabel && fact.sourceLabel !== TRANSPORT_UNKNOWN ? fact.sourceLabel : "";
  if (!fact.sourceUrl) {
    if (label) return `Источник: ${label}${dated ? ` · ${dated}` : ""}.`;
    return dated
      ? `Источник: пока не проверено. Дата справочника: ${date}.`
      : "Источник: пока не проверено.";
  }
  return `Источник: ${label || "ссылка"}${dated ? ` · ${dated}` : ""}.`;
}

function cityKey(trip) {
  const blob = `${trip.destination || ""} ${trip.country || ""}`.toLowerCase();
  if (blob.includes("пекин") || blob.includes("beijing")) return "beijing";
  if (blob.includes("шанхай") || blob.includes("shanghai")) return "shanghai";
  return "other";
}

function pushFact(lines, links, fact, title) {
  const text = safeText(fact.text || fact.availability || "");
  if (!text && !fact.unknown) return;
  const body = fact.unknown ? "пока не проверено" : text;
  lines.push(`${body} ${sourceSentence(fact)}`.trim());
  if (fact.sourceUrl && fact.sourceKind === "official" && fact.zone === "green") {
    links.push({
      url: fact.sourceUrl,
      title,
      host: fact.sourceLabel || "",
    });
  }
}

function chinaTransport(trip) {
  const catalog = TRANSPORT_CATALOG.china;
  const lines = [];
  const links = [];
  const city = cityKey(trip);
  const transfers = (catalog.transfers && catalog.transfers.facts) || [];
  if (city !== "beijing") {
    for (const fact of transfers) {
      if (fact.sourceKind === "official" || fact.id === "pvg_sha_driving") pushFact(lines, links, fact, "Транспорт между аэропортами");
    }
    const checkin = (catalog.airports || []).find((fact) => fact.airport === "SHA");
    if (checkin) pushFact(lines, links, checkin, "Регистрация в SHA");
  }
  if (city === "beijing") {
    const pek = (catalog.airports || []).find((fact) => String(fact.airport || "").includes("PEK"));
    if (pek) pushFact(lines, links, pek, "Экспресс аэропорта Пекина");
  }
  const metro = (catalog.metro || [])[0];
  if (metro) pushFact(lines, links, metro, "Метро");
  const tariff = (catalog.tariffs || [])[0];
  if (tariff && city !== "beijing") {
    const fare = tariff.lines && tariff.lines[0] && tariff.lines[0].minFare;
    const amount = fare ? `посадка от ${fare} ${tariff.currency || "CNY"}` : "тариф без цифры";
    pushFact(lines, links, {
      text: `Такси ${tariff.service || ""} в зоне аэропорта: ${amount}.`,
      checked: tariff.checked,
      sourceUrl: tariff.sourceUrl,
      sourceLabel: tariff.sourceLabel,
      sourceKind: tariff.sourceKind,
      zone: tariff.zone,
    }, "Такси");
  }
  lines.push("Такси до вашего адреса, обратный маршрут и час пик: пока не проверено.");
  return { lines, links };
}

function chinaEntry() {
  const visa = (TRANSPORT_CATALOG.china.airports || []).find((fact) => fact.topic === "visa");
  const lines = [];
  const links = [];
  if (visa) pushFact(lines, links, visa, "Въезд");
  else lines.push("пока не проверено");
  return { lines, links };
}

function chinaPay() {
  const guide = PAYMENT_CATALOG.china && PAYMENT_CATALOG.china.guide ? PAYMENT_CATALOG.china.guide : CHINA_GUIDE;
  const date = dotDate(guide.checked);
  const lines = [
    safeText(guide.payText),
    safeText(guide.payNote),
    safeText(guide.cashText),
    safeText(guide.cashGap),
    safeText(guide.backup),
    safeText(guide.before),
  ].filter(Boolean);
  lines.push(date
    ? `Источник: пока не проверено. Дата справочника: ${date}.`
    : "Источник: пока не проверено.");
  return { lines, links: [] };
}

function emptyBlock() {
  return { lines: ["пока не проверено"], links: [] };
}

function blockFor(id, trip, slug) {
  const china = slug === "china";
  if (!china) return emptyBlock();
  if (id === "entry") return chinaEntry();
  if (id === "pay") return chinaPay();
  if (id === "transport") return chinaTransport(trip);
  return emptyBlock();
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
    blocks.push({ title, hint, lines: built.lines.length ? built.lines : ["пока не проверено"] });
    for (const link of built.links) {
      if (!links.some((item) => item.url === link.url)) links.push(link);
    }
  }
  const chips = SAVE_SECTIONS.filter((item) => chosen.includes(item.id)).map((item) => item.label);
  const place = [country, destination].filter(Boolean).join(" · ");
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
    footnote: "Проверка фиксирует текст справочника, а не актуальность в день поездки. Где нет ссылки на источник, стоит пометка «пока не проверено».",
    botUrl: MEMO_BOT_URL,
    formed: created,
  };
}
