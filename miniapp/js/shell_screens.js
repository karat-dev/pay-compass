/** Screen frames for the Mini App shell. Later steps fill elements marked data-slot. */

import {
  LOYALTY_PROGRAMS,
  allianceLabel,
  filterLoyalty,
  programById,
  programFact,
  programLabel,
} from "./loyalty_catalog.js";
import {
  CHINA_GUIDE,
  COUNTRIES,
  PAYMENT_CATALOG,
  countryFlag,
  searchCountries,
  systemLabel,
  systemsForKind,
} from "./payment_catalog.js";
import {
  CARD_FORMATS,
  FILTER_MODES,
  GROUP_MODES,
  MATCH_CHANNELS,
  MATCH_LABELS,
  PAYMENT_KINDS,
  SORT_MODES,
  filterPayments,
  groupPayments,
  joinNames,
  matchDot,
  matchMethod,
  modeLabel,
  presentPayment,
  sortPayments,
} from "./payment_flow.js";
import {
  CITIZENSHIPS,
  NOTIFICATION_CHANNEL_LABEL,
  NOTIFICATION_TYPES,
  bookingName,
  cardLooksTypical,
  cardsWord,
  citizenshipChoice,
  maskCard,
  normalizeSettings,
  notificationPrefsFromSettings,
  notificationSummary,
  themeLabel,
  passportFit,
} from "./profile_flow.js";
import { factDot, lineCheckLabel, shouldShowFact } from "./fact_stamp.js";
import { gatheringCard, gatheringCountryCard } from "./gathering.js";
import { esc } from "./ui.js";
import { renderStories, STORY_DOCS } from "./onboarding_stories.js";
import {
  countryCover,
  countryHasFacts,
  hubIntro,
  hubServiceTiles,
  hubTiles,
  sectionKey,
  sectionStamp,
  visibleSectionFacts,
} from "./country_hub.js";
import { SAVE_SECTIONS } from "./memo_content.js";
import { renderSave } from "./save_screen.js";
import { renderTransport } from "./transport_screens.js";
import {
  TRIP_CHECKS,
  airlineCodeFromNumber,
  assessFlightRows,
  checklistCaption,
  flightsWord,
  guideSlugFor,
  tripChecks,
} from "./trip_flow.js";
import { airlineByCode, renderAirlineNotices, renderAttention, renderSanctionBadge } from "./attention.js";
import { airlineModel, renderAirlineBody } from "./airline_page.js";
import { renderAirlineMark } from "./airline_logos.js";
import { renderTimeline } from "./timeline.js";
import { separateTickets } from "./ticket_link.js";
import { renderTicketAddons } from "./ticket_addons.js";

export const DEMO_TRIP = {
  id: "demo-shanghai-2026",
  origin: "Москва",
  destination: "Шанхай",
  country: "Китай",
  depart: "2026-12-12",
  ret: "2026-12-20",
  stepsDone: 2,
  stepsTotal: 6,
  checks: ["entry", "docs"],
  flights: [],
};

const MONTHS = [
  "января", "февраля", "марта", "апреля", "мая", "июня",
  "июля", "августа", "сентября", "октября", "ноября", "декабря",
];

const POPULAR = [
  { slug: "china", flag: "🇨🇳", name: "Китай" },
  { slug: "thailand", flag: "🇹🇭", name: "Таиланд" },
  { slug: "turkey", flag: "🇹🇷", name: "Турция" },
  { slug: "uae", flag: "🇦🇪", name: "ОАЭ" },
  { slug: "georgia", flag: "🇬🇪", name: "Грузия" },
  { slug: "hong_kong", flag: "🇭🇰", name: "Гонконг" },
];

const GUIDE_REGIONS = [
  {
    title: "Страна вылета",
    open: true,
    items: [{ slug: "russia", flag: "🇷🇺", name: "Россия", zone: "yellow" }],
  },
  {
    title: "Ближний Восток · доступно 2 из 21",
    open: true,
    items: [
      { slug: "uae", flag: "🇦🇪", name: "ОАЭ", zone: "yellow" },
      { slug: "turkey", flag: "🇹🇷", name: "Турция", zone: "green" },
    ],
  },
  {
    title: "Восточная Азия · доступно 2 из 19",
    open: true,
    items: [
      { slug: "china", flag: "🇨🇳", name: "Китай", zone: "yellow", note: "Материковый" },
      { slug: "hong_kong", flag: "🇭🇰", name: "Гонконг", zone: "yellow" },
    ],
  },
  {
    title: "Европа и Кавказ · доступно 1 из 58",
    open: true,
    items: [{ slug: "georgia", flag: "🇬🇪", name: "Грузия", zone: "yellow" }],
  },
  {
    title: "Юго-Восточная Азия · доступно 1 из 11",
    open: true,
    items: [{ slug: "thailand", flag: "🇹🇭", name: "Таиланд", zone: "green" }],
  },
  { title: "Австралия и Океания · доступно 0 из 14", open: false, items: [] },
  { title: "Африка · доступно 0 из 60", open: false, items: [] },
  { title: "Карибы · доступно 0 из 16", open: false, items: [] },
  { title: "Северная Америка · доступно 0 из 5", open: false, items: [] },
  { title: "Центральная Азия · доступно 0 из 6", open: false, items: [] },
  { title: "Центральная Америка · доступно 0 из 7", open: false, items: [] },
  { title: "Южная Азия · доступно 0 из 9", open: false, items: [] },
  { title: "Южная Америка · доступно 0 из 12", open: false, items: [] },
];

const THEME_CHOICES = ["Светлая", "Тёмная", "Хвойный Алтай"];

const SEARCH_CITIES = [
  { name: "Пекин", slug: "china" },
  { name: "Шанхай", slug: "china" },
  { name: "Бангкок", slug: "thailand" },
  { name: "Пхукет", slug: "thailand" },
  { name: "Дубай", slug: "uae" },
  { name: "Стамбул", slug: "turkey" },
  { name: "Анталья", slug: "turkey" },
  { name: "Тбилиси", slug: "georgia" },
  { name: "Батуми", slug: "georgia" },
  { name: "Гонконг", slug: "hong_kong" },
];

const SEARCH_TOPICS = [
  { title: "Оплата", keys: ["alipay", "wechat", "unionpay", "карты", "карта", "оплата"], section: "pay" },
  { title: "Связь", keys: ["esim", "связь", "роуминг"], section: "link" },
  { title: "Страховка", keys: ["страховка"], section: "insurance" },
  { title: "Въезд", keys: ["виза", "въезд"], section: "entry" },
  { title: "Такси", keys: ["такси"], section: "taxi" },
  { title: "Метро", keys: ["метро"], section: "metro" },
  { title: "Трансфер", keys: ["трансфер"], section: "transfers" },
  { title: "Автобус", keys: ["автобус"], section: "buses" },
  { title: "Поезд", keys: ["поезд"], section: "buses" },
  { title: "Аренда", keys: ["аренда"], section: "rental" },
  { title: "Авиакомпании и мили", keys: ["мили", "авиакомпании", "авиакомпания"], section: "airlines" },
];

const COUNTRY_TITLES = {
  russia: "Россия",
  uae: "ОАЭ",
  turkey: "Турция",
  china: "Китай",
  hong_kong: "Гонконг",
  georgia: "Грузия",
  thailand: "Таиланд",
  airlines: "Авиакомпании и мили",
};

/** Guide URL slugs for the payment-country directory. Names stay in COUNTRIES. */
const ISO_TO_SLUG = {
  RU: "russia", BY: "belarus", KZ: "kazakhstan", UZ: "uzbekistan", AZ: "azerbaijan",
  AM: "armenia", KG: "kyrgyzstan", TJ: "tajikistan", TM: "turkmenistan", MD: "moldova",
  GE: "georgia", CN: "china", HK: "hong_kong", MO: "macau", TW: "taiwan",
  JP: "japan", KR: "south_korea", MN: "mongolia", TH: "thailand", VN: "vietnam",
  LA: "laos", KH: "cambodia", MM: "myanmar", MY: "malaysia", SG: "singapore",
  ID: "indonesia", PH: "philippines", IN: "india", LK: "sri_lanka", NP: "nepal",
  MV: "maldives", AE: "uae", SA: "saudi_arabia", QA: "qatar", BH: "bahrain",
  KW: "kuwait", OM: "oman", IL: "israel", JO: "jordan", EG: "egypt", TR: "turkey",
  CY: "cyprus", GR: "greece", DE: "germany", FR: "france", IT: "italy",
  ES: "spain", PT: "portugal", NL: "netherlands", BE: "belgium", LU: "luxembourg",
  CH: "switzerland", AT: "austria", CZ: "czechia", PL: "poland", HU: "hungary",
  SK: "slovakia", SI: "slovenia", HR: "croatia", RS: "serbia", ME: "montenegro",
  BA: "bosnia", BG: "bulgaria", RO: "romania", SE: "sweden", NO: "norway",
  FI: "finland", DK: "denmark", IS: "iceland", IE: "ireland", GB: "united_kingdom",
  EE: "estonia", LV: "latvia", LT: "lithuania", US: "usa", CA: "canada",
  MX: "mexico", BR: "brazil", AR: "argentina", CL: "chile", PE: "peru",
  CO: "colombia", CU: "cuba", ZA: "south_africa", MA: "morocco", TN: "tunisia",
  KE: "kenya", TZ: "tanzania", AU: "australia", NZ: "new_zealand", FJ: "fiji",
};

function countryTitleOf(slug) {
  const key = String(slug || "");
  if (COUNTRY_TITLES[key]) return COUNTRY_TITLES[key];
  const iso = Object.keys(ISO_TO_SLUG).find((code) => ISO_TO_SLUG[code] === key);
  const row = iso ? COUNTRIES.find((item) => item.iso === iso) : null;
  return (row && row.name) || "Страна";
}

const NAV = [
  ["home", "/home", "Главная", '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>'],
  ["trip", "/trip", "Поездка", '<path d="M2 16l20-6-20-6 4 6z"/><path d="M6 10h8"/>'],
  ["guide", "/guide", "Справочник", '<path d="M4 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4z"/><path d="M20 4h-4a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h5z"/>'],
  ["profile", "/profile", "Профиль", '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'],
];

function splitIso(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

export function formatStay(depart, ret) {
  const start = splitIso(depart);
  const end = splitIso(ret);
  if (!start) return "Даты не указаны";
  const startText = `${start.day} ${MONTHS[start.month - 1]} ${start.year}`;
  if (!end) return startText;
  if (start.year === end.year && start.month === end.month) {
    return `${start.day}–${end.day} ${MONTHS[start.month - 1]} ${start.year}`;
  }
  const endText = `${end.day} ${MONTHS[end.month - 1]} ${end.year}`;
  return `${startText} – ${endText}`;
}

export function formatDotDate(iso) {
  const parts = splitIso(iso);
  if (!parts) return "";
  const day = String(parts.day).padStart(2, "0");
  const month = String(parts.month).padStart(2, "0");
  return `${day}.${month}.${parts.year}`;
}

export function defaultSettings() {
  return normalizeSettings({
    language: "Русский",
    currency: "Рубли",
    theme: "Светлая",
    consentAt: "",
    nameOrder: "given",
  });
}

export function shellState(extra = {}) {
  const route = extra.route || { name: "home", tab: "home", inner: false, slug: "" };
  return {
    trips: [],
    passport: null,
    loyalty: [],
    payments: [],
    query: "",
    outside: false,
    demoPreview: false,
    supportOpen: false,
    supportDraft: "",
    supportShot: null,
    supportShots: [],
    supportBusy: false,
    supportTickets: [],
    supportThread: null,
    supportError: "",
    supportThreadError: "",
    supportReplyDraft: "",
    supportReplyShot: null,
    supportReplyShots: [],
    supportReplyBusy: false,
    supportLightbox: "",
    supportUnread: 0,
    sheet: "",
    openPromos: {},
    openOfferCodes: {},
    copiedOfferId: "",
    payGroup: "system",
    payFilter: "all",
    paySort: "added",
    payOpenId: "",
    payDraft: null,
    payReturn: "",
    payExperienceId: "",
    payExperienceDraft: null,
    experienceOpen: false,
    notice: "",
    stories: null,
    storyConsent: false,
    storyDoc: "",
    saveSections: null,
    saveTripId: "",
    saveSent: null,
    saveBusy: false,
    promoKind: "all",
    offerOpen: "",
    offersCountriesOpen: false,
    focusSearch: false,
    flightDraft: null,
    alliance: "",
    loyaltyOpenId: "",
    passportDraft: null,
    loyaltyDraft: null,
    editingId: "",
    addonBaggage: "without",
    ...extra,
    settings: normalizeSettings({
      language: "Русский",
      currency: "Рубли",
      theme: "Светлая",
      consentAt: "",
      nameOrder: "given",
      ...(extra.settings || {}),
    }),
    route,
  };
}

function safeSlug(slug) {
  return /^[a-z0-9_-]{1,40}$/i.test(String(slug || "")) ? String(slug) : "";
}

function icon(paths) {
  return `<svg class="ut-ico" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

function sosButton() {
  return `<button type="button" class="ut-sos" data-shell="sos">SOS</button>`;
}

function headerHome() {
  return `<header class="ut-header">
    <h1 class="ut-brand"><span aria-hidden="true">🧭</span> Умный туризм</h1>
    <div class="ut-header-tools">
      ${sosButton()}
    </div>
  </header>`;
}

function headerBar(title, inner, extra) {
  const back = inner
    ? `<button type="button" class="ut-back" data-shell="back" aria-label="Назад">‹</button>`
    : "";
  const tools = extra
    ? `<div class="ut-header-tools">${extra}${sosButton()}</div>`
    : sosButton();
  return `<header class="ut-header">
    <h1 class="ut-h1">${back}<span class="ut-h1-text">${esc(title)}</span></h1>
    ${tools}
  </header>`;
}

function searchField(placeholder, value) {
  return `<label class="ut-search">
    <span aria-hidden="true">🔍</span>
    <input data-shell-field="search" type="search" enterkeyhint="search" autocomplete="off" placeholder="${esc(placeholder)}" value="${esc(value || "")}">
  </label>`;
}

function legendInfo() {
  return `<p class="ut-legend-foot">
    <button type="button" class="ut-legend-i" data-shell="legend-open" aria-label="Что значат цветные точки">i</button>
  </p>`;
}

function memoActions(slug) {
  const slugAttr = slug ? ` data-slug="${esc(slug)}"` : "";
  const tune = slug
    ? `<button type="button" class="ut-quiet ut-memo-tune" data-shell="save-open" data-section="hub">Настроить разделы</button>`
    : `<button type="button" class="ut-quiet ut-memo-tune" data-shell="save-trip">Настроить разделы</button>`;
  return `<button type="button" class="ut-primary ut-save" data-shell="memo-quick"${slugAttr}>Скачать PDF-памятку</button>
    ${tune}`;
}

function row(title, detail, path, detailClass) {
  return `<button type="button" class="ut-row" data-shell="route" data-path="${esc(path)}">
    <span><span class="ut-row-title">${title}</span>${detail ? `<span class="${detailClass || "ut-row-text"}">${detail}</span>` : ""}</span>
    <span class="ut-chev" aria-hidden="true">›</span>
  </button>`;
}

function unreadBadge(count) {
  const value = Number(count) || 0;
  if (value <= 0) return "";
  const label = value > 99 ? "99+" : String(value);
  return `<span class="ut-unread" aria-label="Непрочитанные ответы: ${esc(label)}">${esc(label)}</span>`;
}

function setGroup(title, rows) {
  return `<section class="ut-set-group">
    <h2 class="ut-set-group-title">${esc(title)}</h2>
    <div class="ut-set-card">${rows}</div>
  </section>`;
}

function setRow({ icon, title, detail, path, action, badge, key }) {
  const attrs = path
    ? ` data-shell="route" data-path="${esc(path)}"`
    : ` data-shell="${esc(action || "")}"${key ? ` data-key="${esc(key)}"` : ""}`;
  return `<button type="button" class="ut-set-row"${attrs}>
    <span class="ut-set-ico" aria-hidden="true">${icon || ""}</span>
    <span class="ut-set-copy">
      <span class="ut-set-title">${title}</span>
      ${detail ? `<span class="ut-set-detail">${detail}</span>` : ""}
    </span>
    ${badge || ""}
    <span class="ut-chev" aria-hidden="true">›</span>
  </button>`;
}

function activeTrip(state) {
  return state.trips && state.trips.length ? state.trips[0] : null;
}

function matches(query, text) {
  if (!query) return true;
  return String(text || "").toLowerCase().includes(query.trim().toLowerCase());
}

function queryText(query) {
  return String(query || "").trim().toLowerCase();
}

function cityHits(query) {
  const q = queryText(query);
  if (!q) return [];
  return SEARCH_CITIES.filter((city) => city.name.toLowerCase().includes(q) || q.includes(city.name.toLowerCase()));
}

function topicHits(query) {
  const q = queryText(query);
  if (!q) return [];
  return SEARCH_TOPICS.filter((topic) => topic.keys.some((key) => key.includes(q) || q.includes(key)));
}

function countryMatchesQuery(item, query) {
  if (!queryText(query)) return true;
  if (matches(query, `${item.name} ${item.note || ""}`)) return true;
  return cityHits(query).some((city) => city.slug === item.slug);
}

function searchGuideSlug(state) {
  const trip = activeTrip(state);
  return trip ? guideSlugFor(trip) : "";
}

function topicPath(section, slug) {
  if (section === "airlines") return "/guide/airlines";
  if (!slug) return "/guide";
  if (section === "pay") return `/guide/${slug}/pay`;
  if (section === "taxi" || section === "metro" || section === "buses" || section === "rental") {
    return `/guide/${slug}/transport/${section}`;
  }
  if (section === "transfers") return `/guide/${slug}/transport`;
  return `/guide/${slug}/${section}`;
}

function themeChoiceButtons(current) {
  return THEME_CHOICES.map((name) => {
    const on = current === name;
    return `<button type="button" class="ut-chip${on ? " is-on" : ""}" data-shell="theme-set" data-id="${esc(name)}" aria-pressed="${on ? "true" : "false"}">${esc(name)}</button>`;
  }).join("");
}

function renderSearchHits(state, skipAirlines) {
  const query = state.query || "";
  if (!queryText(query)) return "";
  const slug = searchGuideSlug(state);
  const countryName = (slug && countryTitleOf(slug) !== "Страна" ? countryTitleOf(slug) : "") || "";
  return topicHits(query).filter((topic) => !(skipAirlines && topic.section === "airlines")).map((topic) => {
    const path = topicPath(topic.section, slug);
    const detail = topic.section === "airlines"
      ? "Программы лояльности и кто летает"
      : (countryName ? `Раздел справочника · ${countryName}` : "Раздел справочника");
    return row(esc(topic.title), esc(detail), path);
  }).join("");
}

function renderDemo(state) {
  const tripOn = state.trips.length === 1 && state.trips[0] && state.trips[0].id === DEMO_TRIP.id;
  const emptyOn = state.trips.length === 0;
  return `<div class="ut-demo">
    <span>Локальный просмотр</span>
    <button type="button" data-shell="demo" data-mode="trip" aria-pressed="${tripOn ? "true" : "false"}">Шанхай, 12–20 декабря 2026</button>
    <button type="button" data-shell="demo" data-mode="empty" aria-pressed="${emptyOn ? "true" : "false"}">Нет поездок</button>
  </div>`;
}

function renderHome(state) {
  const trip = activeTrip(state);
  const query = state.query || "";
  const countries = POPULAR.filter((item) => countryMatchesQuery(item, query));
  const countryHtml = countries.map((item) => (
    `<button type="button" class="ut-country" data-shell="route" data-path="/guide/${item.slug}">
      <span class="ut-flag" aria-hidden="true">${item.flag}</span>
      <b>${esc(item.name)}</b>
    </button>`
  )).join("");
  const hitsHtml = renderSearchHits(state);
  const emptySearch = queryText(query) && !countryHtml && !hitsHtml;
  const tripHtml = trip ? `<button type="button" class="ut-trip" data-shell="route" data-path="/trip">
      <span class="ut-trip-top"><b>${esc(trip.origin || "Москва")} → ${esc(trip.destination)}</b><span aria-hidden="true">✈️</span></span>
      <span class="ut-trip-dates">${esc(formatStay(trip.depart, trip.ret))}</span>
      <span class="ut-track" aria-hidden="true"><span style="width:${progressWidth(trip)}"></span></span>
      <span class="ut-trip-foot"><span>Подготовка: ${tripChecks(trip).length} из ${TRIP_CHECKS.length} шагов</span><span>открыть ›</span></span>
    </button>` : `<section class="ut-empty">
      <b>Пока нет поездки</b>
      <p>Добавьте направление — подскажем въезд, оплату, связь и транспорт</p>
      <button type="button" class="ut-primary" data-shell="route" data-path="/trip">Добавить поездку</button>
    </section>`;
  return `${headerHome(state)}
    ${searchField("Страна, город или тема: Alipay, eSIM…", query)}
    <div data-slot="home-trip">${tripHtml}</div>
    <div class="ut-section-head"><b>Популярные страны и территории</b><button type="button" class="ut-linkish" data-shell="route" data-path="/guide">Все ›</button></div>
    <div class="ut-countries" data-slot="home-countries">${countryHtml}</div>
    <div data-slot="home-hits">${hitsHtml}</div>
    ${emptySearch ? `<p class="ut-muted ut-pad">Ничего не нашли. Попробуйте другую страну или тему.</p>` : ""}
    <button type="button" class="ut-useful" data-shell="route" data-path="/guide">
      <b>Полезное перед поездкой</b>
      <span>Справочник по странам</span>
    </button>`;
}

function progressWidth(trip) {
  const total = TRIP_CHECKS.length;
  const done = tripChecks(trip).length;
  if (!total) return "0%";
  return `${Math.max(0, Math.min(100, Math.round((done / total) * 100)))}%`;
}

function renderTrip(state) {
  const trip = activeTrip(state);
  if (!trip) {
    return `${headerBar("Поездка", false)}
      <section class="ut-empty" data-slot="trip-empty">
        <b>Пока нет поездки</b>
        <p>Добавьте направление и даты с годом. Поездка сохранится только на этом устройстве.</p>
      </section>
      <form class="ut-form" data-shell-form="trip" data-slot="trip-form">
        <label>Откуда<input name="origin" maxlength="40" autocomplete="off" value="Москва"></label>
        <label>Куда<input name="destination" maxlength="40" autocomplete="off" placeholder="Город"></label>
        <label>Страна<input name="country" maxlength="40" autocomplete="off" placeholder="Например, Таиланд"></label>
        <label>Туда<input name="depart" type="date" autocomplete="off"></label>
        <label>Обратно<input name="ret" type="date" autocomplete="off"></label>
        <button type="submit" class="ut-primary">Сохранить поездку</button>
        <p class="ut-fine">Поездка хранится только у вас. Даты указывайте с годом.</p>
      </form>`;
  }
  const flights = Array.isArray(trip.flights) ? trip.flights : [];
  const slug = guideSlugFor(trip);
  const flightNote = flights.length ? "сведения не сверены" : "нужно действие";
  const flightDesc = flights.length
    ? `В поездке ${flights.length} ${flightsWord(flights.length)}`
    : "Добавьте рейс для проверки пересадок";
  const fromFacts = (sectionId) => {
    if (!slug) return { zone: "yellow", label: "" };
    const stamp = sectionStamp(visibleSectionFacts(slug, sectionId));
    if (!stamp || !stamp.label || stamp.label === "нужна проверка") return { zone: "yellow", label: "" };
    return stamp;
  };
  const entryStamp = fromFacts("entry");
  const payStamp = fromFacts("pay");
  const linkStamp = fromFacts("link");
  const transportStamp = fromFacts("transport");
  const tiles = [
    ["#fff0e3", "🛂", "Въезд", "Условия въезда и проверка паспорта", entryStamp.zone, entryStamp.label, slug ? `/guide/${slug}/entry` : "/guide"],
    ["#edf0f6", "📋", "Чек-лист", checklistCaption(trip), "", "", "/trip/checklist"],
    ["#e8f1fa", "🛫", "Перелёт и пересадки", flightDesc, "yellow", flightNote, "/trip/flight-add"],
    ["#e9f2fc", "💳", "Оплата", "Что подготовить до вылета", payStamp.zone, payStamp.label, "/trip/pay"],
    ["#f0ebfc", "📶", "Связь", "eSIM на даты поездки, из справочника", linkStamp.zone, linkStamp.label, slug ? `/guide/${slug}/link` : "/guide"],
    ["#f0f3e9", "🛡", "Страховка", "Подобрать полис на даты", "yellow", "нужно действие", slug ? `/guide/${slug}/insurance` : "/guide"],
    ["#edf0f6", "🚕", "Транспорт", `${trip.destination} → центр, метро, такси`, transportStamp.zone, transportStamp.label, "/trip/transport"],
  ];
  const cards = tiles.map(([, mark, title, desc, , note, path]) => {
    const stale = note && String(note).includes("перепроверки")
      ? `<span class="ut-svc-mini-stale">${esc(note)}</span>`
      : "";
    return `<button type="button" class="ut-svc-mini" data-shell="route" data-path="${esc(path)}">
      <span class="ut-svc-mini-ico" aria-hidden="true">${mark}</span>
      <b>${title}</b>
      <span class="ut-svc-mini-note">${esc(desc)}</span>
      ${stale}
    </button>`;
  }).join("");
  const addLabel = flights.length ? "Добавить ещё рейс" : "+ Добавьте рейс, чтобы проверить пересадки";
  return `${headerBar("Поездка", false)}
    <p class="ut-lead">Шаги в порядке подготовки</p>
    <section class="ut-trip ut-trip-static" data-slot="trip-summary">
      <span class="ut-trip-top"><b>${esc(trip.origin || "Москва")} → ${esc(trip.destination)}</b><span aria-hidden="true">✈️</span></span>
      <span class="ut-trip-dates">${esc(formatStay(trip.depart, trip.ret))}</span>
      <button type="button" class="ut-inline-link" data-shell="route" data-path="/trip/edit">Изменить город, страну и даты</button>
      <button type="button" class="ut-inline-link" data-shell="route" data-path="/trip/flight-add">${addLabel}</button>
      <span class="ut-track" aria-hidden="true"><span style="width:${progressWidth(trip)}"></span></span>
      <span class="ut-progress">Подготовка: ${tripChecks(trip).length} из ${TRIP_CHECKS.length} шагов</span>
    </section>
    ${renderFlightList(flights)}
    ${renderTicketAddons(trip, { withBaggage: state.addonBaggage === "with" })}
    ${renderAttention(trip, { separate: separateTickets(trip) })}
    ${memoActions("")}
    <section class="ut-svc-group">
      <h2 class="ut-svc-title">Инструменты поездки</h2>
      <div class="ut-svc-grid" data-slot="trip-steps">${cards}</div>
    </section>`;
}

function carrierCardLink(number) {
  const code = airlineCodeFromNumber(number);
  const known = code ? airlineByCode(code) : null;
  if (!known || !known.id) return "";
  return `<p><button type="button" class="ut-inline-link" data-shell="route" data-path="/guide/airlines/${esc(known.id)}" data-airline="${esc(known.id)}">Авиакомпания ${esc(code)}</button></p>`;
}

function renderFlightList(flights) {
  if (!flights.length) return "";
  const items = flights.map((flight) => {
    const when = formatDotDate(flight.date) || String(flight.date || "");
    const route = flight.from && flight.to ? `${flight.from} — ${flight.to}` : "";
    const sample = flight.sample ? " Пример, не расписание." : "";
    const carrier = airlineByCode(airlineCodeFromNumber(flight.number));
    const sanction = renderSanctionBadge(carrier);
    const carrierName = sanction && carrier ? `<p>${esc(carrier.airline)}</p>` : "";
    return `<article class="ut-flight" data-flight-number="${esc(flight.number || "")}" data-flight-date="${esc(flight.date || "")}">
      <div>
        <b>${esc(flight.number || "Рейс")} · ${esc(when)}</b>
        ${route ? `<p>${esc(route)}</p>` : ""}
        ${carrierCardLink(flight.number)}
        ${carrierName}
        <p class="ut-ver"><i class="ut-dot ut-dot-yellow"></i>сведения не сверены.${sample ? esc(sample) : ""}</p>
        ${sanction}
      </div>
      <button type="button" class="ut-flight-del" data-shell="flight-delete" data-id="${esc(flight.id || "")}">Удалить</button>
    </article>`;
  }).join("");
  return `<div class="ut-flight-list" data-slot="trip-flights">${items}</div>`;
}

function renderNeedTrip(title) {
  return `${headerBar(title, true)}
    <section class="ut-empty" data-slot="trip-empty">
      <b>Пока нет поездки</b>
      <p>Сначала сохраните направление и даты — затем можно добавить рейс и отметить шаги.</p>
      <button type="button" class="ut-primary" data-shell="route" data-path="/trip">Добавить поездку</button>
    </section>`;
}

function renderTripEdit(state) {
  const trip = activeTrip(state);
  if (!trip) return renderNeedTrip("Поездка");
  return `${headerBar("Поездка", true)}
    <p class="ut-lead">Город, страна и даты с годом хранятся только на этом устройстве.</p>
    <form class="ut-form" data-shell-form="trip-edit" data-slot="trip-edit">
      <label>Откуда<input name="origin" maxlength="40" autocomplete="off" value="${esc(trip.origin || "")}"></label>
      <label>Куда<input name="destination" maxlength="40" autocomplete="off" value="${esc(trip.destination || "")}"></label>
      <label>Страна<input name="country" maxlength="40" autocomplete="off" value="${esc(trip.country || "")}"></label>
      <label>Туда<input name="depart" type="date" autocomplete="off" value="${esc(trip.depart || "")}"></label>
      <label>Обратно<input name="ret" type="date" autocomplete="off" value="${esc(trip.ret || "")}"></label>
      <button type="submit" class="ut-primary">Сохранить поездку</button>
    </form>`;
}

function renderChecklist(state) {
  const trip = activeTrip(state);
  if (!trip) return renderNeedTrip("Чек-лист");
  const checks = new Set(tripChecks(trip));
  const items = TRIP_CHECKS.map((item, index) => {
    const on = checks.has(item.id);
    return {
      mark: String(index + 1),
      done: on,
      html: `<button type="button" class="ut-check${on ? " is-on" : ""}" data-shell="check" data-id="${item.id}" aria-pressed="${on ? "true" : "false"}">
      <span class="ut-radio" aria-hidden="true"></span>
      <span><b>${esc(item.title)}</b><span class="ut-row-text">${on ? "Отмечено" : "Отметить"}</span></span>
    </button>`,
    };
  });
  return `${headerBar("Чек-лист", true)}
    <p class="ut-lead">${esc(checklistCaption(trip))}. Подготовка: ${checks.size} из 6 шагов</p>
    <div data-slot="trip-checklist">${renderTimeline(items)}</div>`;
}

function checkedLine(zone, text) {
  return `<span class="ut-stamp"><i class="ut-dot ut-dot-${zone}"></i>${esc(text)}</span>`;
}

function paymentFactLines(slug, block, asOf) {
  const catalog = slug && PAYMENT_CATALOG[slug];
  const lines = catalog && Array.isArray(catalog.lines) ? catalog.lines : [];
  const chosen = block ? lines.filter((fact) => fact.block === block) : lines;
  return chosen.filter((fact) => shouldShowFact(fact, asOf)).map((fact) => {
    const zone = factDot(fact, asOf);
    const label = lineCheckLabel(fact, asOf);
    const caption = label ? `<span>${esc(label)}</span>` : "";
    return `<p class="ut-tr-fact"><span>${esc(fact.text)}</span> <span class="ut-factdot"><i class="ut-dot ut-dot-${zone}" aria-hidden="true"></i>${caption}</span></p>`;
  }).join("");
}

function renderTripPay(state) {
  const trip = activeTrip(state);
  if (!trip) return renderNeedTrip("Оплата");
  const place = [trip.origin || "Москва", trip.destination, trip.country].filter(Boolean).join(" · ");
  const slug = guideSlugFor(trip);
  const guide = slug && PAYMENT_CATALOG[slug] ? PAYMENT_CATALOG[slug].guide : null;
  const payments = Array.isArray(state.payments) ? state.payments : [];
  const names = joinNames(payments.map((item) => presentPayment(item).title));
  const countryName = (slug && countryTitleOf(slug) !== "Страна" ? countryTitleOf(slug) : "") || trip.country || "этой стране";
  const matchPath = slug ? `/guide/${slug}/pay` : "/pay";
  const mine = payments.length
    ? `<p class="ut-sub">В профиле сохранены ${esc(names)}. Сверка с ${esc(countryName)} ещё не сделана.</p>
       <button type="button" class="ut-secondary ut-inline-btn" data-shell="route" data-path="${esc(matchPath)}">Сверить с моими способами</button>
       <button type="button" class="ut-inline-link" data-shell="route" data-path="${esc(matchPath)}">Полное сравнение ›</button>`
    : `<p class="ut-sub">В профиле пока нет способов оплаты. Добавьте их — сверка покажет, какие подходят для этой страны.</p>
       <button type="button" class="ut-secondary ut-inline-btn" data-shell="pay-add-return" data-return="${esc(matchPath)}">Добавить способы оплаты</button>`;
  const payBlock = guide
    ? `<section class="ut-seg">
        <div class="ut-seg-head"><h2>💳 Чем платить</h2></div>
        <div class="ut-chips ut-chips-tight">${guide.payChips.map((item) => `<span class="ut-chip">${esc(item)}</span>`).join("")}</div>
        <p class="ut-mark">Оплата в стране · не список приёма везде.</p>
        <p class="ut-sub">${esc(guide.payText)}</p>
        <p class="ut-note ut-note-tight">${esc(guide.payNote)}</p>
        ${paymentFactLines(slug, "pay", state.today)}
      </section>
      <section class="ut-seg">
        <div class="ut-seg-head"><h2>💰 Наличные и снятие</h2></div>
        <p class="ut-sub">${esc(guide.cashText)}</p>
        ${paymentFactLines(slug, "cash", state.today) || gatheringCard()}
      </section>`
    : `<section class="ut-seg">
        <div class="ut-seg-head"><h2>💳 Чем платить</h2></div>
        ${gatheringCard()}
      </section>`;
  return `${headerBar("Оплата", true)}
    <p class="ut-lead">${esc(place)} · ${esc(formatStay(trip.depart, trip.ret))}</p>
    <div data-slot="trip-pay">
      ${payBlock}
      <section class="ut-seg">
        <div class="ut-seg-head"><h2>🔗 Мои способы в этой стране</h2>${checkedLine("yellow", "нужно действие")}</div>
        ${mine}
      </section>
      <section class="ut-seg">
        <div class="ut-seg-head"><h2>⚠️ Запасной вариант</h2></div>
        <p class="ut-sub">${esc(guide ? guide.backup : "Не полагайтесь на один способ: карта, приложение и немного наличных закрывают разные ситуации.")}</p>
      </section>
      <section class="ut-seg">
        <div class="ut-seg-head"><h2>💡 До вылета</h2>${checkedLine("yellow", "нужно действие")}</div>
        ${renderTimeline([
          { title: "Привяжите карту", note: "Сделайте это до вылета." },
          { title: "Сделайте тестовую оплату", note: guide ? guide.before : "Привяжите карту и сделайте тестовую оплату до вылета." },
        ])}
      </section>
      <button type="button" class="ut-primary ut-save" data-shell="save-open" data-section="pay">Сохранить</button>
      <p class="ut-caption">Выберите разделы и поездку</p>
    </div>`;
}

function renderTripTransport(state) {
  const trip = activeTrip(state);
  if (!trip) return renderNeedTrip("Транспорт");
  return renderTransport(state);
}

function flightRowHtml(row, assessed) {
  const hint = assessed.empty && row.index === 0
    ? `<p class="ut-hintline">Формат номера: SU 204</p>`
    : "";
  const errors = [
    row.formatError ? `<p class="ut-err">Неверный формат. Пример: SU 204</p>` : "",
    row.dateError ? `<p class="ut-err">Укажите дату вылета</p>` : "",
  ].join("");
  const legs = row.legs.length
    ? `<p class="ut-hintline">Несколько участков в этот день. Выберите «откуда — куда». Пример, не расписание.</p>${row.legs.map((leg) => (
      `<button type="button" class="ut-opt${leg.id === row.selectedLegId ? " is-on" : ""}" data-shell="flight-leg" data-index="${row.index}" data-leg="${esc(leg.id)}" aria-pressed="${leg.id === row.selectedLegId ? "true" : "false"}"><span class="ut-radio" aria-hidden="true"></span>${esc(leg.from)} — ${esc(leg.to)}</button>`
    )).join("")}`
    : "";
  const carrier = airlineByCode(airlineCodeFromNumber(row.number));
  const sanction = renderSanctionBadge(carrier);
  const carrierLink = carrierCardLink(row.number);
  const status = row.unverified ? `<p class="ut-ver"><i class="ut-dot ut-dot-yellow"></i>сведения не сверены</p>` : "";
  const outside = row.outside ? `<p class="ut-warnbox">${esc(assessed.outsideText)}</p>` : "";
  const duplicate = row.duplicate ? `<p class="ut-soft">Этот рейс уже есть в поездке</p>` : "";
  const drop = row.index > 1
    ? `<button type="button" class="ut-more" data-shell="flight-drop" data-index="${row.index}">Убрать</button>`
    : "";
  return `<section class="ut-seg" data-flight-row="${row.index}">
    <div class="ut-seg-title">${esc(row.label)}</div>
    <div class="ut-cols">
      <label>
        <span class="ut-lab">Номер рейса</span>
        <input class="ut-field${row.formatError ? " is-bad" : ""}" data-shell-field="flight-number" data-index="${row.index}" type="text" inputmode="text" autocomplete="off" maxlength="12" placeholder="SU 204" value="${esc(row.numberRaw)}">
      </label>
      <label>
        <span class="ut-lab">Дата вылета</span>
        <input class="ut-field${row.dateError ? " is-bad" : ""}" data-shell-field="flight-date" data-index="${row.index}" type="text" inputmode="numeric" autocomplete="off" maxlength="10" placeholder="ДД.ММ.ГГГГ" value="${esc(row.dateRaw)}">
      </label>
    </div>
    ${hint}${errors}${status}${carrierLink}${sanction}${outside}${legs}${duplicate}${drop}
  </section>`;
}

function renderFlightAdd(state) {
  const trip = activeTrip(state);
  if (!trip) return renderNeedTrip("Добавить рейс");
  if (!Array.isArray(state.flightDraft) || !state.flightDraft.length) {
    state.flightDraft = [{ number: "", date: "", legId: "" }, { number: "", date: "", legId: "" }];
  }
  const assessed = assessFlightRows(state.flightDraft, trip, formatStay(trip.depart, trip.ret));
  const rows = assessed.rows.map((row) => flightRowHtml(row, assessed)).join("");
  const idle = assessed.canSave ? "" : " is-idle";
  return `${headerBar("Добавить рейс", true)}
    <p class="ut-ctx">К поездке ${esc(trip.origin || "Москва")} → ${esc(trip.destination)}, ${esc(formatStay(trip.depart, trip.ret))}</p>
    <div data-slot="flight-add">${rows}</div>
    <button type="button" class="ut-more" data-shell="flight-add-row">+ Ещё рейс</button>
    <button type="button" class="ut-primary ut-save${idle}" data-shell="flight-save" aria-disabled="${assessed.canSave ? "false" : "true"}">Добавить к поездке</button>`;
}

function paymentView(item) {
  return presentPayment(item);
}

function renderPay(state) {
  const stored = Array.isArray(state.payments) ? state.payments : [];
  const filtered = sortPayments(filterPayments(stored, state.payFilter), state.paySort);
  const groups = groupPayments(filtered, state.payGroup || "system");
  const chips = GROUP_MODES.map((item) => (
    `<button type="button" class="ut-chip${state.payGroup === item.id ? " is-on" : ""}" data-shell="pay-group" data-group="${item.id}" aria-pressed="${state.payGroup === item.id ? "true" : "false"}">${item.label}</button>`
  )).join("");
  const body = stored.length
    ? groups.map((group) => {
      const rows = group.items.map((item, index) => payRow(state, item, index)).join("");
      return `<p class="ut-group-label">${esc(group.title)}</p><div class="ut-panel">${rows}</div>`;
    }).join("")
    : `<p class="ut-group-label">Сохранённые способы</p><div class="ut-panel"><p class="ut-pay-empty">Пока нет сохранённых способов. Добавьте карту, платёжное приложение или наличные — без номеров и сроков.</p></div>`;
  const emptyFilter = stored.length && !filtered.length
    ? `<p class="ut-fine">Нет способов в этом фильтре.</p>`
    : "";
  return `${headerBar("Мои способы оплаты", true)}
    <div data-slot="pay">
      <p class="ut-lead">Добавьте в общих чертах, чем вы пользуетесь: карты, платёжные приложения и наличные. Для выбранной страны покажем, какие из ваших способов, по нашим данным, подходят для оплаты и снятия наличных.</p>
      <p class="ut-note">Номера карт и другие платёжные реквизиты не нужны.</p>
      <p class="ut-label">Группировать</p>
      <div class="ut-chips">${chips}</div>
      <div class="ut-tools">
        <button type="button" data-shell="pay-filter">Фильтр · ${esc(modeLabel(FILTER_MODES, state.payFilter))} ▾</button>
        <button type="button" data-shell="pay-sort">Сортировка · ${esc(modeLabel(SORT_MODES, state.paySort))} ▾</button>
      </div>
      ${body}
      ${emptyFilter}
      <button type="button" class="ut-secondary" data-shell="route" data-path="/pay/add">+ Добавить способ оплаты</button>
      <p class="ut-fine ut-foot">Название — до 30 символов. Имеющиеся сведения не гарантируют приём везде.</p>
    </div>`;
}

function payRow(state, item, index) {
  const view = presentPayment(item);
  const id = item.id || `idx-${index}`;
  const open = state.payOpenId === id;
  const bank = open && item.bank ? `<p class="ut-mini">Ваша пометка: ${esc(item.bank)}</p>` : "";
  const full = open ? `<p class="ut-sub">${esc(view.detail)}</p>${bank}<button type="button" class="ut-flight-del" data-shell="pay-delete" data-id="${esc(id)}">Удалить</button>` : "";
  return `<div class="ut-pay-item${open ? " is-open" : ""}">
    <button type="button" class="ut-pay-open" data-shell="pay-open" data-id="${esc(id)}">
      <b>${esc(view.title)}</b>
      ${open ? "" : `<span>${esc(view.detail)}</span>`}
    </button>
    ${full}
  </div>`;
}

function renderGuide(state) {
  const query = state.query || "";
  const airlines = (matches(query, "Авиакомпании и мили") || topicHits(query).some((topic) => topic.section === "airlines"))
    ? row("✈️ Авиакомпании и мили", "Программы лояльности и кто летает", "/guide/airlines")
    : "";
  const hitsHtml = renderSearchHits(state, true);
  const regions = GUIDE_REGIONS.map((region) => {
    const items = region.items.filter((item) => countryMatchesQuery(item, query) || matches(query, region.title));
    if (query && !items.length && !matches(query, region.title)) return "";
    if (query && !items.length) return "";
    const body = items.map((item) => {
      const dot = `<i class="ut-dot ut-dot-${item.zone === "red" ? "red" : item.zone === "green" ? "green" : "yellow"}"></i>`;
      const note = item.note ? `<span class="ut-row-text">${esc(item.note)}</span>` : "";
      return `<button type="button" class="ut-row" data-shell="route" data-path="/guide/${item.slug}">
        <span><span class="ut-row-title">${item.flag} ${esc(item.name)}${dot}</span>${note}</span>
        <span class="ut-chev" aria-hidden="true">›</span>
      </button>`;
    }).join("");
    const open = region.open ? " open" : "";
    return `<details class="ut-fold"${open}>
      <summary><span>${esc(region.title)}</span><span class="ut-twist" aria-hidden="true"></span></summary>
      ${body}
    </details>`;
  }).join("");
  const empty = query && !airlines && !hitsHtml.trim() && !regions.trim()
    ? `<p class="ut-muted ut-pad">Ничего не нашли. Попробуйте другую страну или тему.</p>`
    : "";
  return `${headerBar("Справочник", false)}
    ${searchField("Страна, город или тема", query)}
    <div data-slot="guide">${airlines}${hitsHtml}${regions}${empty}</div>
    ${legendInfo()}`;
}

function guideRegionTitle(slug) {
  for (const region of GUIDE_REGIONS) {
    if ((region.items || []).some((item) => item.slug === slug)) {
      return String(region.title || "").split(" · ")[0];
    }
  }
  return "";
}

function sectionFactLines(facts, asOf) {
  return facts.filter((fact) => shouldShowFact(fact, asOf)).map((fact) => {
    const zone = factDot(fact, asOf);
    const label = lineCheckLabel(fact, asOf);
    const caption = label ? `<span>${esc(label)}</span>` : "";
    return `<p class="ut-tr-fact"><span>${esc(fact.text)}</span> <span class="ut-factdot"><i class="ut-dot ut-dot-${zone}" aria-hidden="true"></i>${caption}</span></p>`;
  }).join("");
}

function hubTileHtml(tile) {
  const desc = tile.description ? `<span class="ut-svc-sub">${esc(tile.description)}</span>` : "";
  const stale = tile.stale
    ? `<span class="ut-svc-stale" aria-label="Нужна перепроверка"><i class="ut-dot ut-dot-yellow"></i></span>`
    : "";
  return `<button type="button" class="ut-svc-row ut-tile${tile.stale ? " ut-tile-stale" : ""}" data-shell="route" data-path="${esc(tile.href)}">
    <span class="ut-svc-ico" aria-hidden="true">${tile.icon}</span>
    <span class="ut-svc-copy">
      <b>${esc(tile.title)}</b>
      ${desc}
    </span>
    ${stale}
    <span class="ut-chev" aria-hidden="true">›</span>
  </button>`;
}

const SECTION_TITLES = {
  entry: "Въезд",
  link: "Связь",
  insurance: "Страховка",
  taxfree: "Tax free",
};

function renderCountry(state) {
  const slug = safeSlug(state.route.slug);
  const title = countryTitleOf(slug);
  if (!countryHasFacts(slug)) {
    return `${headerBar(title, true)}
      <section class="ut-slot" data-slot="country" data-slug="${esc(slug)}">
        ${gatheringCountryCard()}
      </section>`;
  }
  const tiles = hubTiles(slug, state.today);
  const services = hubServiceTiles(slug, state.today);
  const cover = countryCover(slug);
  const intro = hubIntro(guideRegionTitle(slug), tiles);
  const coverHtml = cover ? `<p class="ut-cover">${esc(cover)}</p>` : "";
  const introHtml = intro ? `<p class="ut-lead">${esc(intro)}</p>` : "";
  const grid = services.ready.map(hubTileHtml).join("");
  const soon = services.soon.length
    ? `<p class="ut-soon">Скоро добавим: ${esc(services.soon.map((tile) => tile.title).join(", "))}</p>`
    : "";
  return `${headerBar(title, true)}
    <section data-slot="country" data-slug="${esc(slug)}">
      ${coverHtml}
      ${introHtml}
      <section class="ut-hub-card">
        <h2 class="ut-block-title">Подойдут ли ваши способы оплаты?</h2>
        <p class="ut-sub">Сопоставьте сохранённые способы с выбранной страной.</p>
        <button type="button" class="ut-primary ut-inline-btn" data-shell="route" data-path="${esc(`/guide/${slug}/pay`)}">Сверить с моими способами</button>
      </section>
      <section class="ut-svc-group">
        <h2 class="ut-svc-title">Сервисы</h2>
        <div class="ut-svc-list ut-hub-tiles" data-slot="country-tiles">${grid}</div>
      </section>
      ${soon}
      ${memoActions(slug)}
      ${legendInfo()}
    </section>`;
}

function renderCountrySection(state) {
  const slug = safeSlug(state.route.slug);
  const key = sectionKey(state.route.section);
  const title = SECTION_TITLES[key] || "Раздел";
  const facts = visibleSectionFacts(slug, key);
  const body = facts.length ? sectionFactLines(facts, state.today) : gatheringCountryCard();
  const linkSteps = key === "link"
    ? renderTimeline([
      { title: "Проверьте связь до вылета", note: "Откройте варианты eSIM, SIM и роуминга в этом разделе." },
      { title: "Включите связь после посадки", note: "Если основной способ не заработает, держите запасной." },
    ])
    : "";
  return `${headerBar(title, true)}
    <section class="ut-slot" data-slot="country-section" data-section="${esc(key)}" data-slug="${esc(slug)}">
      ${linkSteps}
      ${body}
    </section>`;
}

function renderCountryPay(state) {
  const slug = safeSlug(state.route.slug);
  const title = countryTitleOf(slug);
  const payments = Array.isArray(state.payments) ? state.payments : [];
  const guide = PAYMENT_CATALOG[slug] || null;
  const facts = paymentFactLines(slug, "", state.today);
  const gap = facts ? "" : gatheringCard();
  const backTo = `/guide/${slug}/pay`;
  if (!payments.length) {
    return `${headerBar(title, true)}
      <div data-slot="country-pay" data-slug="${esc(slug)}">
        <section class="ut-seg">
          <h2>Мои способы оплаты</h2>
          <p class="ut-sub">Добавьте свои способы оплаты — покажем, какие из них, по нашим данным, можно использовать в этой стране. Без номеров карт и платёжных реквизитов.</p>
          <button type="button" class="ut-primary ut-inline-btn" data-shell="pay-add-return" data-return="${esc(backTo)}">Добавить способы оплаты</button>
          <p class="ut-note ut-note-tight">После сохранения — возврат к сравнению с этой страной. Опыт можно пропустить.</p>
          ${facts}
        </section>
        <p class="ut-fine ut-foot">Имеющиеся сведения не подтверждают приём везде.</p>
      </div>`;
  }
  const rows = payments.map((item) => {
    const view = presentPayment(item);
    const channels = matchMethod(item, slug);
    const lines = MATCH_CHANNELS.map(([id, label]) => {
      const status = channels[id];
      return `<div class="ut-match-row"><span>${label}</span><span class="ut-st"><i class="ut-dot ut-dot-${matchDot(status)}"></i>${esc(MATCH_LABELS[status] || MATCH_LABELS.unverified)}</span></div>`;
    }).join("");
    return `<h3 class="ut-match-name">${esc(view.title)}</h3>${lines}`;
  }).join(`<div class="ut-divider"></div>`);
  return `${headerBar(title, true)}
    <div data-slot="country-pay" data-slug="${esc(slug)}">
      <section class="ut-seg">
        <h2>Мои способы в этой стране</h2>
        ${gap}
        ${facts}
        <div class="ut-divider"></div>
        ${rows}
        <p class="ut-note ut-note-tight">${esc((guide && guide.guide && guide.guide.disclaimer) || CHINA_GUIDE.disclaimer)}</p>
      </section>
      <p class="ut-fine ut-foot">Имеющиеся сведения не подтверждают приём везде.</p>
    </div>`;
}

function payFormState(state) {
  return {
    kind: "card",
    system: "",
    systemCustom: "",
    country: "",
    countryIso: "",
    countryQuery: "",
    bank: "",
    title: "",
    format: "physical",
    consent: false,
    errors: {},
    ...(state.payDraft || {}),
  };
}

function chipButton(action, id, label, on, extra) {
  const attrs = extra || "";
  return `<button type="button" class="ut-chip${on ? " is-on" : ""}" data-shell="${action}" data-id="${esc(id)}" aria-pressed="${on ? "true" : "false"}"${attrs}>${label}</button>`;
}

function renderPayAdd(state) {
  const values = payFormState(state);
  const errors = values.errors || {};
  const systems = systemsForKind(values.kind);
  const systemChips = systems.map((id) => chipButton(
    "pay-system",
    id,
    esc(id === "other" ? "Другая" : systemLabel(id)),
    values.system === id,
  )).join("");
  const kinds = PAYMENT_KINDS.map((item) => chipButton("pay-kind", item.id, esc(item.label), values.kind === item.id)).join("");
  const formats = values.kind === "card"
    ? `<p class="ut-label">Формат карты</p><div class="ut-chips">${CARD_FORMATS.map((item) => chipButton("pay-format", item.id, esc(item.label), values.format === item.id)).join("")}</div>${fieldError(errors, "format")}`
    : "";
  const custom = values.system === "other"
    ? `<label>Название платёжной системы<input name="systemCustom" maxlength="40" autocomplete="off" value="${esc(values.systemCustom || "")}" class="${badClass(errors, "system").trim()}"></label>`
    : `<input type="hidden" name="systemCustom" value="">`;
  const query = values.countryQuery || "";
  const suggestions = searchCountries(query).filter((item) => item.name !== values.country || query !== values.country);
  const suggestHtml = suggestions.map((item) => (
    `<button type="button" class="ut-suggest" data-shell="pay-country" data-country="${esc(item.name)}" data-iso="${esc(item.iso)}">+ ${countryFlag(item.iso)} ${esc(item.name)}</button>`
  )).join("");
  const customCountry = query.trim().length >= 2 && !COUNTRIES.some((item) => item.name.toLowerCase() === query.trim().toLowerCase())
    ? `<button type="button" class="ut-suggest" data-shell="pay-country" data-country="${esc(query.trim())}" data-iso="">Использовать «${esc(query.trim())}»</button>`
    : "";
  const count = [...String(values.title || "")].length;
  const consent = state.settings && state.settings.consentAt
    ? ""
    : `<label class="ut-check"><input type="checkbox" name="consent"${values.consent ? " checked" : ""}><span>Соглашаюсь хранить эти сведения только на этом устройстве. На сервер их не отправляем.</span></label>${fieldError(errors, "consent")}`;
  return `${headerBar("Добавить способ", true)}
    <p class="ut-step">1 · В ОБЩИХ ЧЕРТАХ</p>
    <form class="ut-form" data-shell-form="pay-add" data-slot="pay-add">
      <input type="hidden" name="kind" value="${esc(values.kind)}">
      <input type="hidden" name="system" value="${esc(values.system)}">
      <input type="hidden" name="format" value="${esc(values.format)}">
      <input type="hidden" name="country" value="${esc(values.country)}">
      <input type="hidden" name="countryIso" value="${esc(values.countryIso)}">
      <p class="ut-label">Тип</p>
      <div class="ut-chips">${kinds}</div>
      ${fieldError(errors, "kind")}
      <p class="ut-label">Платёжная система</p>
      <div class="ut-chips">${systemChips}</div>
      ${fieldError(errors, "system")}
      ${custom}
      <label>Страна выпуска${values.kind === "card" ? " <span class=\"ut-req\">*</span>" : ""}
        <input name="countryQuery" data-shell-field="pay-country" maxlength="60" autocomplete="off" placeholder="Любая страна · поиск" value="${esc(query)}" class="${badClass(errors, "country").trim()}">
      </label>
      ${suggestHtml}${customCountry}
      ${values.country ? `<p class="ut-mini">Выбрано: ${esc(values.country)}</p>` : ""}
      ${fieldError(errors, "country")}
      <label>Банк · необязательно<input name="bank" maxlength="40" autocomplete="off" placeholder="Название банка" value="${esc(values.bank || "")}"></label>
      <p class="ut-hintline">Личная пометка. В сведениях о стране банк не показываем.</p>
      <label>Своё название · необязательно<input name="title" data-shell-field="pay-title" maxlength="40" autocomplete="off" placeholder="Основная карта для путешествий" value="${esc(values.title || "")}" class="${badClass(errors, "title").trim()}"></label>
      <p class="ut-count${count > 30 ? " is-bad" : ""}">${count} / 30</p>
      ${fieldError(errors, "title")}
      <p class="ut-hintline">До 30 символов. В списке — максимум две строки; полное название — при открытии способа.</p>
      ${formats}
      <p class="ut-note ut-note-tight">Номер карты, срок действия и CVV не нужны.</p>
      ${consent}
      <button type="submit" class="ut-primary">Сохранить способ</button>
    </form>
    <p class="ut-fine ut-foot">Способ сохраняется независимо от того, поделитесь ли вы опытом. Если пришли из сравнения со страной — вернём к сравнению после сохранения.</p>`;
}

function experienceDraft(state) {
  return {
    countries: [],
    query: "",
    channels: [],
    result: "",
    when: "",
    ...(state.payExperienceDraft || {}),
  };
}

function renderPayExperience(state) {
  const draft = experienceDraft(state);
  const open = Boolean(state.experienceOpen);
  const picked = (draft.countries || []).map((name) => (
    `<button type="button" class="ut-chip is-on" data-shell="experience-country-remove" data-country="${esc(name)}">${esc(name)} ×</button>`
  )).join("");
  const suggestions = searchCountries(draft.query).filter((item) => !(draft.countries || []).includes(item.name));
  const suggestHtml = suggestions.map((item) => (
    `<button type="button" class="ut-suggest" data-shell="experience-country" data-country="${esc(item.name)}">+ ${esc(item.name)}</button>`
  )).join("");
  const custom = draft.query && draft.query.trim().length >= 2 && !suggestions.some((item) => item.name.toLowerCase() === draft.query.trim().toLowerCase())
    ? `<button type="button" class="ut-suggest" data-shell="experience-country" data-country="${esc(draft.query.trim())}">+ ${esc(draft.query.trim())}</button>`
    : "";
  const usage = [
    ["shops", "Магазины"],
    ["online", "Онлайн"],
    ["atm", "Банкоматы"],
  ].map(([id, label]) => chipButton("experience-channel", id, esc(label), (draft.channels || []).includes(id))).join("");
  const result = [["ok", "Получилось"], ["fail", "Не получилось"]].map(([id, label]) => (
    chipButton("experience-result", id, esc(label), draft.result === id)
  )).join("");
  const when = [["trip", "В этой поездке"], ["earlier", "Раньше"]].map(([id, label]) => (
    chipButton("experience-when", id, esc(label), draft.when === id)
  )).join("");
  const form = open
    ? `<section class="ut-seg">
        <h2>Где использовали?</h2>
        <p class="ut-hintline">Поиск по всем странам, не только из справочника.</p>
        <div class="ut-chips">${picked}</div>
        <form class="ut-form" data-shell-form="pay-experience" data-slot="pay-experience">
          <label>Страны · автодополнение<input name="countryQuery" data-shell-field="pay-exp-country" maxlength="60" autocomplete="off" value="${esc(draft.query || "")}"></label>
          ${suggestHtml}${custom}
          <label>Личный комментарий · необязательно<input name="comment" maxlength="200" autocomplete="off" placeholder="Например: ЕС / СНГ / Азия" value="${esc(draft.comment || "")}"></label>
          <p class="ut-hintline">Ваш комментарий, не подтверждение работы во всём регионе.</p>
          <p class="ut-label">Как использовали</p>
          <div class="ut-chips">${usage}</div>
          <p class="ut-label">Результат</p>
          <div class="ut-chips">${result}</div>
          <p class="ut-label">Когда · можно не указывать</p>
          <div class="ut-chips">${when}</div>
          <p class="ut-note ut-note-tight">Если результаты по странам различаются — отдельные сообщения. Опыт не подтверждает приём по всей стране.</p>
          <button type="submit" class="ut-primary">Поделиться опытом</button>
        </form>
        <button type="button" class="ut-skip" data-shell="experience-skip">Пропустить · способ сохранён</button>
      </section>`
    : "";
  return `${headerBar("Способ сохранён", true)}
    <p class="ut-step">2 · ТОЛЬКО ПО ЖЕЛАНИЮ</p>
    <section class="ut-seg ut-okbox" data-slot="pay-experience-prompt">
      <h2>Поделиться опытом?</h2>
      <p class="ut-sub">Способ уже сохранён.</p>
      <button type="button" class="ut-primary ut-inline-btn" data-shell="experience-open">Поделиться опытом</button>
      <button type="button" class="ut-skip" data-shell="experience-skip">Пропустить</button>
    </section>
    ${form}`;
}

function passportLine(passport) {
  const citizenship = passport.citizenship || "РФ";
  const till = formatDotDate(passport.expires);
  const tail = till ? ` · до ${till}` : "";
  return `Гражданство ${esc(citizenship)}${tail} · для правил въезда`;
}

function paymentSummary(payments) {
  return payments.map((item) => esc(paymentView(item).title)).filter(Boolean).join(" · ");
}

function latestMemo(state) {
  for (const trip of state.trips || []) {
    if (trip.memos && trip.memos[0]) return trip.memos[0];
  }
  return null;
}

function memoDate(value) {
  const iso = formatDotDate(value);
  if (iso) return iso;
  const text = String(value || "").trim();
  if (/^\d{2}\.\d{2}\.\d{4}$/.test(text)) return text;
  return "";
}

function chatDetail(state) {
  const memo = latestMemo(state);
  if (!memo) return "Памятки поездки появятся здесь";
  const when = memoDate(memo.created || "");
  const title = esc(memo.title || "Памятка");
  const dated = when ? `${title} · ${esc(when)}` : title;
  return `${dated} · прислать свежую версию`;
}

function tripsDetail(state) {
  const trips = state.trips || [];
  if (!trips.length) return "Пока нет поездок";
  if (latestMemo(state)) return "Оставить отзыв о памятке";
  return "Памятка ещё не собрана";
}

function renderProfile(state) {
  const passport = state.passport;
  const payments = Array.isArray(state.payments) ? state.payments : [];
  const loyalty = Array.isArray(state.loyalty) ? state.loyalty : [];
  const passportRow = passport
    ? row("🛂 Паспорт", passportLine(passport), "/passport")
    : row("🛂 Добавить паспорт", "При добавлении коротко спросим согласие на хранение", "/passport", "ut-hint");
  const payRow = payments.length
    ? row("💳 Мои способы оплаты", paymentSummary(payments), "/pay")
    : row("💳 Добавить способы оплаты", "При добавлении коротко спросим согласие на хранение", "/pay", "ut-hint");
  const loyaltyRow = loyalty.length
    ? row("✈️ Кошелёк миль", `${esc(cardsWord(loyalty.length))} · карты миль авиакомпаний`, "/loyalty")
    : row("✈️ Добавить карту миль авиакомпании", "При добавлении коротко спросим согласие на хранение", "/loyalty", "ut-hint");
  return `${headerBar("Профиль", false)}
    <div data-slot="profile">
      <button type="button" class="ut-replay" data-shell="stories-open">Посмотреть возможности</button>
      ${passportRow}
      ${payRow}
      ${row("🧳 Мои поездки", tripsDetail(state), "/trips", tripsDetail(state) === "Оставить отзыв о памятке" ? "ut-linkish-text" : "")}
      ${loyaltyRow}
      ${(!passport && !payments.length && !loyalty.length)
        ? row("🏆 Достижения", "Отзывы и находки — когда захотите. Часть наград пока недоступна без данных профиля", "/achievements", "ut-hint")
        : row("🏆 Достижения", "Отзывы и находки — когда захотите", "/achievements")}
      ${setGroup("Приложение", setRow({
        icon: "⚙️",
        title: "Настройки",
        detail: "Язык, валюта, тема, уведомления",
        path: "/settings",
      }))}
      ${setGroup("Поддержка", `${setRow({
        icon: "✍️",
        title: "Написать в поддержку",
        detail: "Новое обращение без лишних шагов",
        path: "/support/new",
      })}${setRow({
        icon: "💬",
        title: "Мои обращения",
        detail: "Переписка с поддержкой",
        path: "/support",
        badge: unreadBadge(state.supportUnread),
      })}`)}
    </div>`;
}

function supportStatusLabel(status) {
  if (status === "waiting_user") return "Есть ответ";
  if (status === "closed") return "Решено";
  return "Открыто";
}

function renderSupportList(state) {
  const tickets = Array.isArray(state.supportTickets) ? state.supportTickets : [];
  const body = tickets.length
    ? tickets.map((ticket) => {
      const preview = ticket.preview || ticket.screen || "Обращение";
      const title = ticket.label || ticket.title || "Обращение";
      return `<button type="button" class="ut-row ut-support-item" data-shell="route" data-path="/support/${esc(ticket.id)}">
        <span class="ut-support-item-copy">
          <span class="ut-row-title">${esc(title)}</span>
          <span class="ut-row-text">${esc(preview)}</span>
        </span>
        <span class="ut-support-badge">${esc(supportStatusLabel(ticket.status))}</span>
      </button>`;
    }).join("")
    : `<p class="ut-muted ut-pad">Пока нет обращений. Нажмите «?» или «Написать в поддержку» в профиле.</p>`;
  const error = state.supportError ? `<p class="ut-hint">${esc(state.supportError)}</p>` : "";
  return `${headerBar("Мои обращения", true)}
    <div data-slot="support-list">
      ${error}
      ${body}
    </div>`;
}

function supportDateParts(value) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat("ru-RU", {
    timeZone: "Europe/Moscow",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const pick = (type) => (parts.find((item) => item.type === type) || {}).value || "";
  return {
    day: pick("day"),
    month: pick("month"),
    year: pick("year"),
    hour: pick("hour"),
    minute: pick("minute"),
    key: `${pick("year")}-${pick("month")}-${pick("day")}`,
  };
}

export function formatSupportWhen(value) {
  const parts = supportDateParts(value);
  if (!parts) return "";
  return `${parts.day}.${parts.month}.${parts.year}, ${parts.hour}:${parts.minute}`;
}

export function formatSupportClock(value) {
  const parts = supportDateParts(value);
  if (!parts) return "";
  return `${parts.hour}:${parts.minute}`;
}

export function formatSupportDayLabel(value, now = new Date()) {
  const parts = supportDateParts(value);
  if (!parts) return "";
  const today = supportDateParts(now);
  if (today && parts.key === today.key) return "Сегодня";
  const yesterday = supportDateParts(new Date(now.getTime() - 24 * 60 * 60 * 1000));
  if (yesterday && parts.key === yesterday.key) return "Вчера";
  const monthName = MONTHS[Number(parts.month) - 1] || "";
  if (today && parts.year === today.year) return `${Number(parts.day)} ${monthName}`.trim();
  return `${Number(parts.day)} ${monthName} ${parts.year}`.trim();
}

function supportHasAttachment(item) {
  return Boolean(item && (item.has_screenshot || item.has_attachment || item.mime_type));
}

function supportIsPdf(item) {
  return String(item && item.mime_type || "").toLowerCase() === "application/pdf";
}

function supportWithinTwoMinutes(left, right) {
  const a = new Date(left).getTime();
  const b = new Date(right).getTime();
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
  return Math.abs(b - a) <= 2 * 60 * 1000;
}

export function groupSupportMessages(messages) {
  const groups = [];
  for (const item of Array.isArray(messages) ? messages : []) {
    const last = groups[groups.length - 1];
    const prev = last && last.items[last.items.length - 1];
    const sameSender = last && last.sender === item.sender;
    const bothAttach = prev && supportHasAttachment(prev) && supportHasAttachment(item);
    const noText = prev && !String(prev.text || "").trim() && !String(item.text || "").trim();
    const closeInTime = prev && supportWithinTwoMinutes(prev.created_at, item.created_at);
    if (sameSender && bothAttach && (noText || closeInTime) && last.items.length < 4) {
      last.items.push(item);
    } else {
      groups.push({ sender: item.sender, items: [item] });
    }
  }
  return groups;
}

function renderSupportAttachment(item, compact) {
  if (!supportHasAttachment(item)) return "";
  if (supportIsPdf(item)) {
    const name = item.file_name || item.name || "PDF-документ";
    return `<button type="button" class="ut-support-pdf" data-shell="support-pdf-download" data-support-media="${esc(item.id)}">
      <span class="ut-support-pdf-ico" aria-hidden="true">PDF</span>
      <span class="ut-support-pdf-copy">
        <span class="ut-support-pdf-name">${esc(name)}</span>
        <span class="ut-support-pdf-meta">Скачать</span>
      </span>
    </button>`;
  }
  const cls = compact ? "ut-support-msg-shot is-album" : "ut-support-msg-shot";
  return `<img class="${cls}" data-support-media="${esc(item.id)}" data-shell="support-lightbox-open" alt="Скриншот">`;
}

function supportFileList(state, listKey, oneKey) {
  if (Array.isArray(state[listKey]) && state[listKey].length) return state[listKey];
  if (state[oneKey] && state[oneKey].name) return [state[oneKey]];
  return [];
}

function renderSupportChipPreview(files, removeAction) {
  if (!files.length) return "";
  const chips = files.map((shot, index) => {
    const thumb = shot.dataUrl && String(shot.type || "").startsWith("image/")
      ? `<img class="ut-support-thumb" src="${esc(shot.dataUrl)}" alt="">`
      : `<span class="ut-support-thumb" aria-hidden="true"></span>`;
    return `<div class="ut-support-chip">
      ${thumb}
      <span class="ut-support-chip-name">${esc(shot.name)}</span>
      <button type="button" class="ut-support-chip-x" data-shell="${esc(removeAction)}" data-index="${index}" aria-label="Убрать файл">Убрать</button>
    </div>`;
  }).join("");
  return `<div class="ut-support-preview">${chips}</div>`;
}

function renderSupportReplyPreview(files) {
  return renderSupportChipPreview(files, "support-reply-shot-remove");
}

function renderSupportThread(state) {
  const ticket = state.supportThread && state.supportThread.ticket ? state.supportThread.ticket : null;
  const messages = state.supportThread && Array.isArray(state.supportThread.messages) ? state.supportThread.messages : [];
  const title = (ticket && (ticket.label || ticket.title)) || "Обращение";
  if (state.supportThreadError) {
    return `${headerBar("Обращение", true)}<p class="ut-hint">${esc(state.supportThreadError)}</p>`;
  }
  if (!ticket) {
    return `${headerBar("Обращение", true)}<p class="ut-muted ut-pad">Загружаем переписку…</p>`;
  }
  let lastDay = "";
  const feed = groupSupportMessages(messages).map((group) => {
    const mine = group.sender === "user";
    const last = group.items[group.items.length - 1] || {};
    const day = formatSupportDayLabel(last.created_at);
    const dayKey = (supportDateParts(last.created_at) || {}).key || "";
    const separator = day && dayKey !== lastDay
      ? `<p class="ut-support-day"><span>${esc(day)}</span></p>`
      : "";
    if (dayKey) lastDay = dayKey;
    const clock = formatSupportClock(last.created_at);
    const texts = group.items.map((item) => item.text).filter((text) => String(text || "").trim());
    const album = group.items.length > 1;
    const shots = group.items.map((item) => renderSupportAttachment(item, album && !supportIsPdf(item))).join("");
    const shotWrap = album && shots
      ? `<div class="ut-support-album">${shots}</div>`
      : shots;
    return `${separator}<article class="ut-support-msg${mine ? " is-mine" : ""}">
      ${texts.map((text) => `<p class="ut-support-msg-text">${esc(text)}</p>`).join("")}
      ${shotWrap}
      ${clock ? `<span class="ut-support-msg-when">${esc(clock)}</span>` : ""}
    </article>`;
  }).join("");
  const closed = ticket.status === "closed";
  const draft = typeof state.supportReplyDraft === "string" ? state.supportReplyDraft : "";
  const files = supportFileList(state, "supportReplyShots", "supportReplyShot");
  const composer = closed
    ? `<div class="ut-support-composer ut-support-closed">
        <p class="ut-note">Обращение закрыто.</p>
        <button type="button" class="ut-support-reopen" data-shell="support-reopen">Возобновить обращение</button>
      </div>`
    : `<div class="ut-support-composer">
        ${renderSupportReplyPreview(files)}
        <div class="ut-support-bar">
          <label class="ut-support-plus" aria-label="Прикрепить файл">+
            <input type="file" accept="image/*,application/pdf" multiple data-shell-field="support-reply-shot"${files.length >= 4 ? " disabled" : ""}>
          </label>
          <textarea id="ut-support-reply" class="ut-support-input" maxlength="2000" rows="1" data-shell-field="support-reply" placeholder="Сообщение">${esc(draft)}</textarea>
          <button type="button" class="ut-support-send" data-shell="support-reply-send" aria-label="Отправить"${state.supportReplyBusy ? ` aria-disabled="true"` : ""}>${state.supportReplyBusy ? "…" : "➤"}</button>
        </div>
        <button type="button" class="ut-support-resolve" data-shell="support-resolve">Вопрос решён</button>
      </div>`;
  return `${headerBar(title, true)}
    <div data-slot="support-thread" class="ut-support-thread">
      <p class="ut-support-badge">${esc(supportStatusLabel(ticket.status))}</p>
      <div class="ut-support-feed" data-support-feed>${feed || `<p class="ut-muted">Сообщений пока нет.</p>`}</div>
      ${composer}
    </div>`;
}

function renderSupportNew(state) {
  const draft = typeof state.supportDraft === "string" ? state.supportDraft : "";
  const files = supportFileList(state, "supportShots", "supportShot");
  const inbox = `<button type="button" class="ut-linkish ut-support-inbox" data-shell="route" data-path="/support">Мои обращения</button>`;
  const preview = renderSupportChipPreview(files, "support-shot-remove");
  return `${headerBar("Поддержка", true, inbox)}
    <div data-slot="support-new" class="ut-support-thread">
      <div class="ut-support-feed" data-support-feed>
        <div class="ut-support-empty">
          <p class="ut-muted">Напишите, что случилось. Обращение появится после первого сообщения.</p>
          <p class="ut-hint">Не пишите паспортные данные, номера карт и коды</p>
        </div>
      </div>
      <div class="ut-support-composer">
        ${preview}
        <div class="ut-support-bar">
          <label class="ut-support-plus" aria-label="Прикрепить файл">+
            <input type="file" accept="image/*,application/pdf" multiple data-shell-field="support-shot"${files.length >= 4 ? " disabled" : ""}>
          </label>
          <textarea id="ut-support-text" class="ut-support-input" maxlength="2000" rows="1" data-shell-field="support-text" placeholder="Сообщение">${esc(draft)}</textarea>
          <button type="button" class="ut-support-send" data-shell="support-send" aria-label="Отправить"${state.supportBusy ? ` aria-disabled="true"` : ""}>${state.supportBusy ? "…" : "➤"}</button>
        </div>
      </div>
    </div>`;
}

function notifySwitch(title, detail, on, action, id) {
  const pressed = ` aria-pressed="${on ? "true" : "false"}"`;
  const extra = id ? ` data-id="${esc(id)}"` : "";
  return `<button type="button" class="ut-row" data-shell="${esc(action)}"${extra}${pressed}>
      <span><span class="ut-row-title">${title}</span>${detail ? `<span class="ut-row-text">${detail}</span>` : ""}</span>
      <span class="ut-switch${on ? " is-on" : ""}" aria-hidden="true"></span>
    </button>`;
}

function renderNotifications(state) {
  const prefs = notificationPrefsFromSettings(state.settings);
  const masterOn = Boolean(prefs.enabled);
  const types = NOTIFICATION_TYPES.map((item) => notifySwitch(
    esc(item.title),
    esc(item.detail),
    Boolean(prefs.types[item.id]),
    "notify-type",
    item.id,
  )).join("");
  return `${headerBar("Уведомления", true)}
    <div data-slot="notifications">
      ${notifySwitch("Уведомления в боте Telegram", masterOn ? "Включены" : "Выключены", masterOn, "notify-master")}
      <p class="ut-note">Канал</p>
      <div class="ut-row">
        <span><span class="ut-row-title">${esc(NOTIFICATION_CHANNEL_LABEL)}</span><span class="ut-row-text">Сообщения приходят в этот чат</span></span>
      </div>
      <p class="ut-note">О чём сообщать</p>
      ${types}
    </div>`;
}

function renderSettings(state) {
  const consent = formatDotDate(state.settings.consentAt);
  const status = consent ? `Согласие дано ${esc(consent)}` : "Согласие ещё не дано";
  const notifyText = notificationSummary(notificationPrefsFromSettings(state.settings));
  const theme = themeLabel(state.settings.theme);
  return `${headerBar("Настройки", true)}
    <div data-slot="settings">
      ${setGroup("Приложение", `
        ${setRow({ icon: "🌐", title: "Язык", detail: esc(state.settings.language), action: "setting", key: "language" })}
        ${setRow({ icon: "💱", title: "Валюта подсказок", detail: esc(state.settings.currency), action: "setting", key: "currency" })}
        <button type="button" class="ut-set-row" data-shell="theme-open" data-slot="theme-set">
          <span class="ut-set-ico" aria-hidden="true">🎨</span>
          <span class="ut-set-copy">
            <span class="ut-set-title">Тема</span>
            <span class="ut-set-detail">${esc(theme)}</span>
          </span>
          <span class="ut-chev" aria-hidden="true">›</span>
        </button>
        ${setRow({ icon: "🔔", title: "Уведомления", detail: esc(notifyText), path: "/settings/notifications" })}
      `)}
      ${setGroup("Дополнительно", setRow({
        icon: "📄",
        title: "Отправлено в чат",
        detail: chatDetail(state),
        path: "/chat",
      }))}
      <section class="ut-privacy">
        <p class="ut-row-text">${status}</p>
        <button type="button" class="ut-privacy-btn" data-shell="revoke">Отозвать согласие</button>
        <p class="ut-hint">Отзыв остановит хранение и использование паспорта, способов оплаты и номеров программ. Поездки и памятки останутся. «Удалить мои данные» стирает записи на этом устройстве. Данные в боте удаляет команда /delete_me.</p>
        <button type="button" class="ut-privacy-btn ut-danger" data-shell="delete">🗑 Удалить мои данные</button>
      </section>
    </div>`;
}

function renderFrame(title, slot, text) {
  return `${headerBar(title, true)}
    <section class="ut-slot" data-slot="${esc(slot)}"><p class="ut-lead">${text}</p></section>`;
}

function memoSectionLabels(sections) {
  return (sections || []).map((id) => {
    const row = SAVE_SECTIONS.find((item) => item.id === id);
    return row ? row.label : "";
  }).filter(Boolean);
}

function renderTrips(state) {
  const items = (state.trips || []).map((trip) => {
    const memos = (trip.memos || []).map((memo) => {
      const labels = memoSectionLabels(memo.sections);
      return `<span class="ut-memo-line">Памятка · ${esc(labels.join(", ") || "разделы")} · ${esc(memo.created || "")}</span>`;
    }).join("");
    return `<button type="button" class="ut-row" data-shell="route" data-path="/trip">
      <span><span class="ut-row-title">${esc(trip.origin || "Москва")} → ${esc(trip.destination)}</span>
      <span class="ut-row-text">${esc(formatStay(trip.depart, trip.ret))}</span>${memos}</span>
      <span class="ut-chev" aria-hidden="true">›</span>
    </button>`;
  }).join("");
  const body = items || `<p class="ut-lead">Пока нет сохранённых поездок. Добавьте направление в разделе «Поездка».</p>`;
  const feedback = latestMemo(state)
    ? `<button type="button" class="ut-linkish ut-memo-feedback" data-shell="memo-feedback">Оставить отзыв о памятке</button>`
    : "";
  return `${headerBar("Мои поездки", true)}<div data-slot="trips">${body}${feedback}</div>`;
}

function renderChat(state) {
  const lines = [];
  for (const trip of state.trips || []) {
    for (const memo of trip.memos || []) {
      const where = memo.delivered ? "отправлено в чат" : "файл на устройстве";
      lines.push(`<p class="ut-memo-line">${esc(memo.title || tripTitleSafe(trip))} · ${esc(memo.created || "")} · ${where}</p>`);
    }
  }
  const body = lines.length
    ? lines.join("")
    : "Памяток пока нет. Сохраните разделы поездки — файл можно скачать и, если открыто из Telegram, отправить в чат.";
  return `${headerBar("Отправлено в чат", true)}<section class="ut-slot" data-slot="chat">${body}</section>`;
}

function tripTitleSafe(trip) {
  return `${trip.origin || "Москва"} → ${trip.destination || ""}`;
}

function fieldError(errors, key) {
  return errors && errors[key] ? `<p class="ut-err">${esc(errors[key])}</p>` : "";
}

function badClass(errors, key) {
  return errors && errors[key] ? " is-bad" : "";
}

function passportFormState(state) {
  if (state.passportDraft) return { consent: false, errors: {}, citizenshipOther: "", ...state.passportDraft };
  const saved = state.passport || {};
  const choice = citizenshipChoice(saved.citizenship || "РФ");
  return {
    citizenship: choice.choice,
    citizenshipOther: choice.other,
    given: saved.given || "",
    surname: saved.surname || "",
    number: saved.number || "",
    expires: saved.expires || "",
    consent: false,
    errors: {},
  };
}

function loyaltyFormState(state) {
  const passport = state.passport || {};
  if (state.loyaltyDraft) {
    return {
      programId: "",
      custom: "",
      number: "",
      title: "",
      given: passport.given || "",
      surname: passport.surname || "",
      note: "",
      consent: false,
      errors: {},
      ...state.loyaltyDraft,
    };
  }
  return {
    programId: "",
    custom: "",
    number: "",
    title: "",
    given: passport.given || "",
    surname: passport.surname || "",
    note: "",
    consent: false,
    errors: {},
  };
}

const COPY_ICON = `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><rect x="5.25" y="1.75" width="8" height="8" rx="1.4" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="2.75" y="5.25" width="8" height="8" rx="1.4" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>`;

function copyIconButton(attrs) {
  return `<button type="button" class="ut-copy-btn" ${attrs} aria-label="Скопировать">${COPY_ICON}</button>`;
}

function renderPassport(state) {
  const values = passportFormState(state);
  const errors = values.errors || {};
  const options = CITIZENSHIPS.concat("Другое").map((item) => (
    `<option value="${esc(item)}"${values.citizenship === item ? " selected" : ""}>${esc(item)}</option>`
  )).join("");
  const other = values.citizenship === "Другое"
    ? `<label>Какое гражданство<input name="citizenshipOther" maxlength="40" autocomplete="off" value="${esc(values.citizenshipOther || "")}" class="${badClass(errors, "citizenship").trim()}"></label>${fieldError(errors, "citizenship")}`
    : `<input type="hidden" name="citizenshipOther" value="">`;
  const trip = activeTrip(state);
  const fit = !errors.expires && values.expires && trip
    ? passportFit(values.expires, trip.ret, trip.destination, formatStay(trip.depart, trip.ret))
    : null;
  const fitHtml = fit
    ? `<p class="${fit.ok ? "ut-status-ok" : "ut-warnbox"}">${esc(fit.text)}</p>`
    : "";
  const consent = state.settings && state.settings.consentAt
    ? ""
    : `<label class="ut-check"><input type="checkbox" name="consent"${values.consent ? " checked" : ""}><span>Соглашаюсь хранить эти сведения только на этом устройстве. На сервер их не отправляем.</span></label>${fieldError(errors, "consent")}`;
  const clear = state.passport
    ? `<button type="button" class="ut-flight-del ut-clear" data-shell="passport-clear">Удалить данные паспорта</button>`
    : "";
  return `${headerBar("Загранпаспорт", true)}
    <p class="ut-lead">Хранится только на этом устройстве и в Telegram. На сервер не отправляем.</p>
    <form class="ut-form" data-shell-form="passport" data-slot="passport">
      <label>Гражданство<select name="citizenship">${options}</select></label>
      ${other}
      <label>Действителен до<input name="expires" type="date" autocomplete="off" value="${esc(values.expires || "")}" class="${badClass(errors, "expires").trim()}"></label>
      ${fieldError(errors, "expires")}
      ${fitHtml}
      <label>Имя
        <span class="ut-copy-wrap"><input name="given" data-shell-field="latin" maxlength="40" autocomplete="off" spellcheck="false" inputmode="latin" lang="en" aria-label="Имя латиницей" value="${esc(values.given || "")}" class="${badClass(errors, "given").trim()}">${copyIconButton('data-shell="copy-field" data-copy-from="given"')}</span></label>
      ${fieldError(errors, "given")}
      <label>Фамилия
        <span class="ut-copy-wrap"><input name="surname" data-shell-field="latin" maxlength="40" autocomplete="off" spellcheck="false" inputmode="latin" lang="en" aria-label="Фамилия латиницей" value="${esc(values.surname || "")}" class="${badClass(errors, "surname").trim()}">${copyIconButton('data-shell="copy-field" data-copy-from="surname"')}</span></label>
      ${fieldError(errors, "surname")}
      <p class="ut-hintline">Как в загранпаспорте — подставим в карты лояльности. Только латиница.</p>
      <label>Серия и номер
        <span class="ut-copy-wrap"><input name="number" maxlength="24" autocomplete="off" placeholder="Необязательно" value="${esc(values.number || "")}" class="${badClass(errors, "number").trim()}">${copyIconButton('data-shell="copy-field" data-copy-from="number"')}</span></label>
      ${fieldError(errors, "number")}
      <p class="ut-hintline">Необязательно. На профиле номер не показываем.</p>
      ${consent}
      <button type="submit" class="ut-primary">Сохранить</button>
    </form>
    ${clear}`;
}

function cardColor(card) {
  const known = programById(card.programId);
  return known && /^#[0-9A-Fa-f]{6}$/.test(known.color) ? known.color : "#3A4A68";
}

function cardMark(card) {
  const known = programById(card.programId);
  if (known) return renderAirlineMark(known.iata, known.color);
  return renderAirlineMark("", cardColor(card));
}

function renderWallet(state) {
  const cards = Array.isArray(state.loyalty) ? state.loyalty : [];
  const openId = !state.loyaltyOpenId || state.loyaltyOpenId === "none" ? "" : state.loyaltyOpenId;
  const items = cards.map((card) => walletCard(state, card, card.id === openId)).join("");
  const empty = cards.length
    ? ""
    : `<p class="ut-lead">Пока нет карт. Добавьте карту миль авиакомпании — номер останется только на этом устройстве.</p>`;
  return `${headerBar("Кошелёк миль", true)}
    <p class="ut-wallet-hint">Одна карта на альянс: мили партнёров на неё. <button type="button" class="ut-inline-link" data-shell="route" data-path="/guide/airlines">Что такое альянс</button></p>
    <div data-slot="loyalty">${empty}<div class="ut-wstack">${items}</div></div>
    <button type="button" class="ut-primary ut-save" data-shell="route" data-path="/loyalty/add">Добавить карту миль авиакомпании</button>
    <p class="ut-lead">Доплаты на сайте авиакомпании могут требовать зарубежную карту — проверьте заранее.</p>`;
}

function walletCard(state, card, open) {
  const mask = maskCard(card.number);
  const full = bookingName(card.given, card.surname, state.settings && state.settings.nameOrder);
  const names = full
    ? `<div class="ut-book">
        <p class="ut-book-title">Имя для бронирования</p>
        <p class="ut-copy-line"><span>Имя: ${esc(card.given || "")}</span>${copyIconButton(`data-shell="copy-name" data-id="${esc(card.id)}" data-part="given"`)}</p>
        <p class="ut-copy-line"><span>Фамилия: ${esc(card.surname || "")}</span>${copyIconButton(`data-shell="copy-name" data-id="${esc(card.id)}" data-part="surname"`)}</p>
        <p class="ut-copy-line"><span>Полностью: ${esc(full)}</span><span><button type="button" class="ut-wcard-action" data-shell="name-order">Сменить порядок</button> ${copyIconButton(`data-shell="copy-name" data-id="${esc(card.id)}" data-part="full"`)}</span></p>
      </div>`
    : "";
  const warn = cardLooksTypical(card.number)
    ? ""
    : `<div class="ut-warnbox">Проверьте номер: обычно в нём от 8 до 16 цифр <button type="button" class="ut-inline-link" data-shell="loyalty-edit" data-id="${esc(card.id)}">Изменить</button></div>`;
  const note = card.note ? `<p class="ut-card-note">${esc(card.note)}</p>` : "";
  const body = open
    ? `<div class="ut-wcard-body">
        <p class="ut-full-number"><span>${esc(card.number || "")}</span>${copyIconButton(`data-shell="copy-card" data-id="${esc(card.id)}"`)}</p>
        ${names}
        ${note}
        ${warn}
        <div class="ut-wactions">
          <button type="button" class="ut-ghost" data-shell="loyalty-edit" data-id="${esc(card.id)}">Изменить</button>
          <button type="button" class="ut-flight-del" data-shell="loyalty-delete" data-id="${esc(card.id)}">Удалить</button>
        </div>
      </div>`
    : "";
  const peek = open ? "" : `<span class="ut-peek">${esc(mask)}</span>`;
  return `<article class="ut-wcard${open ? " is-open" : ""}" style="--ut-card:${cardColor(card)}">
    <button type="button" class="ut-wcard-toggle" data-shell="loyalty-open" data-id="${esc(card.id)}" aria-expanded="${open ? "true" : "false"}">
      ${cardMark(card)}
      <span class="ut-wcard-copy"><b>${esc(card.title || programLabel(card.program) || "Программа")}</b><span class="ut-al">${esc(allianceLabel(card.allianceId))}</span></span>
      ${peek}
      <span class="ut-wchev" aria-hidden="true">${open ? "⌃" : "⌄"}</span>
    </button>
    ${body}
  </article>`;
}

function renderLoyaltyAdd(state) {
  const values = loyaltyFormState(state);
  const errors = values.errors || {};
  const editing = Boolean(state.editingId);
  const options = [`<option value=""${values.programId ? "" : " selected"}>Выберите программу</option>`]
    .concat(LOYALTY_PROGRAMS.map((item) => (
      `<option value="${esc(item.id)}"${values.programId === item.id ? " selected" : ""}>${esc(programLabel(item.program))} · ${esc(item.airline)}</option>`
    )))
    .concat(`<option value="custom"${values.programId === "custom" ? " selected" : ""}>Своя программа</option>`)
    .join("");
  const custom = values.programId === "custom"
    ? `<label>Название своей программы <span class="ut-req">*</span><input name="custom" maxlength="60" autocomplete="off" value="${esc(values.custom || "")}" class="${badClass(errors, "custom").trim()}"></label>${fieldError(errors, "custom")}`
    : `<input type="hidden" name="custom" value="">`;
  const passport = state.passport || {};
  const fromPassport = (passport.given || passport.surname) && values.given === (passport.given || "") && values.surname === (passport.surname || "");
  const from = fromPassport ? `<p class="ut-mini">Подставлено из паспорта</p>` : "";
  const consent = state.settings && state.settings.consentAt
    ? ""
    : `<label class="ut-check"><input type="checkbox" name="consent"${values.consent ? " checked" : ""}><span>Соглашаюсь хранить номер карты только на этом устройстве. На сервер его не отправляем.</span></label>${fieldError(errors, "consent")}`;
  return `${headerBar(editing ? "Изменить программу" : "Добавить программу", true)}
    <form class="ut-form" data-shell-form="loyalty-add" data-slot="loyalty-add">
      <label>Программа <span class="ut-req">*</span><select name="programId" class="${badClass(errors, "program").trim()}">${options}</select></label>
      ${fieldError(errors, "program")}
      ${custom}
      <label>Номер карты <span class="ut-req">*</span><input name="number" maxlength="24" autocomplete="off" inputmode="text" placeholder="Введите номер полностью" value="${esc(values.number || "")}" class="${badClass(errors, "number").trim()}"></label>
      ${fieldError(errors, "number")}
      <p class="ut-hintline">Обязательное поле. Номер хранится целиком только у вас, чтобы его можно было скопировать.</p>
      <label>Название карты<input name="title" maxlength="40" autocomplete="off" placeholder="Если пусто — возьмём название программы" value="${esc(values.title || "")}"></label>
      <label>Статус или заметка<input name="note" maxlength="80" autocomplete="off" placeholder="Необязательно" value="${esc(values.note || "")}"></label>
      <div class="ut-cols">
        <label>Имя<input name="given" data-shell-field="latin" maxlength="40" autocomplete="off" spellcheck="false" inputmode="latin" lang="en" aria-label="Имя латиницей" value="${esc(values.given || "")}" class="${badClass(errors, "given").trim()}"></label>
        <label>Фамилия<input name="surname" data-shell-field="latin" maxlength="40" autocomplete="off" spellcheck="false" inputmode="latin" lang="en" aria-label="Фамилия латиницей" value="${esc(values.surname || "")}" class="${badClass(errors, "surname").trim()}"></label>
      </div>
      ${fieldError(errors, "given")}${fieldError(errors, "surname")}
      ${from}
      <p class="ut-hintline">Должно совпадать с именем в программе и в билете. Только латиница, как в загранпаспорте.</p>
      ${consent}
      <button type="submit" class="ut-primary">${editing ? "Сохранить" : "Добавить"}</button>
    </form>`;
}

function loyaltyOpen(item, inner) {
  return `<button type="button" class="ut-ref-row ut-ref-open" data-shell="route" data-path="/guide/airlines/${esc(item.id)}" data-airline="${esc(item.id)}">${inner}</button>`;
}

function loyaltyHead(item) {
  const mark = renderAirlineMark(item.iata, item.color);
  const fact = programFact(item);
  const label = lineCheckLabel(fact);
  if (!label) {
    return `${mark}<span class="ut-ref-copy"><b>${esc(item.airline)}</b><span>мало данных</span></span>`;
  }
  const zone = factDot(fact);
  const meaning = zone === "green" ? "официальный источник" : "неофициальный источник";
  return `${mark}<span class="ut-ref-copy"><b>${esc(item.airline)} <i class="ut-dot ut-dot-${zone}" title="${meaning}"></i></b><span>${esc(programLabel(item.program))}</span></span>`;
}

function loyaltySourceLine(item) {
  const fact = programFact(item);
  const label = lineCheckLabel(fact);
  if (!label || !fact.sourceUrl) return "";
  return `<p><a href="${esc(fact.sourceUrl)}" data-shell="source-link" data-url="${esc(fact.sourceUrl)}">Сайт программы</a></p><p>Правила начисления — на сайте программы.</p>`;
}

function renderLoyaltyRef(state) {
  const query = state.query || "";
  const alliance = state.alliance || "";
  const chips = [
    ["star", "Star Alliance"],
    ["sky", "SkyTeam"],
    ["one", "oneworld"],
    ["out", "Вне альянсов"],
  ].map(([id, label]) => {
    const on = alliance === id;
    return `<button type="button" class="ut-chip${on ? " is-on" : ""}" data-shell="alliance" data-id="${id}" aria-pressed="${on ? "true" : "false"}">${label}</button>`;
  }).join("");
  const hits = filterLoyalty(query, alliance);
  const notices = renderAirlineNotices(query, alliance);
  let body = "";
  if (query.trim()) {
    body = hits.length
      ? hits.map((item) => {
        const claim = loyaltySourceLine(item) || `<p>Правила начисления — на сайте программы.</p>`;
        const alliance = lineCheckLabel(programFact(item))
          ? `<span class="ut-tag">${esc(allianceLabel(item.allianceId))}</span>`
          : "";
        return `<article class="ut-result">${loyaltyOpen(item, `${loyaltyHead(item)}${alliance}`)}${claim}${renderSanctionBadge(item)}</article>`;
      }).join("")
      : (notices ? "" : `<p class="ut-lead">Ничего не нашли. Проверьте название авиакомпании, программы или альянса.</p>`);
    body += notices;
  } else {
    body = ["star", "sky", "one", "out"].map((id) => {
      if (alliance && alliance !== id) return "";
      const items = filterLoyalty("", id);
      if (!items.length) return "";
      return `<h2 class="ut-group">${esc(allianceLabel(id))}</h2><div class="ut-ref-list">${items.map((item) => `<div class="ut-ref-item">${loyaltyOpen(item, loyaltyHead(item))}${renderSanctionBadge(item)}</div>`).join("")}</div>`;
    }).join("") + notices;
  }
  return `${headerBar("Авиакомпании и мили", true)}
    ${searchField("Авиакомпания или программа", query)}
    <div class="ut-chips">${chips}</div>
    <details class="ut-fold">
      <summary><span>Что такое альянс</span><span class="ut-twist" aria-hidden="true"></span></summary>
      <p class="ut-lead">Альянс — договорённость авиакомпаний о совместных полётах и милях. Правила начисления — на сайте программы.</p>
    </details>
    <p class="ut-lead">Откройте авиакомпанию: бонусы, стоповеры и программа лояльности на одной странице.</p>
    <p class="ut-date">Программа и альянс показаны только вместе со ссылкой и датой сверки. Иначе — мало данных.</p>
    <div data-slot="loyalty-ref">${body}</div>
    ${legendInfo()}`;
}

function renderAirline(state) {
  const model = airlineModel(state.route.slug);
  if (!model) {
    return `${headerBar("Авиакомпания", true)}
      <p class="ut-lead">Такой авиакомпании в справочнике нет.</p>`;
  }
  return `${headerBar(model.airline, true)}${renderAirlineBody(model)}`;
}

function renderScreen(state) {
  const name = state.route.name;
  if (name === "home") return renderHome(state);
  if (name === "trip") return renderTrip(state);
  if (name === "flight-add") return renderFlightAdd(state);
  if (name === "trip-edit") return renderTripEdit(state);
  if (name === "trip-checklist") return renderChecklist(state);
  if (name === "trip-pay") return renderTripPay(state);
  if (name === "trip-transport" || name === "trip-transport-section" || name === "trip-transport-transfer") {
    return renderTripTransport(state);
  }
  if (name === "country-transport" || name === "country-transport-section" || name === "country-transport-transfer") {
    return renderTransport(state);
  }
  if (name === "pay") return renderPay(state);
  if (name === "pay-add") return renderPayAdd(state);
  if (name === "pay-experience") return renderPayExperience(state);
  if (name === "country-pay") return renderCountryPay(state);
  if (name === "country-section") return renderCountrySection(state);
  if (name === "guide") return renderGuide(state);
  if (name === "country") return renderCountry(state);
  if (name === "profile") return renderProfile(state);
  if (name === "support") return renderSupportList(state);
  if (name === "support-new") return renderSupportNew(state);
  if (name === "support-thread") return renderSupportThread(state);
  if (name === "settings") return renderSettings(state);
  if (name === "settings-notifications") return renderNotifications(state);
  if (name === "trips") return renderTrips(state);
  if (name === "save") return renderSave(state);
  if (name === "passport") return renderPassport(state);
  if (name === "loyalty") return renderWallet(state);
  if (name === "loyalty-add") return renderLoyaltyAdd(state);
  if (name === "loyalty-ref") return renderLoyaltyRef(state);
  if (name === "airline") return renderAirline(state);
  if (name === "chat") return renderChat(state);
  if (name === "achievements") {
    return renderFrame("Достижения", "achievements", "Отзывы и находки появятся здесь, когда вы захотите их добавить.");
  }
  return renderHome(state);
}

function renderNav(state) {
  const buttons = NAV.map(([id, path, label, paths]) => {
    const on = state.route.tab === id;
    const badge = id === "profile" ? unreadBadge(state.supportUnread) : "";
    return `<button type="button" class="ut-nav-btn${on ? " is-on" : ""}" data-shell="route" data-path="${path}"${on ? ` aria-current="page"` : ""}>
      ${icon(paths)}<span>${label}</span>${badge}
    </button>`;
  }).join("");
  return `<nav class="ut-nav" aria-label="Разделы">${buttons}</nav>`;
}

function renderSupport(state) {
  if (state.sheet) return "";
  const name = state.route && state.route.name;
  if (name === "support-thread" || name === "support-new") return "";
  return `<button type="button" class="ut-support" data-shell="support" aria-label="Поддержка"><span class="ut-support-mark">?</span></button>`;
}

function renderSupportLightbox(state) {
  const src = typeof state.supportLightbox === "string" ? state.supportLightbox : "";
  if (!src) return "";
  return `<div class="ut-support-lightbox" data-shell="support-lightbox-close" role="dialog" aria-label="Скриншот">
    <button type="button" class="ut-support-lightbox-close" data-shell="support-lightbox-close">Закрыть</button>
    <img data-shell="support-lightbox-keep" data-support-lightbox-img src="${esc(src)}" alt="Скриншот">
  </div>`;
}

function renderSheet(state) {
  if (!state.sheet) return "";
  if (state.sheet === "memo-feedback") {
    const draft = typeof state.memoFeedbackDraft === "string" ? state.memoFeedbackDraft : "";
    return `<div class="ut-dim" data-shell="sheet-close"></div>
      <div class="ut-sheet" role="dialog" aria-labelledby="ut-sheet-title">
        <h2 id="ut-sheet-title">Отзыв о памятке</h2>
        <p>Что было полезно, а чего не хватило? Мы рассматриваем каждый отзыв, чтобы сделать памятку ещё удобнее.</p>
        <label class="ut-lab" for="ut-memo-feedback">Отзыв, по желанию</label>
        <textarea id="ut-memo-feedback" class="ut-field ut-memo-feedback-text" name="memo-feedback" maxlength="2000" rows="4" data-shell-field="memo-feedback" placeholder="Можно коротко описать, что пригодилось">${esc(draft)}</textarea>
        <p class="ut-hint">Не вводите персональные данные, реквизиты карт и номера документов.</p>
        <div class="ut-sheet-btns">
          <button type="button" class="ut-sheet-cancel" data-shell="sheet-close">Отмена</button>
          <button type="button" class="ut-sheet-ok" data-shell="memo-feedback-send">Отправить</button>
        </div>
      </div>`;
  }
  if (state.sheet === "theme") {
    const current = themeLabel(state.settings && state.settings.theme);
    return `<div class="ut-dim" data-shell="sheet-close"></div>
      <div class="ut-sheet" role="dialog" aria-labelledby="ut-sheet-title">
        <h2 id="ut-sheet-title">Тема оформления</h2>
        <p>Выберите оформление экрана. Тема сохраняется на этом устройстве.</p>
        <div class="ut-chips ut-theme-chips">${themeChoiceButtons(current)}</div>
        <div class="ut-sheet-btns"><button type="button" class="ut-sheet-ok" data-shell="sheet-close">Закрыть</button></div>
      </div>`;
  }
  if (state.sheet === "legend") {
    return `<div class="ut-dim" data-shell="sheet-close"></div>
      <div class="ut-sheet" role="dialog" aria-labelledby="ut-sheet-title">
        <h2 id="ut-sheet-title">Цветные точки</h2>
        <p><i class="ut-dot ut-dot-green" aria-hidden="true"></i> официальный источник</p>
        <p><i class="ut-dot ut-dot-yellow" aria-hidden="true"></i> неофициальный / наш замер / опыт путешественников</p>
        <p><i class="ut-dot ut-dot-red" aria-hidden="true"></i> риск</p>
        <div class="ut-sheet-btns"><button type="button" class="ut-sheet-ok" data-shell="sheet-close">Закрыть</button></div>
      </div>`;
  }
  if (state.sheet === "sos") {
    return `<div class="ut-dim" data-shell="sheet-close"></div>
      <div class="ut-sheet" role="dialog" aria-labelledby="ut-sheet-title">
        <h2 id="ut-sheet-title">Нужна помощь</h2>
        <p>Экстренные телефоны страны покажем в справочнике. Если помощь нужна сразу, обратитесь в местные службы.</p>
        <div class="ut-sheet-btns"><button type="button" class="ut-sheet-ok" data-shell="sheet-close">Закрыть</button></div>
      </div>`;
  }
  if (state.sheet === "story-doc") {
    const doc = STORY_DOCS[state.storyDoc] || STORY_DOCS.consent;
    return `<div class="ut-dim" data-shell="sheet-close"></div>
      <div class="ut-sheet" role="dialog" aria-labelledby="ut-sheet-title">
        <h2 id="ut-sheet-title">${esc(doc.title)}</h2>
        <p>${esc(doc.body)}</p>
        <div class="ut-sheet-btns"><button type="button" class="ut-sheet-ok" data-shell="sheet-close">Закрыть</button></div>
      </div>`;
  }
  if (state.sheet === "delete") {
    return `<div class="ut-dim" data-shell="sheet-close"></div>
      <div class="ut-sheet" role="dialog" aria-labelledby="ut-sheet-title">
        <h2 id="ut-sheet-title">Удалить данные с этого устройства?</h2>
        <p>Сотрём поездки, паспорт, способы оплаты, карты лояльности и настройки из хранилища на вашей стороне.</p>
        <div class="ut-sheet-btns">
          <button type="button" class="ut-sheet-cancel" data-shell="sheet-close">Отмена</button>
          <button type="button" class="ut-sheet-ok" data-shell="sheet-ok">Удалить</button>
        </div>
      </div>`;
  }
  return `<div class="ut-dim" data-shell="sheet-close"></div>
    <div class="ut-sheet" role="dialog" aria-labelledby="ut-sheet-title">
      <h2 id="ut-sheet-title">Отозвать согласие?</h2>
      <p>Остановим хранение и использование паспорта, способов оплаты и номеров программ. Поездки и памятки останутся. Согласие можно дать снова при добавлении этих данных.</p>
      <p class="ut-keep">Достижения и поездки сохранятся</p>
      <div class="ut-sheet-btns">
        <button type="button" class="ut-sheet-cancel" data-shell="sheet-close">Отмена</button>
        <button type="button" class="ut-sheet-ok" data-shell="sheet-ok">Отозвать</button>
      </div>
    </div>`;
}

export function renderShell(state) {
  const stories = renderStories(state);
  const covered = Number.isInteger(state.stories);
  const notice = state.notice ? `<p class="ut-notice" role="status">${esc(state.notice)}</p>` : "";
  const demoScreens = state.route.name === "home" || state.route.name === "trip";
  const demo = !covered && state.demoPreview && demoScreens ? renderDemo(state) : "";
  const main = covered ? "" : `<main class="ut-main">${renderScreen(state)}</main>`;
  const chatScreen = state.route && (state.route.name === "support-thread" || state.route.name === "support-new");
  return `<div class="ut-app" data-shell-screen="${esc(covered ? "stories" : state.route.name)}">
    <div class="ut-safe-top" aria-hidden="true"></div>
    <div class="ut-bubbles" aria-hidden="true"><span></span><span></span></div>
    ${demo}
    ${covered ? "" : notice}
    ${main}
    ${covered ? "" : renderSupport(state)}
    ${stories}
    ${renderSheet(state)}
    ${covered ? "" : renderSupportLightbox(state)}
    ${covered || chatScreen ? "" : renderNav(state)}
  </div>`;
}
