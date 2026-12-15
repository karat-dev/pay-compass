/** «На что обратить внимание» and sanctioned-carrier plaques.
 *  A carrier is marked only by one record: flag + official source URL + check date.
 *  No URL → no plaque. Ticket prices are not part of this copy.
 */

import { factDot, lineCheckLabel } from "./fact_stamp.js";
import { LOYALTY_PROGRAMS } from "./loyalty_catalog.js";
import { airlineCodeFromNumber } from "./trip_flow.js";
import { esc } from "./ui.js";

export const ATTENTION_TITLE = "На что обратить внимание";
export const SELF_TRANSFER_TEXT = "Два отдельных билета: при задержке первого рейса второй сгорает, багаж перебрасываете сами";
export const MEANING_TITLE = "Что это значит для вас";
export const NOT_LEGAL = "Это не юридическая консультация.";

/** China Eastern's own-ticket minimum between PVG and SHA.
 *  Same figures as transport fact ceair_pvg_sha_minutes. Not a new check.
 */
const PVG_SHA_BUFFER = {
  id: "ceair_pvg_sha_minutes",
  checked: "2025-03-28",
  sourceUrl: "https://www.ceair.com/global/en_AUD/Announcement/AnnouncementMessage/202503/t20250328_27937.html",
  sourceLabel: "ceair.com",
  sourceKind: "official",
  zone: "green",
  topic: "airport_pair",
  measure: "travel_time",
  minutes: 210,
};

/** Hubs already present in route data. countryWide fires only when the trip names the country, not another city. */
export const AIRPORT_PAIRS = [
  { id: "pek-pkx", codes: ["PEK", "PKX"], label: "PEK и PKX", city: "Пекин", places: ["пекин"], countries: ["китай"], countryWide: true, addon: { min: 500, max: 2500, checked: "" } },
  { id: "pvg-sha", codes: ["PVG", "SHA"], label: "PVG и SHA", city: "Шанхай", places: ["шанхай"], countries: ["китай"], countryWide: true, buffer: PVG_SHA_BUFFER, addon: { min: 400, max: 3000, checked: "" } },
  { id: "ist-saw", codes: ["IST", "SAW"], label: "IST и SAW", city: "Стамбул", places: ["стамбул"], countries: ["турция"], countryWide: false, addon: { min: 800, max: 3000, checked: "" } },
  { id: "bkk-dmk", codes: ["BKK", "DMK"], label: "BKK и DMK", city: "Бангкок", places: ["бангкок"], countries: ["таиланд"], countryWide: true, addon: { min: 400, max: 1800, checked: "" } },
];

/** One object adds a carrier. flag without an https source does not mark the airline.
 *  Bonuses and stopovers need their own https source. Empty checked means the owner has not verified the line.
 *  Rating parts stay null when we have no figure: the page says «мало данных» and does not invent a score.
 */
export const AIRLINE_RECORDS = [
  {
    id: "mahan-air",
    airline: "Mahan Air",
    iata: "W5",
    sourceUrl: "",
    checked: "",
    rating: { punctuality: null, safety: null, convenience: null },
    stopover: null,
    bonuses: [],
    sanction: {
      flag: true,
      sourceUrl: "https://sanctionssearch.ofac.treas.gov/Details.aspx?id=12927",
      sourceTitle: "OFAC SDN: Mahan Air",
      checked: "2026-12-15",
      sourceKind: "official",
      meaning: "Mahan Air указана в списке SDN (Specially Designated Nationals) Управления по контролю за иностранными активами США (OFAC). По пояснению к этому списку активы таких лиц под юрисдикцией США блокируются, а лицам США обычно нельзя вести с ними дела. В карточке OFAC также стоит пометка о вторичных санкциях.",
    },
    baggage: { included: true, checked: "" },
    seat: { free: true, checked: "" },
  },
  {
    id: "turkish-airlines",
    airline: "Turkish Airlines",
    iata: "TK",
    sourceUrl: "https://www.turkishairlines.com/en-int/flights/stopover/",
    checked: "",
    rating: { punctuality: null, safety: null, convenience: null },
    stopover: {
      title: "Отель на стыковке в Стамбуле",
      text: "Бесплатная ночь в отеле, если вы летите Turkish Airlines туда и обратно одной бронью через Стамбул: стыковка от 20 часов и не дольше 7 дней, номер билета начинается с 235. Подайте заявку не позже чем за 72 часа. В экономе одна ночь, в бизнесе две. Условия зависят от страны вылета. На той же стыковке услуга не совмещается с Touristanbul.",
      sourceUrl: "https://www.turkishairlines.com/en-int/flights/stopover/",
      checked: "",
      exclusiveSite: false,
      viaAviasales: false,
    },
    bonuses: [
      {
        id: "touristanbul",
        type: "transit",
        title: "Touristanbul",
        text: "Бесплатная экскурсия по Стамбулу при стыковке от 6 до 24 часов, если оба международных рейса в одной брони, а билет Turkish Airlines начинается с 235. Записаться можно заранее или на стойке в аэропорту. На той же стыковке экскурсия не совмещается с отелем Stopover.",
        sourceUrl: "https://www.turkishairlines.com/en-us/flights/fly-different/touristanbul/",
        checked: "",
        exclusiveSite: false,
        viaAviasales: false,
      },
    ],
    baggage: { included: false, min: 4500, max: 10000, checked: "" },
    seat: { free: false, min: 800, max: 3500, checked: "" },
  },
  {
    id: "emirates",
    airline: "Emirates",
    iata: "EK",
    sourceUrl: "https://www.emirates.com/english/before-you-fly/dubai-international-airport/dubai-connect/",
    checked: "",
    rating: { punctuality: null, safety: null, convenience: null },
    stopover: null,
    bonuses: [
      {
        id: "dubai-connect",
        type: "hotel",
        title: "Отель на стыковке в Дубае",
        text: "Бесплатные отель, трансфер и питание, если стыковка в Дубае от 6 до 26 часов и более короткого варианта нет. Добавьте услугу на сайте Emirates заранее. Подходит не каждому тарифу: смотрите условия по ссылке.",
        sourceUrl: "https://www.emirates.com/english/before-you-fly/dubai-international-airport/dubai-connect/",
        checked: "",
        exclusiveSite: true,
        viaAviasales: false,
      },
    ],
    baggage: { included: false, min: 7000, max: 15000, checked: "" },
    seat: { free: true, checked: "" },
  },
];

function norm(value) {
  return String(value || "").trim().toLowerCase().replaceAll("ё", "е");
}

function codesOf(item) {
  return String((item && item.iata) || "")
    .toUpperCase()
    .split("/")
    .map((part) => part.trim())
    .filter(Boolean);
}

function tripNames(trip) {
  const flights = Array.isArray(trip && trip.flights) ? trip.flights : [];
  return [norm(trip && trip.destination), norm(trip && trip.country), norm(trip && trip.origin)]
    .concat(flights.flatMap((flight) => [norm(flight && flight.from), norm(flight && flight.to)]))
    .filter(Boolean);
}

function codeBlob(trip) {
  const flights = Array.isArray(trip && trip.flights) ? trip.flights : [];
  return [trip && trip.origin, trip && trip.destination, trip && trip.country]
    .concat(flights.flatMap((flight) => [flight && flight.from, flight && flight.to, flight && flight.number]))
    .filter(Boolean)
    .join(" ")
    .toUpperCase();
}

export function confirmedSanction(record) {
  const notice = record && record.sanction;
  if (!notice || notice.flag !== true) return null;
  const url = String(notice.sourceUrl || "");
  if (!/^https:\/\//.test(url)) return null;
  return notice;
}

export function airlineByCode(code) {
  const wanted = String(code || "").toUpperCase();
  if (!wanted) return null;
  const notice = AIRLINE_RECORDS.find((item) => codesOf(item).includes(wanted));
  if (notice) return notice;
  return LOYALTY_PROGRAMS.find((item) => codesOf(item).includes(wanted)) || null;
}

export function matchedPairs(trip) {
  const names = tripNames(trip);
  const dest = norm(trip && trip.destination);
  const country = norm(trip && trip.country);
  const blob = codeBlob(trip);
  return AIRPORT_PAIRS.filter((pair) => {
    const bothCodes = pair.codes.every((item) => new RegExp(`\\b${item}\\b`).test(blob));
    if (bothCodes) return true;
    if (pair.places.some((place) => names.includes(place))) return true;
    const countryHit = pair.countries.includes(dest) || pair.countries.includes(country);
    return Boolean(pair.countryWide && countryHit && (dest === country || pair.countries.includes(dest)));
  });
}

/** 0 — ordinary place, 1 — a hub whose pair is already in route data. Higher risk sorts later. */
export function placeRisk(title) {
  const name = norm(title);
  if (!name) return 0;
  return AIRPORT_PAIRS.some((pair) => pair.places.includes(name)) ? 1 : 0;
}

function sanctionFact(record, notice) {
  return {
    id: `sanction:${record.id || record.iata || "carrier"}`,
    zone: "green",
    sourceKind: notice.sourceKind || "official",
    sourceUrl: notice.sourceUrl,
    checked: notice.checked,
    sectionKey: "7_risks",
  };
}

function stampHtml(fact) {
  const label = fact ? lineCheckLabel(fact) : "";
  const text = label || "не сверено";
  const dot = label ? factDot(fact) : "yellow";
  return `<p class="ut-ver"><i class="ut-dot ut-dot-${dot}"></i>${esc(text)}</p>`;
}

export function renderSanctionBadge(record) {
  const notice = confirmedSanction(record);
  if (!notice) return "";
  const fact = sanctionFact(record, notice);
  const code = codesOf(record)[0] || "";
  return `<div class="ut-warnbox" data-sanction="${esc(code)}" data-source-url="${esc(notice.sourceUrl)}">
    <p><i class="ut-dot ut-dot-yellow"></i>Санкционный список</p>
    <h3>${esc(MEANING_TITLE)}</h3>
    <p>${esc(notice.meaning || "")}</p>
    <p><a href="${esc(notice.sourceUrl)}" data-shell="source-link" data-url="${esc(notice.sourceUrl)}">${esc(notice.sourceTitle || notice.sourceUrl)}</a></p>
    <p>${esc(NOT_LEGAL)}</p>
    ${stampHtml(fact)}
  </div>`;
}

function carriersOnTrip(trip) {
  const flights = Array.isArray(trip && trip.flights) ? trip.flights : [];
  const seen = new Set();
  const found = [];
  for (const flight of flights) {
    const record = airlineByCode(airlineCodeFromNumber(flight && flight.number));
    const notice = confirmedSanction(record);
    if (!notice || seen.has(record.id || record.iata)) continue;
    seen.add(record.id || record.iata);
    found.push(record);
  }
  return found;
}

function generalPoints(separate) {
  const active = separate
    ? "В этой поездке рейсы сохранены отдельно и не складываются в одну стыковку."
    : "";
  return [
    {
      id: "self-transfer",
      title: "Самостоятельная пересадка",
      text: "В выдаче это два билета или пометка «самостоятельная пересадка» (self-transfer): пересадка не входит в один билет. Авиакомпания первого рейса за второй не отвечает.",
      active,
      badge: SELF_TRANSFER_TEXT,
    },
    {
      id: "short-connection",
      title: "Короткая стыковка",
      text: "Короткий промежуток между рейсами одного билета. Если первый рейс задержат, можно не успеть на второй. На смену аэропорта нужен больший запас, чем на переход в том же аэропорту.",
    },
    {
      id: "airport-change",
      title: "Смена аэропорта",
      text: "Разные коды одного города в маршруте билета — это не соседние терминалы. Между аэропортами нужен отдельный переезд. В наших данных так устроены пары PEK/PKX, PVG/SHA, IST/SAW и BKK/DMK.",
    },
    {
      id: "sanctioned-carrier",
      title: "Санкционный перевозчик",
      text: "Рейс такой авиакомпании остаётся в выдаче. Плашка есть только если в данных перевозчика указана ссылка на санкционный список госоргана. Что запись значит для поездки — в блоке «Что это значит для вас» и по ссылке на источник.",
    },
  ];
}

function pairPoint(pair) {
  return {
    id: `pair-${pair.id}`,
    title: `Смена аэропорта: ${pair.label}`,
    text: `В данных этого направления есть аэропорты ${pair.label} (${pair.city}). Если в билете оба кода, это смена аэропорта: между ними переезд по городу, не переход между терминалами.`,
  };
}

function bufferPoint(pair) {
  const buffer = pair.buffer;
  return {
    id: `buffer-${pair.id}`,
    title: "Стыковка короче запаса",
    text: `China Eastern и Shanghai Airlines для своего билета между ${pair.label} просят не меньше ${buffer.minutes} минут между рейсами. Это их условие, в сумму переезда и стыковки оно не входит. Стыковка короче этого запаса в выдаче — короткая.`,
    fact: buffer,
    link: { url: buffer.sourceUrl, title: buffer.sourceLabel },
  };
}

function carrierPoint(record) {
  const notice = confirmedSanction(record);
  const code = codesOf(record)[0] || "";
  return {
    id: `carrier-${record.id || code}`,
    title: record.airline,
    text: `${record.airline} (${code}) есть среди рейсов поездки. Рейс не скрываем.`,
    fact: sanctionFact(record, notice),
    link: { url: notice.sourceUrl, title: notice.sourceTitle },
    legal: true,
  };
}

export function attentionPoints(trip, extras = {}) {
  const separate = Boolean(extras.separate);
  const points = generalPoints(separate);
  for (const pair of matchedPairs(trip)) {
    points.push(pairPoint(pair));
    if (pair.buffer) points.push(bufferPoint(pair));
  }
  for (const record of carriersOnTrip(trip)) points.push(carrierPoint(record));
  return points;
}

function pointHtml(point) {
  const active = point.active ? `<p>${esc(point.active)}</p>` : "";
  const badge = point.badge
    ? `<div class="ut-warnbox" data-self-transfer="true">${esc(point.badge)}</div>`
    : "";
  const link = point.link
    ? `<p><a href="${esc(point.link.url)}" data-shell="source-link" data-url="${esc(point.link.url)}">${esc(point.link.title || point.link.url)}</a></p>`
    : "";
  const legal = point.legal ? `<p>${esc(NOT_LEGAL)}</p>` : "";
  return `<div class="ut-attention-point" data-attention="${esc(point.id)}">
    <h3><i class="ut-dot ut-dot-yellow"></i>${esc(point.title)}</h3>
    <p>${esc(point.text)}</p>
    ${active}${badge}${link}${legal}${stampHtml(point.fact)}
  </div>`;
}

export function renderAttention(trip, extras = {}) {
  if (!trip) return "";
  const points = attentionPoints(trip, extras).map(pointHtml).join("");
  return `<section class="ut-seg" data-slot="attention">
    <div class="ut-seg-head"><h2>${esc(ATTENTION_TITLE)}</h2></div>
    <p class="ut-sub">В одной выдаче встречаются обычные стыковки и варианты с более высоким риском. Ниже — как узнать их в результатах. Цены не сравниваем.</p>
    ${points}
  </section>`;
}

function noticeMatches(record, query) {
  const needle = norm(query);
  if (!needle) return true;
  const notice = record.sanction || {};
  const hay = [record.airline, record.iata, notice.sourceTitle].join(" ").toLowerCase();
  return hay.includes(needle);
}

/** Directory rows for carriers that are not in the miles list. Hidden inside a specific alliance filter. */
export function renderAirlineNotices(query, alliance) {
  if (alliance && alliance !== "out") return "";
  return AIRLINE_RECORDS.filter((item) => confirmedSanction(item) && noticeMatches(item, query)).map((item) => (
    `<article class="ut-result" data-airline-notice="${esc(item.id)}"><button type="button" class="ut-ref-row ut-ref-open" data-shell="route" data-path="/guide/airlines/${esc(item.id)}" data-airline="${esc(item.id)}"><span class="ut-ini">${esc(codesOf(item)[0] || "")}</span><span class="ut-ref-copy"><b>${esc(item.airline)}</b><span>${esc(item.iata)}</span></span></button>${renderSanctionBadge(item)}</article>`
  )).join("");
}
