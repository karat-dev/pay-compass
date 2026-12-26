/** Transport screens. Layout follows the section mockups; checked lines come from the catalog. */

import { factDot, lineCheckLabel, shouldShowFact } from "./fact_stamp.js";
import { factsFor } from "./fact_scope.js";
import { gatheringCard, gatheringCountryCard } from "./gathering.js";
import { guideSlugFor } from "./trip_flow.js";
import {
  TRANSPORT_CATALOG,
  samplesLabel,
} from "./transport_catalog.js";
import { esc } from "./ui.js";
import { renderTimeline } from "./timeline.js";

const PLACE_GUIDES = {
  china: {
    country: "china",
    homeRegion: "mainland",
    airports: { PVG: "Пудун", SHA: "Хунцяо" },
    defaultAirport: "PVG",
    centerPlace: "Народная площадь",
    centerHint: "Ориентиры времени и стоимости до центра",
    pairLabel: "🔁 Пудун → Хунцяо",
    pairHint: "Между аэропортами · сколько закладывать",
    taxiNote: "DiDi · как заказать и чем платить",
    cardNote: "🎫 Транспортная карта · скидки по карте и QR",
    example: "shanghai",
    cities: [["beijing", "Пекин"], ["shanghai", "Шанхай"], ["guangzhou", "Гуанчжоу"]],
    cardCities: [["shanghai", "Шанхай"], ["beijing", "Пекин"]],
    aliases: [["пекин", "beijing"], ["beijing", "beijing"], ["шанхай", "shanghai"], ["shanghai", "shanghai"], ["гуанчжоу", "guangzhou"], ["guangzhou", "guangzhou"]],
  },
  turkey: {
    country: "turkey",
    homeRegion: "",
    airports: { IST: "Стамбул", SAW: "Сабиха Гёкчен" },
    defaultAirport: "IST",
    centerPlace: "Таксим",
    centerHint: "Ориентиры времени до центра",
    pairLabel: "🔁 Стамбул → Сабиха Гёкчен",
    pairHint: "Между аэропортами",
    taxiNote: "Как заказать и чем платить",
    cardNote: "🎫 Транспортная карта · как оплатить проезд",
    example: "istanbul",
    cities: [["istanbul", "Стамбул"], ["antalya", "Анталья"]],
    cardCities: [["istanbul", "Стамбул"], ["antalya", "Анталья"]],
    aliases: [["стамбул", "istanbul"], ["istanbul", "istanbul"], ["анталь", "antalya"], ["antalya", "antalya"]],
  },
  thailand: {
    country: "thailand",
    homeRegion: "",
    airports: { BKK: "Суварнабхуми", DMK: "Донмыанг", HKT: "Пхукет" },
    defaultAirport: "BKK",
    centerPlace: "Пхая Тхай",
    centerHint: "Ориентиры времени до центра",
    pairLabel: "🔁 Суварнабхуми → Донмыанг",
    pairHint: "Между аэропортами",
    taxiNote: "Как заказать и чем платить",
    cardNote: "🎫 Транспортная карта · как оплатить проезд",
    example: "bangkok",
    cities: [["bangkok", "Бангкок"], ["phuket", "Пхукет"]],
    cardCities: [["bangkok", "Бангкок"], ["phuket", "Пхукет"]],
    aliases: [["бангкок", "bangkok"], ["bangkok", "bangkok"], ["пхукет", "phuket"], ["phuket", "phuket"]],
  },
  uae: {
    country: "uae",
    homeRegion: "",
    airports: { DXB: "Дубай", DWC: "Аль-Мактум", AUH: "Заид" },
    defaultAirport: "DXB",
    centerPlace: "центр",
    centerHint: "Ориентиры времени до центра",
    pairLabel: "🔁 Дубай → Аль-Мактум",
    pairHint: "Между аэропортами",
    taxiNote: "Как заказать и чем платить",
    cardNote: "🎫 Транспортная карта · как оплатить проезд",
    example: "dubai",
    cities: [["dubai", "Дубай"], ["abudhabi", "Абу-Даби"], ["sharjah", "Шарджа"]],
    cardCities: [["dubai", "Дубай"], ["abudhabi", "Абу-Даби"]],
    aliases: [["дубай", "dubai"], ["dubai", "dubai"], ["абу-даби", "abudhabi"], ["abudhabi", "abudhabi"], ["шарджа", "sharjah"], ["sharjah", "sharjah"]],
  },
  georgia: {
    country: "georgia",
    homeRegion: "",
    airports: { TBS: "Тбилиси" },
    defaultAirport: "TBS",
    centerPlace: "центр",
    centerHint: "Ориентиры времени до центра",
    pairLabel: "",
    pairHint: "",
    taxiNote: "Как заказать и чем платить",
    cardNote: "🎫 Транспортная карта · как оплатить проезд",
    example: "tbilisi",
    cities: [["tbilisi", "Тбилиси"], ["batumi", "Батуми"]],
    cardCities: [["tbilisi", "Тбилиси"], ["batumi", "Батуми"]],
    aliases: [["тбилиси", "tbilisi"], ["tbilisi", "tbilisi"], ["батуми", "batumi"], ["batumi", "batumi"]],
  },
  hong_kong: {
    country: "hong_kong",
    homeRegion: "",
    airports: { HKG: "Чек Лап Кок" },
    defaultAirport: "HKG",
    centerPlace: "Центральный",
    centerHint: "Ориентиры времени до центра",
    pairLabel: "",
    pairHint: "",
    taxiNote: "Как заказать и чем платить",
    cardNote: "🎫 Транспортная карта · как оплатить проезд",
    example: "hong_kong",
    cities: [["hong_kong", "Гонконг"]],
    cardCities: [["hong_kong", "Гонконг"]],
    aliases: [["гонконг", "hong_kong"], ["hong kong", "hong_kong"], ["hongkong", "hong_kong"]],
  },
};

const CITY_PROFILES = {
  shanghai: {
    airports: { PVG: "Пудун", SHA: "Хунцяо" },
    defaultAirport: "PVG",
    centerPlace: "Народная площадь",
    centerHint: "Ориентиры времени и стоимости до центра",
    pairLabel: "🔁 Пудун → Хунцяо",
    pairHint: "Между аэропортами · сколько закладывать",
    pairCodes: ["PVG", "SHA"],
  },
  beijing: {
    airports: { PEK: "PEK", PKX: "PKX" },
    defaultAirport: "PEK",
    centerPlace: "центр",
    centerHint: "Ориентиры времени и стоимости до центра",
    pairLabel: "",
    pairHint: "",
    pairCodes: [],
  },
  guangzhou: {
    airports: {},
    defaultAirport: "",
    centerPlace: "",
    centerHint: "",
    pairLabel: "",
    pairHint: "",
    pairCodes: [],
  },
  istanbul: {
    airports: { IST: "Стамбул", SAW: "Сабиха Гёкчен" },
    defaultAirport: "IST",
    centerPlace: "Таксим",
    centerHint: "Ориентиры времени до центра",
    pairLabel: "🔁 Стамбул → Сабиха Гёкчен",
    pairHint: "Между аэропортами",
    pairCodes: ["IST", "SAW"],
  },
  antalya: {
    airports: {},
    defaultAirport: "",
    centerPlace: "",
    centerHint: "",
    pairLabel: "",
    pairHint: "",
    pairCodes: [],
  },
  bangkok: {
    airports: { BKK: "Суварнабхуми", DMK: "Донмыанг" },
    defaultAirport: "BKK",
    centerPlace: "Пхая Тхай",
    centerHint: "Ориентиры времени до центра",
    pairLabel: "🔁 Суварнабхуми → Донмыанг",
    pairHint: "Между аэропортами",
    pairCodes: ["BKK", "DMK"],
  },
  phuket: {
    airports: { HKT: "Пхукет" },
    defaultAirport: "HKT",
    centerPlace: "центр",
    centerHint: "Ориентиры времени до центра",
    pairLabel: "",
    pairHint: "",
    pairCodes: [],
  },
  dubai: {
    airports: { DXB: "Дубай", DWC: "Аль-Мактум" },
    defaultAirport: "DXB",
    centerPlace: "центр",
    centerHint: "Ориентиры времени до центра",
    pairLabel: "🔁 Дубай → Аль-Мактум",
    pairHint: "Между аэропортами",
    pairCodes: ["DXB", "DWC"],
  },
  abudhabi: {
    airports: { AUH: "Заид" },
    defaultAirport: "AUH",
    centerPlace: "центр",
    centerHint: "Ориентиры времени до центра",
    pairLabel: "",
    pairHint: "",
    pairCodes: [],
  },
  sharjah: {
    airports: {},
    defaultAirport: "",
    centerPlace: "",
    centerHint: "",
    pairLabel: "",
    pairHint: "",
    pairCodes: [],
  },
  tbilisi: {
    airports: { TBS: "Тбилиси" },
    defaultAirport: "TBS",
    centerPlace: "центр",
    centerHint: "Ориентиры времени до центра",
    pairLabel: "",
    pairHint: "",
    pairCodes: [],
  },
  batumi: {
    airports: {},
    defaultAirport: "",
    centerPlace: "",
    centerHint: "",
    pairLabel: "",
    pairHint: "",
    pairCodes: [],
  },
  hong_kong: {
    airports: { HKG: "Чек Лап Кок" },
    defaultAirport: "HKG",
    centerPlace: "Центральный",
    centerHint: "Ориентиры времени до центра",
    pairLabel: "",
    pairHint: "",
    pairCodes: [],
  },
};

const EMPTY_CITY_PROFILE = {
  airports: {},
  defaultAirport: "",
  centerPlace: "",
  centerHint: "",
  pairLabel: "",
  pairHint: "",
  pairCodes: [],
};

function placeGuide(state) {
  const slug = contextSlug(state) || "china";
  return PLACE_GUIDES[slug] || null;
}

function safeSlug(slug) {
  return /^[a-z0-9_-]{1,40}$/i.test(String(slug || "")) ? String(slug) : "";
}

function money(value) {
  if (value == null || value === "") return "";
  return String(value).replace(".", ",");
}

function contextSlug(state) {
  const route = state.route || {};
  if (route.tab === "guide") return safeSlug(route.slug);
  const trip = state.trips && state.trips[0];
  return guideSlugFor(trip);
}

function rootPath(state) {
  const route = state.route || {};
  if (route.tab === "guide") {
    const slug = safeSlug(route.slug);
    return slug ? `/guide/${slug}/transport` : "/guide";
  }
  return "/trip/transport";
}

function countryCatalog(state) {
  const slug = contextSlug(state);
  const guide = placeGuide(state);
  if (!slug || !guide || guide.country !== slug) return null;
  return TRANSPORT_CATALOG[slug] || null;
}

function payPath(state) {
  const slug = contextSlug(state);
  return slug ? `/guide/${slug}/pay` : "/pay";
}

function cityHasCatalogData(city) {
  const profile = city && CITY_PROFILES[city];
  if (!profile) return false;
  return Object.keys(profile.airports || {}).length > 0 || Boolean(profile.centerPlace);
}

function transportCityId(state) {
  const guide = placeGuide(state);
  const route = state.route || {};
  const picked = state.transportCardCity;
  if (route.tab === "guide") {
    if (picked && cityPlace(guide, picked)) return picked;
    const destination = tripDestination(state);
    if (destination) {
      const listed = listedCityId({ city: "", place: destination }, guide);
      if (listed) return listed;
      return "";
    }
    return (guide && guide.example) || "";
  }
  const selected = cardSelection(state);
  const listed = listedCityId(selected, guide);
  if (listed) return listed;
  if (!tripDestination(state)) return (guide && guide.example) || "";
  return "";
}

function cityProfile(state) {
  const guide = placeGuide(state);
  if (!guide) return null;
  const city = transportCityId(state);
  const profile = (city && CITY_PROFILES[city]) || EMPTY_CITY_PROFILE;
  return { ...guide, ...profile, city };
}

function hasAirportPair(state) {
  const profile = cityProfile(state);
  return Boolean(profile && profile.pairLabel && Object.keys(profile.airports || {}).length >= 2);
}

function pairFactsReady(state) {
  const catalog = countryCatalog(state);
  const profile = cityProfile(state);
  if (!catalog || !profile || !hasAirportPair(state)) return false;
  return ((catalog.transfers && catalog.transfers.facts) || []).some((fact) => (
    pairFactMatches(fact, profile) && shouldShowFact(fact, state.today)
  ));
}

function pairJump(state, base) {
  if (pairFactsReady(state)) {
    return { path: `${base}/transfers/pair`, title: "🛬 Из аэропорта и между аэропортами" };
  }
  return { path: `${base}/transfers/center`, title: "🛬 Из аэропорта" };
}

function airportCode(state) {
  const profile = cityProfile(state);
  const current = state.transportAirport;
  if (profile && profile.airports[current]) return current;
  return (profile && profile.defaultAirport) || "";
}

function airportBelongsToCity(item, city) {
  if (!city) return false;
  if (item && item.city) return item.city === city;
  const airport = String((item && item.airport) || "");
  if (city === "beijing") return /PEK|PKX/.test(airport);
  if (city === "shanghai") return /PVG|SHA/.test(airport);
  const profile = CITY_PROFILES[city];
  if (!profile) return false;
  return Object.keys(profile.airports).some((code) => airport.includes(code));
}

function noPairCard() {
  return `<p class="ut-gather">В этом городе нет переезда между двумя аэропортами</p>`;
}

function popSource(label) {
  const text = String(label || "").trim();
  if (!text || text === "пока не проверено") return "";
  if (text === "свой замер") return "наш замер";
  return text;
}

function factStamp(state, fact) {
  const zone = factDot(fact, state.today);
  const label = lineCheckLabel(fact, state.today);
  if (!label) return "";
  const open = state.factPop === fact.id;
  const samples = samplesLabel(fact.samples);
  const source = popSource(fact.sourceLabel);
  const pop = open
    ? `<span class="ut-pop" role="status">${label ? `<b>${esc(label)}</b>` : ""}${source ? `<span>${esc(source)}</span>` : ""}${samples ? `<span>${esc(samples)}</span>` : ""}</span>`
    : "";
  const caption = label ? `<span>${esc(label)}</span>` : "";
  return `<span class="ut-popwrap">${pop}<button type="button" class="ut-factdot" data-shell="fact-pop" data-id="${esc(fact.id)}" aria-expanded="${open ? "true" : "false"}"><i class="ut-dot ut-dot-${zone}"></i>${caption}</button></span>`;
}

function transferSteps(facts, state) {
  const rows = (facts || []).filter((fact) => shouldShowFact(fact, state && state.today) && String(fact.text || "").trim());
  if (rows.length < 2) return rows.map((fact) => factLine(state, fact)).join("");
  return renderTimeline(rows.map((fact) => ({
    title: fact.text,
    extra: factStamp(state, fact),
  })));
}

function factLine(state, fact, text) {
  if (!shouldShowFact(fact, state.today)) return "";
  const body = text == null ? fact.text : text;
  if (!String(body || "").trim()) return "";
  return `<p class="ut-tr-fact"><span>${esc(body)}</span> ${factStamp(state, fact)}</p>`;
}

function splitFact(label, stamp) {
  return `<p class="ut-tr-fact ut-tr-split"><span>${esc(label)}</span>${stamp}</p>`;
}

function fold(title, body, open) {
  return `<details class="ut-tr-fold"${open ? " open" : ""}><summary><span>${title}</span><span class="ut-twist" aria-hidden="true"></span></summary>${body}</details>`;
}

function payFold(state, title, extra) {
  const path = payPath(state);
  const body = extra || gatheringCard();
  return fold(
    title,
    `${body}<button type="button" class="ut-tr-quiet" data-shell="route" data-path="${esc(path)}">Сверить с моими способами ›</button>`,
    true,
  );
}

function kicker(state) {
  if (countryCatalog(state)) {
    const selected = cardSelection(state);
    const dataCity = transportCityId(state);
    const guide = placeGuide(state);
    const dataPlace = (cityPlace(guide, dataCity) || {}).place || "";
    if (selected.city && dataCity && selected.city !== dataCity && dataPlace) {
      return `<p class="ut-lead ut-tr-kicker">${esc(dataPlace)}</p>`;
    }
    if (selected.city === "trip" && dataPlace) {
      return `<p class="ut-lead ut-tr-kicker">${esc(dataPlace)}</p>`;
    }
    return `<p class="ut-lead ut-tr-kicker">${esc(selected.place)}</p>`;
  }
  const trip = scopedTrip(state);
  const place = (trip && String(trip.destination || "").trim()) || ((placeGuide(state) && cityPlace(placeGuide(state), transportCityId(state)) || {}).place) || "Город";
  return `<p class="ut-lead ut-tr-kicker">${esc(place)}</p>`;
}

function saveStub() {
  return `<button type="button" class="ut-primary ut-save" data-shell="save-open" data-section="transport">Сохранить</button><p class="ut-caption">Выберите разделы и поездку</p>`;
}

function missing(title, state) {
  const country = Boolean(state && state.route && state.route.tab === "guide");
  const card = country ? gatheringCountryCard() : gatheringCard();
  return `<header class="ut-header"><h1 class="ut-h1"><button type="button" class="ut-back" data-shell="back" aria-label="Назад">‹</button>${esc(title)}</h1><button type="button" class="ut-sos" data-shell="sos">SOS</button></header>
    ${card}`;
}

function header(title) {
  return `<header class="ut-header"><h1 class="ut-h1"><button type="button" class="ut-back" data-shell="back" aria-label="Назад">‹</button>${esc(title)}</h1><button type="button" class="ut-sos" data-shell="sos">SOS</button></header>`;
}

function renderOverview(state) {
  const catalog = countryCatalog(state);
  const place = cityProfile(state);
  if (!catalog || !place) {
    return `${header("Транспорт")}<div data-slot="${state.route.tab === "guide" ? "guide-transport" : "trip-transport"}">${missing("Транспорт", state)}</div>`;
  }
  const code = airportCode(state);
  const name = place.airports[code] || "";
  const base = rootPath(state);
  const open = Boolean(state.transportAirportOpen);
  const airportIds = Object.keys(place.airports || {});
  const menu = open && airportIds.length
    ? `<div class="ut-tr-menu">${Object.entries(place.airports).map(([id, label]) => (
      `<button type="button" data-shell="transport-airport" data-id="${id}">${esc(label)}</button>`
    )).join("")}</div>`
    : "";
  const slot = state.route.tab === "guide" ? "guide-transport" : "trip-transport";
  const sources = (catalog.airports || []).filter((item) => (
    item.topic !== "visa" && item.topic !== "entry" && airportBelongsToCity(item, place.city)
  )).map((item) => (
    factLine(state, item, `${item.airport === "PEK/PKX" ? "Пекин. " : ""}${item.text}`)
  )).join("");
  const pair = pairFactsReady(state)
    ? `<button type="button" class="ut-tr-item" data-shell="route" data-path="${esc(`${base}/transfers/pair`)}">
          <span class="ut-tr-copy"><b>${esc(place.pairLabel)} <span class="ut-tr-swap">⇄</span></b><span>${esc(place.pairHint)}</span></span>
          <span class="ut-chev" aria-hidden="true">›</span>
        </button>`
    : "";
  const transfers = airportIds.length
    ? `<div class="ut-tr-heading"><span>✈️ Трансферы</span><button type="button" class="ut-tr-quiet" data-shell="transport-airport-toggle">Аэропорт: ${esc(name)} ▾</button></div>
      ${menu}
      <section class="ut-tr-group is-blue">
        <button type="button" class="ut-tr-item" data-shell="route" data-path="${esc(`${base}/transfers/center`)}">
          <span class="ut-tr-copy"><b>🛬 ${esc(name)} → ${esc(place.centerPlace)} <span class="ut-tr-swap">⇄</span></b><span>${esc(place.centerHint)}</span></span>
          <span class="ut-chev" aria-hidden="true">›</span>
        </button>
        ${pair}
      </section>`
    : `<div class="ut-tr-heading"><span>✈️ Трансферы</span></div>
      ${gatheringCard()}`;
  return `${header("Транспорт")}
    <div data-slot="${slot}">
      ${kicker(state)}
      ${transfers}
      <div class="ut-tr-heading">🏙 По городу</div>
      <section class="ut-tr-group">
        <button type="button" class="ut-tr-item" data-shell="route" data-path="${esc(`${base}/metro`)}"><span class="ut-tr-copy"><b>🚇 Метро</b><span>Схема, оплата и правила проезда</span></span><span class="ut-chev" aria-hidden="true">›</span></button>
        <button type="button" class="ut-tr-item" data-shell="route" data-path="${esc(`${base}/taxi`)}"><span class="ut-tr-copy"><b>🚕 Такси</b><span>${esc(place.taxiNote)}</span></span><span class="ut-chev" aria-hidden="true">›</span></button>
        <button type="button" class="ut-tr-item" data-shell="route" data-path="${esc(`${base}/buses`)}"><span class="ut-tr-copy"><b>🚌 Автобусы и поезда</b><span>В городе и между городами</span></span><span class="ut-chev" aria-hidden="true">›</span></button>
      </section>
      <div class="ut-tr-heading">💡 Полезно знать</div>
      <div class="ut-tr-minor is-green"><button type="button" data-shell="route" data-path="${esc(`${base}/card`)}"><span>${esc(place.cardNote)}</span><span aria-hidden="true">›</span></button></div>
      <div class="ut-tr-minor is-lilac"><button type="button" data-shell="route" data-path="${esc(`${base}/rental`)}"><span>🚗 Аренда авто</span><span aria-hidden="true">›</span></button></div>
      <button type="button" class="ut-tr-minor is-blue" data-shell="route" data-path="${esc(payPath(state))}"><span>🔗 Сервисы и оплата · Справочник</span><span aria-hidden="true">›</span></button>
      ${fold("Источники", sources || gatheringCard(), false)}
      ${saveStub()}
    </div>`;
}

function tariffBlock(state, facts) {
  const tariff = (facts || []).find((item) => item.topic === "taxi" && Array.isArray(item.lines));
  if (!tariff) return "";
  const lines = tariff.lines.map((line) => {
    const base = line.base != null ? `, подача ${money(line.base)}` : "";
    const perKm = line.perKm != null ? `, далее ${money(line.perKm)} ${esc(tariff.currency)}/км` : "";
    return `<p class="ut-tr-fact"><b>${esc(line.name)}</b> от ${esc(money(line.minFare))} ${esc(tariff.currency)}${base}${perKm}</p>`;
  }).join("");
  return `<div class="ut-tr-price">
      <div class="ut-tr-step">ЗОНА ПОСАДКИ ХУНЦЯО · НАШ ЗАМЕР</div>
      ${splitFact("DiDi", factStamp(state, tariff))}
      ${lines}
      <p class="ut-tr-short">Особый тариф зоны посадки. Платные дороги и парковка отдельно.</p>
    </div>`;
}

function rideCopy(ride) {
  const availability = String(ride.availability || "").replace(/\s+31\.10(?!\.\d)/g, "").trim();
  const airport = String(ride.airport || "").replace(/\s*\(замеры\)/g, "").trim();
  return [
    ride.service,
    availability,
    ride.pricing,
    ride.interfaceLang ? `язык: ${ride.interfaceLang}` : "",
    airport,
  ].filter(Boolean).join(" · ");
}

function rideLines(state, facts) {
  return (facts || [])
    .filter((ride) => ride.topic === "ride")
    .map((ride) => splitFact(rideCopy(ride), factStamp(state, ride)))
    .join("");
}

function listedCityId(selected, guide) {
  const cities = (guide && guide.cities) || [];
  if (cities.some(([id]) => id === selected.city)) return selected.city;
  const place = String(selected.place || "").toLowerCase();
  for (const [alias, id] of (guide && guide.aliases) || []) {
    if (place.includes(alias)) return id;
  }
  return "";
}

function taxiFoldBody(state, facts, block) {
  if (block === "cost") {
    const priced = tariffBlock(state, facts);
    const notes = facts
      .filter((fact) => fact.block === "cost" && !(fact.topic === "taxi" && Array.isArray(fact.lines)))
      .map((fact) => factLine(state, fact))
      .join("");
    return `${priced}${notes}`;
  }
  if (block === "source") return rideLines(state, facts);
  const rows = facts.filter((fact) => fact.block === block);
  if (block === "order" && rows.length >= 2) return transferSteps(rows, state);
  return rows.map((fact) => factLine(state, fact)).join("");
}

function renderTaxi(state, catalog) {
  const selected = cardSelection(state);
  const region = rentalRegion(state, selected);
  const city = listedCityId(selected, placeGuide(state));
  const facts = factsFor(((catalog && catalog.tariffs) || []).concat((catalog && catalog.rides) || []), {
    country: (placeGuide(state) && placeGuide(state).country) || "china",
    region,
    city,
  });
  const hasCity = facts.some((fact) => fact.scope === "city");
  const folds = [
    ["order", "<span class=\"ut-tr-bi\">🧭</span>Как заказать", true],
    ["cost", "<span class=\"ut-tr-bi\">💰</span>Стоимость и доплаты", true],
    ["pay", "<span class=\"ut-tr-bi\">💳</span>Чем платить", true],
    ["source", "<span class=\"ut-tr-bi\">🔗</span>Источники", true],
  ].map(([block, title, open]) => {
    const body = taxiFoldBody(state, facts, block);
    return body ? fold(title, body, open) : "";
  }).join("");
  const summary = facts.length
    ? `<section class="ut-tr-summary"><h2><span class="ut-tr-bi">🚕</span>Коротко о такси</h2><p>Как заказать, понять стоимость и подготовить оплату.</p></section>`
    : "";
  const gap = facts.length && !hasCity ? gatheringCard() : "";
  const empty = facts.length ? "" : gatheringCard();
  const base = rootPath(state);
  const path = payPath(state);
  return `${header("Такси")}
    <div data-slot="transport-taxi" data-taxi-city="${esc(city || selected.city)}" data-taxi-region="${esc(region)}">
      ${kicker(state)}
      ${exampleCityNote(state, selected.city)}
      ${cityPicker(state)}
      ${cardSwitch(state, selected.city)}
      ${empty}
      ${summary}
      ${folds ? `<section class="ut-tr-group">${folds}</section>` : ""}
      ${gap}
      <button type="button" class="ut-tr-quiet" data-shell="route" data-path="${esc(path)}">Сверить с моими способами ›</button>
      <p class="ut-tr-hint">Сравнение по стране не гарантирует оплату в конкретной службе такси.</p>
      ${pairFactsReady(state) ? `<button type="button" class="ut-tr-quiet" data-shell="route" data-path="${esc(`${base}/transfers/pair`)}">Между аэропортами · в «Трансферах»</button>` : ""}
      ${saveStub()}
    </div>`;
}

function renderMetro(state, catalog) {
  const fact = (catalog.metro || []).find((item) => shouldShowFact(item, state.today));
  const checked = fact ? factLine(state, fact) : "";
  return `${header("Метро")}
    <div data-slot="transport-metro">
      ${kicker(state)}
      <section class="ut-tr-summary"><h2><span class="ut-tr-bi">🚇</span>Коротко о метро</h2>${gatheringCard()}</section>
      <button type="button" class="ut-primary ut-tr-wide" data-shell="soon" data-text="Схема для этого города появится в справочнике.">🗺 Открыть схему</button>
      <section class="ut-tr-group">
        ${fold("<span class=\"ut-tr-bi\">🚪</span>Как пройти", gatheringCard(), true)}
        ${fold("<span class=\"ut-tr-bi\">💰</span>Стоимость", gatheringCard(), false)}
        ${payFold(state, "<span class=\"ut-tr-bi\">💳</span>Чем платить", checked)}
        ${fold("<span class=\"ut-tr-bi\">⚠️</span>Ограничения", gatheringCard(), false)}
        ${fold("<span class=\"ut-tr-bi\">💡</span>Как сэкономить", `<button type="button" class="ut-tr-quiet" data-shell="route" data-path="${esc(`${rootPath(state)}/card`)}">Транспортная карта ›</button>`, false)}
        ${fold("<span class=\"ut-tr-bi\">🔗</span>Источники", checked || gatheringCard(), false)}
      </section>
    </div>`;
}

const TRAIN_SUMMARY_IDS = {
  shanghai: ["pvg_sha_link_minutes", "pvg_sha_fare_cny", "pvg_sha_interval"],
};

const SOURCE_CAPTIONS = {
  pvg_sha_link_minutes: "время Airport Link Line",
  pvg_sha_fare_cny: "тариф и интервал Airport Link Line",
  pvg_sha_interval: "тариф и интервал Airport Link Line",
  pvg_sha_google_transit: "время Airport Link по Amap",
};

function selectedCity(state) {
  const route = state.route || {};
  if (state.transportCardChosen || state.transportCardCity) {
    const city = transportCityId(state);
    if (city) return city;
  }
  if (route.tab === "guide" && contextSlug(state) === "china") return "shanghai";
  const selected = cardSelection(state);
  return listedCityId(selected, placeGuide(state));
}

function factCity(fact) {
  const id = String((fact && fact.id) || "");
  if (id.includes("pek") || id.includes("pkx")) return "beijing";
  if (id.includes("pvg") || id.includes("sha")) return "shanghai";
  return "";
}

function timedPhrase(text) {
  const match = /(\d+)\s+(минут[а-я]*)/.exec(String(text || ""));
  return match ? `${match[1]} ${match[2]}` : "";
}

function moneyPhrase(text) {
  const match = /(\d+)\s+(юан[а-я]*)/.exec(String(text || ""));
  return match ? `${match[1]} ${match[2]}` : "";
}

function airportLinkSummary(byId) {
  const minutes = byId.pvg_sha_link_minutes;
  const fare = byId.pvg_sha_fare_cny;
  const interval = byId.pvg_sha_interval;
  if (!minutes || !fare || !interval) return "";
  const mins = timedPhrase(minutes.text);
  const price = moneyPhrase(fare.text);
  const every = timedPhrase(interval.text);
  if (!mins || !price || !every) return "";
  return `Линия Airport Link между PVG и SHA: ${mins}, полный проезд ${price}, поезда каждые ${every}`;
}

function cityTrainFacts(catalog, city) {
  const facts = ((catalog && catalog.transfers && catalog.transfers.facts) || []).filter((fact) => factCity(fact) === city);
  const byId = Object.fromEntries(facts.map((fact) => [fact.id, fact]));
  const summaryIds = TRAIN_SUMMARY_IDS[city] || [];
  const summaryFacts = summaryIds.map((id) => byId[id]).filter(Boolean);
  const mapFact = facts.find((fact) => String(fact.id).endsWith("_google_transit")) || null;
  return { byId, summaryFacts, mapFact };
}

function sourceCaption(fact) {
  const host = fact.sourceLabel || "";
  const extra = SOURCE_CAPTIONS[fact.id] || "";
  if (host && extra) return `${host} · ${extra}`;
  return host || extra;
}

function sourceLines(state, facts) {
  const seen = new Set();
  return facts.map((fact) => {
    const caption = sourceCaption(fact);
    const key = `${caption}|${fact.checked}|${fact.sourceKind}`;
    if (!caption || seen.has(key)) return "";
    seen.add(key);
    return splitFact(caption, factStamp(state, fact));
  }).join("");
}

function trainBody(state, catalog, city) {
  const { byId, summaryFacts, mapFact } = cityTrainFacts(catalog, city);
  const summary = city === "shanghai" ? airportLinkSummary(byId) : "";
  const intro = `<p class="ut-tr-short">Краткая сводка. Подробности — в «Трансферах». Даты сверки официальных цифр — в «Источниках».</p>`;
  let lines = "";
  if (summary) lines = `<p class="ut-tr-fact"><span>${esc(summary)}</span></p>`;
  else if (summaryFacts.length) lines = summaryFacts.map((fact) => factLine(state, fact)).join("");
  const mapLine = mapFact && shouldShowFact(mapFact, state.today)
    ? splitFact(mapFact.text, factStamp(state, mapFact))
    : "";
  const body = `${lines}${mapLine}`;
  if (!body) return gatheringCard();
  return `${intro}${body}`;
}

function trainSources(state, catalog, city) {
  const { summaryFacts, mapFact } = cityTrainFacts(catalog, city);
  const facts = mapFact ? summaryFacts.concat(mapFact) : summaryFacts;
  if (!facts.length) return gatheringCard();
  return sourceLines(state, facts);
}

function busesPayFold(state) {
  const path = payPath(state);
  return fold(
    "<span class=\"ut-tr-bi\">💳</span>Чем платить",
    `${gatheringCard()}<button type="button" class="ut-tr-quiet" data-shell="route" data-path="${esc(path)}">Сверить с моими способами ›</button><p class="ut-tr-hint">Сравнение по стране не гарантирует оплату на конкретном маршруте.</p>`,
    true,
  );
}

function renderBuses(state, catalog) {
  const base = rootPath(state);
  const city = selectedCity(state);
  const jump = pairJump(state, base);
  const cityNote = `<p class="ut-tr-short">Набор сведений зависит от выбранного города.</p>`;
  const inCity = `${gatheringCard()}<button type="button" class="ut-tr-quiet" data-shell="route" data-path="${esc(`${base}/card`)}">Транспортная карта ›</button>`;
  return `${header("Автобусы и поезда")}
    <div data-slot="transport-buses">
      ${kicker(state)}
      ${cityNote}
      <section class="ut-tr-summary"><h2><span class="ut-tr-bi">🚌</span>Коротко об автобусах и поездах</h2><p>Автобус по городу и билет на поезд или междугородний автобус.<br>Это не расписание и не касса.</p></section>
      <button type="button" class="ut-tr-jump" data-shell="route" data-path="${esc(jump.path)}"><span><b>${jump.title}</b><span>в «Трансферах»</span></span><span aria-hidden="true">›</span></button>
      <button type="button" class="ut-tr-jump" data-shell="route" data-path="${esc(`${base}/metro`)}"><span><b>🚇 Метро</b><span>схема, оплата и правила</span></span><span aria-hidden="true">›</span></button>
      <section class="ut-tr-group">
        ${fold("<span class=\"ut-tr-bi\">🏙</span>В городе", inCity, true)}
        ${fold("<span class=\"ut-tr-bi\">🚆</span>Поезд между аэропортами", trainBody(state, catalog, city), true)}
        ${fold("<span class=\"ut-tr-bi\">🛤</span>Между городами", gatheringCard(), false)}
        ${busesPayFold(state)}
        ${fold("<span class=\"ut-tr-bi\">🔗</span>Источники", trainSources(state, catalog, city), true)}
      </section>
      ${saveStub()}
    </div>`;
}

const CARD_BLOCKS = [
  ["pay", "<span class=\"ut-tr-bi\">💳</span>Как оплатить", true],
  ["deposit", "<span class=\"ut-tr-bi\">💴</span>Залог и возврат", false],
  ["buy", "<span class=\"ut-tr-bi\">🏪</span>Где купить и пополнить", false],
  ["coverage", "<span class=\"ut-tr-bi\">🚇</span>Где действует", false],
  ["discount", "<span class=\"ut-tr-bi\">💸</span>Скидки", false],
  ["source", "<span class=\"ut-tr-bi\">🔗</span>Источники", false],
];

function scopedTrip(state) {
  const trip = state.trips && state.trips[0];
  if (!trip) return null;
  const route = state.route || {};
  if (route.tab === "guide" && guideSlugFor(trip) !== safeSlug(route.slug)) return null;
  return trip;
}

function tripDestination(state) {
  const trip = scopedTrip(state);
  return String((trip && trip.destination) || "").trim();
}

function cityPlace(guide, id) {
  const row = ((guide && guide.cities) || []).find(([city]) => city === id);
  return row ? { city: row[0], place: row[1] } : null;
}

function knownCardCity(name, guide) {
  const low = String(name || "").toLowerCase();
  if (!low || !guide) return "";
  const allowed = new Set((guide.cardCities || []).map(([id]) => id));
  for (const [alias, id] of guide.aliases || []) {
    if (allowed.has(id) && low.includes(alias)) return id;
  }
  return "";
}

function cardSelection(state) {
  const guide = placeGuide(state);
  const destination = tripDestination(state);
  const known = knownCardCity(destination, guide);
  const picked = state.transportCardCity;
  const pickedPlace = cityPlace(guide, picked);
  if (!destination) {
    if (pickedPlace) return pickedPlace;
    return cityPlace(guide, guide && guide.example) || { city: "shanghai", place: "Шанхай" };
  }
  const switchable = new Set(((guide && guide.cardCities) || []).map(([id]) => id));
  if (pickedPlace && switchable.has(picked)) return pickedPlace;
  if (known) return cityPlace(guide, known);
  return { city: "trip", place: destination };
}

function cardFacts(catalog, city) {
  return ((catalog && catalog.cards) || []).filter((fact) => (
    fact
    && fact.block !== "catalog"
    && shouldShowFact(fact)
    && (fact.scope === "country" || fact.city === city)
  ));
}

function cardSwitch(state, city) {
  const guide = placeGuide(state);
  const destination = tripDestination(state);
  const known = knownCardCity(destination, guide);
  const switchIds = new Set(((guide && guide.cardCities) || []).map(([id]) => id));
  const extra = destination && !known
    ? [["trip", destination]]
    : (!destination && city && !switchIds.has(city) ? [[city, (cityPlace(guide, city) || {}).place || city]] : []);
  const buttons = extra.concat((guide && guide.cardCities) || []).map(([id, label]) => (
    `<button type="button" class="ut-chip${city === id ? " is-on" : ""}" data-shell="transport-card-city" data-id="${id}" aria-pressed="${city === id ? "true" : "false"}">${esc(label)}</button>`
  )).join("");
  return `<p class="ut-tr-short">Набор сведений зависит от выбранного города.</p><div class="ut-tr-chips" role="tablist" aria-label="Город">${buttons}</div>`;
}

function exampleCityNote(state, city) {
  if (tripDestination(state) || state.transportCardChosen) return "";
  if (city !== "beijing" && city !== "shanghai") return "";
  const place = city === "beijing" ? "Пекин" : "Шанхай";
  return `<p class="ut-tr-hint">${place} для примера — данные настоящие и сверены</p>`;
}

function cityPicker(state) {
  if (tripDestination(state)) return "";
  const guide = placeGuide(state);
  const open = Boolean(state.transportCardCityOpen);
  const list = open
    ? `<div class="ut-tr-menu" role="listbox" aria-label="Город">${((guide && guide.cities) || []).map(([id, label]) => (
      `<button type="button" data-shell="transport-card-choose" data-id="${id}">${label}</button>`
    )).join("")}</div>`
    : "";
  return `<button type="button" class="ut-tr-quiet" data-shell="transport-card-pick" aria-expanded="${open ? "true" : "false"}">Выбрать свой город</button>${list}`;
}

function cardSourceHtml(state, facts) {
  const parts = [];
  const seen = new Set();
  for (const fact of facts) {
    if (fact.block === "source") parts.push(factLine(state, fact));
  }
  for (const fact of facts) {
    if (fact.sourceNote) parts.push(factLine(state, fact, fact.sourceNote));
  }
  for (const fact of facts) {
    const caption = fact.sourceCaption || "";
    if (!caption || fact.block === "summary" || seen.has(caption)) continue;
    seen.add(caption);
    parts.push(splitFact(caption, factStamp(state, fact)));
  }
  return parts.join("");
}

function cardFolds(state, facts) {
  return CARD_BLOCKS.map(([id, title, open]) => {
    const body = id === "source"
      ? cardSourceHtml(state, facts)
      : facts.filter((fact) => fact.block === id).map((fact) => factLine(state, fact)).join("");
    if (!body) return "";
    return fold(title, body, open);
  }).join("");
}

export function renderTransportCard(state, catalog) {
  const selected = cardSelection(state);
  const facts = cardFacts(catalog, selected.city);
  const summary = facts.find((fact) => fact.block === "summary");
  const folds = cardFolds(state, facts);
  const body = facts.length
    ? `${summary ? `<section class="ut-tr-summary"><h2><span class="ut-tr-bi">🎫</span>Коротко о транспортной карте</h2><p>${esc(summary.text)}</p></section>` : ""}${folds ? `<section class="ut-tr-group">${folds}</section>` : ""}`
    : gatheringCard();
  return `${header("Транспортная карта")}
    <div data-slot="transport-card" data-card-city="${esc(selected.city)}">
      <p class="ut-lead ut-tr-kicker">${esc(selected.place)}</p>
      ${exampleCityNote(state, selected.city)}
      ${cityPicker(state)}
      ${cardSwitch(state, selected.city)}
      ${body}
      ${saveStub()}
    </div>`;
}

function renderCard(state, catalog) {
  return renderTransportCard(state, catalog);
}

const RENTAL_FOLDS = [
  ["can_drive", "<span class=\"ut-tr-bi\">📄</span>Можно ли сесть за руль", true],
  ["how_to_get", "<span class=\"ut-tr-bi\">🧭</span>Как получить разрешение", false],
  ["where", "<span class=\"ut-tr-bi\">📍</span>Где оформить", false],
  ["limits", "<span class=\"ut-tr-bi\">⚠️</span>Возраст и ограничения", false],
  ["hk", "<span class=\"ut-tr-bi\">🌏</span>Гонконг", false],
  ["source", "<span class=\"ut-tr-bi\">🔗</span>Источники", false],
];

const RENTAL_CITY_BLOCKS = new Set(["how_to_get", "where", "limits"]);

function rentalRegion(state, selected) {
  const blob = `${selected.city} ${selected.place}`.toLowerCase();
  if (blob.includes("hongkong") || blob.includes("hong kong") || blob.includes("гонконг")) return "hongkong";
  if (blob.includes("macau") || blob.includes("macao") || blob.includes("макао")) return "macau";
  const guide = placeGuide(state);
  return (guide && guide.homeRegion) || "";
}

function rentalCityId(state, selected) {
  return listedCityId(selected, placeGuide(state));
}

function rentalSummary(city, hasCity) {
  const lead = "Сесть за руль в материковом Китае по своим или международным правам нельзя: нужно временное китайское разрешение.";
  if (!hasCity) return `${lead} Как получить его в этом городе — ещё собираем.`;
  const where = city === "beijing" ? "Пекине" : "Шанхае";
  return `${lead} Ниже — как его получить в ${where}.`;
}

function rentalSources(state, facts, city) {
  const byId = new Map(facts.map((fact) => [fact.id, fact]));
  const lines = [
    ["cn_idp_not_valid", "english.beijing.gov.cn · IDP на материке не действует"],
    ["bj_idp_confirm", "jtgl.beijing.gov.cn · ГАИ Пекина, IDP (09.07.2026)", "beijing"],
    ["cn_need_temporary_permit", "gov.cn · постановление МВД, ст. 21, срок разрешения (текст от 27.12.2021)"],
    ["sha_documents_process", "english.shanghai.gov.cn · временное разрешение в Шанхае (текст обновлён 02.11.2026)", "shanghai"],
    ["sha_online_preapplication", "english.shanghai.gov.cn · онлайн-предзаявка", "shanghai"],
    ["bj_documents", "english.beijing.gov.cn · документы и места подачи (19.01.2026)", "beijing"],
    ["bj_fee_time", "english.beijing.gov.cn · пошлина 10 юаней и срок рассмотрения", "beijing"],
    ["sha_rental_vehicle_class", "english.shanghai.gov.cn · категории C1/C2 и документы в машине (02.11.2026)", "beijing"],
    ["sha_carry_documents", "english.shanghai.gov.cn · категории C1/C2 и документы в машине (текст обновлён 02.11.2026; норма про аренду в Китае)", "rest"],
    ["hk_visitor_can_drive_on_home_or_idp", "td.gov.hk · права посетителя в Гонконге"],
  ];
  const seen = new Set();
  const parts = [];
  for (const [id, text, only] of lines) {
    if (only === "beijing" && city !== "beijing") continue;
    if (only === "shanghai" && city !== "shanghai") continue;
    if (only === "rest" && (city === "shanghai" || city === "beijing")) continue;
    const fact = byId.get(id);
    if (!fact || seen.has(text)) continue;
    seen.add(text);
    parts.push(splitFact(text, factStamp(state, fact)));
  }
  return parts.join("");
}

function rentalFoldBody(state, facts, block, city) {
  if (block === "source") return rentalSources(state, facts, city);
  const rows = facts.filter((fact) => fact.block === block);
  if (RENTAL_CITY_BLOCKS.has(block) && !rows.some((fact) => fact.scope === "city")) return "";
  return rows.map((fact) => factLine(state, fact)).join("");
}

function renderRental(state, catalog) {
  const selected = cardSelection(state);
  const region = rentalRegion(state, selected);
  const city = rentalCityId(state, selected);
  const facts = factsFor((catalog && catalog.rental) || [], {
    country: (placeGuide(state) && placeGuide(state).country) || "china",
    region,
    city,
  });
  const hasCity = facts.some((fact) => fact.scope === "city" && RENTAL_CITY_BLOCKS.has(fact.block));
  const folds = facts.length
    ? RENTAL_FOLDS.map(([block, title, open]) => {
      const body = rentalFoldBody(state, facts, block, city);
      return body ? fold(title, body, open) : "";
    }).join("")
    : "";
  const summary = facts.length
    ? `<section class="ut-tr-summary"><h2><span class="ut-tr-bi">🚗</span>Коротко об аренде авто</h2><p>${region === "mainland" ? esc(rentalSummary(city, hasCity)) : "Ниже — что уже известно по стране. Городские шаги, если их нет, ещё собираем."}</p></section>`
    : "";
  const gap = facts.length && !hasCity
    ? `<p class="ut-tr-short">По этому городу ещё нет местных сведений — где оформить разрешение, какие документы принимают на месте и какая пошлина.</p>${gatheringCard()}`
    : "";
  const empty = facts.length ? "" : gatheringCard();
  const taxi = `${rootPath(state)}/taxi`;
  return `${header("Аренда авто")}
    <div data-slot="transport-rental" data-rental-city="${esc(selected.city)}" data-rental-region="${esc(region)}">
      <p class="ut-lead ut-tr-kicker">${esc(selected.place)}</p>
      ${exampleCityNote(state, selected.city)}
      ${cityPicker(state)}
      ${cardSwitch(state, selected.city)}
      ${empty}
      ${summary}
      ${folds ? `<section class="ut-tr-group">${folds}</section>` : ""}
      ${gap}
      <button type="button" class="ut-tr-quiet" data-shell="route" data-path="${esc(taxi)}">Нужна машина с водителем — в разделе «Такси» ›</button>
      ${saveStub()}
    </div>`;
}

function periods(state) {
  const current = state.transportPeriod || "weekend";
  const items = [
    ["morning", "🌅 Утренний час пик"],
    ["evening", "🌆 Вечерний час пик"],
    ["offpeak", "🕐 Вне часа пик"],
    ["weekend", "🗓 Выходные"],
  ];
  return `<div class="ut-tr-periods">${items.map(([id, label]) => (
    `<button type="button" class="ut-chip${current === id ? " is-on" : ""}" data-shell="transport-period" data-id="${id}" aria-pressed="${current === id ? "true" : "false"}">${label}</button>`
  )).join("")}</div><p class="ut-tr-short">Время — местное для города.</p>`;
}

function modeChips(state) {
  const mode = state.transportMode === "transit" ? "transit" : "taxi";
  return `<div class="ut-tr-chips">${[
    ["taxi", "🚕 Такси и трансфер"],
    ["transit", "🚇 Общественный транспорт"],
  ].map(([id, label]) => (
    `<button type="button" class="ut-chip${mode === id ? " is-on" : ""}" data-shell="transport-mode" data-id="${id}" aria-pressed="${mode === id ? "true" : "false"}">${label}</button>`
  )).join("")}</div>`;
}

function pairFactMatches(fact, profile) {
  const codes = (profile && profile.pairCodes) || [];
  if (codes.length < 2) return false;
  if (fact.topic === "airport_city") return false;
  const blob = `${fact.id || ""} ${fact.direction || ""} ${fact.airport || ""} ${fact.text || ""}`.toUpperCase();
  return codes.every((code) => blob.includes(code));
}

function cityTransferFacts(state, catalog, ref) {
  const guide = placeGuide(state);
  const profile = cityProfile(state);
  const city = (profile && profile.city) || "";
  const facts = factsFor((catalog.transfers && catalog.transfers.facts) || [], {
    country: (guide && guide.country) || "",
    region: "",
    city,
  }).filter((fact) => !fact.city || !city || fact.city === city);
  if (ref === "pair") return facts.filter((fact) => pairFactMatches(fact, profile));
  return facts.filter((fact) => fact.topic !== "airport_pair" && fact.topic !== "public_transport");
}

function renderCountryTransfer(state, catalog) {
  const profile = cityProfile(state);
  const ref = state.route.ref === "pair" ? "pair" : "center";
  const base = rootPath(state);
  if (ref === "pair" && !hasAirportPair(state)) {
    return `${header("Трансфер")}
    <div data-slot="transport-transfer" data-transport-ref="pair">
      ${noPairCard()}
      <button type="button" class="ut-tr-linkrow" data-shell="route" data-path="${esc(base)}"><span>🔗 Все варианты</span><span>›</span></button>
    </div>`;
  }
  const facts = cityTransferFacts(state, catalog, ref);
  const lines = facts.map((fact) => factLine(state, fact)).join("");
  const code = airportCode(state);
  const airportName = profile && profile.airports[code] ? profile.airports[code] : "";
  const origin = ref === "pair" ? (profile && profile.pairLabel ? profile.pairLabel.replace(/^🔁\s*/, "").split("→")[0].trim() : airportName) : airportName;
  const destination = ref === "pair"
    ? (profile && profile.pairLabel ? profile.pairLabel.replace(/^🔁\s*/, "").split("→").slice(1).join("→").trim() : "")
    : (profile && profile.centerPlace) || "";
  if (!origin || !destination) {
    return `${header("Трансфер")}
    <div data-slot="transport-transfer" data-transport-ref="${esc(ref)}">
      ${gatheringCard()}
      <button type="button" class="ut-tr-linkrow" data-shell="route" data-path="${esc(base)}"><span>🔗 Все варианты</span><span>›</span></button>
    </div>`;
  }
  const reverse = Boolean(state.transportReverse);
  const from = reverse ? destination : origin;
  const to = reverse ? origin : destination;
  return `${header("Трансфер")}
    <div data-slot="transport-transfer" data-transport-ref="${esc(ref)}">
      <p class="ut-tr-route"><span class="ut-tr-bi">✈️</span>${esc(from)}<br><span class="ut-tr-down">↓</span> ${esc(to)}</p>
      <p class="ut-tr-short">${ref === "center" ? "До вашего адреса время может отличаться." : "Между аэропортами. Для обратного направления нужны отдельные сведения."}</p>
      <div class="ut-tr-actions"><button type="button" data-shell="transport-static" data-text="Маршрут на карте из приложения не открываем.">Показать маршрут на карте ↗</button><button type="button" data-shell="transport-reverse" aria-pressed="${reverse ? "true" : "false"}">Развернуть маршрут ⇄</button></div>
      ${transferSteps(facts, state) || gatheringCard()}
      <button type="button" class="ut-tr-linkrow" data-shell="route" data-path="${esc(base)}"><span>🔗 Все варианты</span><span>›</span></button>
      <button type="button" class="ut-tr-linkrow" data-shell="route" data-path="${esc(`${base}/taxi`)}"><span>❓ Что это за сервисы?</span><span>›</span></button>
    </div>`;
}

function pairFacts(state, catalog, reverse, mode) {
  const facts = catalog.transfers.facts.filter((fact) => {
    if (fact.id === "pvg_sha_google_transit") return mode === "transit";
    if (fact.id === "pvg_sha_driving") return mode === "taxi" && !reverse;
    if (fact.id === "ceair_pvg_sha_minutes") return true;
    if (mode === "transit") return fact.id !== "pvg_sha_driving";
    return false;
  });
  return transferSteps(facts, state) || gatheringCard();
}

function renderTransfer(state, catalog) {
  if ((contextSlug(state) || "") !== "china") return renderCountryTransfer(state, catalog);
  if (transportCityId(state) !== "shanghai") return renderCountryTransfer(state, catalog);
  const ref = state.route.ref === "pair" ? "pair" : "center";
  const reverse = Boolean(state.transportReverse);
  const mode = state.transportMode === "transit" ? "transit" : "taxi";
  const code = airportCode(state);
  const airportName = PLACE_GUIDES.china.airports[code];
  const origin = ref === "pair" ? "Пудун · PVG" : `${airportName} · ${code}${code === "PVG" ? ", терминал 2" : ""}`;
  const destination = ref === "pair" ? "Хунцяо · SHA" : "Народная площадь · Шанхай";
  const from = reverse ? destination : origin;
  const to = reverse ? origin : destination;
  const base = rootPath(state);
  const body = ref === "pair"
    ? pairFacts(state, catalog, reverse, mode)
    : gatheringCard();
  return `${header("Трансфер")}
    <div data-slot="transport-transfer" data-transport-ref="${esc(ref)}">
      <p class="ut-tr-route"><span class="ut-tr-bi">✈️</span>${esc(from)}<br><span class="ut-tr-down">↓</span> ${esc(to)}</p>
      ${ref === "center" ? `<p class="ut-tr-short">Точка в центре — Народная площадь. До вашего адреса время может отличаться.</p>` : `<p class="ut-tr-short">Между аэропортами. Для обратного направления нужны отдельные сведения.</p>`}
      <div class="ut-tr-actions"><button type="button" data-shell="transport-static" data-text="Маршрут на карте из приложения не открываем.">Показать маршрут на карте ↗</button><button type="button" data-shell="transport-reverse" aria-pressed="${reverse ? "true" : "false"}">Развернуть маршрут ⇄</button></div>
      <p class="ut-tr-short">Обратное направление — отдельные замеры.</p>
      ${modeChips(state)}
      ${periods(state)}
      ${body}
      <button type="button" class="ut-tr-linkrow" data-shell="route" data-path="${esc(base)}"><span>🔗 Все варианты</span><span>›</span></button>
      <button type="button" class="ut-tr-linkrow" data-shell="route" data-path="${esc(`${base}/taxi`)}"><span>❓ Что это за сервисы?</span><span>›</span></button>
    </div>`;
}

function embedInner(html) {
  return String(html || "")
    .replace(/<header class="ut-header">[\s\S]*?<\/header>/, "")
    .replace(/<button type="button" class="ut-primary ut-save" data-shell="save-open" data-section="transport">Сохранить<\/button>\s*<p class="ut-caption">Выберите разделы и поездку<\/p>/, "");
}

function transportTabId(state) {
  const route = state.route || {};
  if (String(route.name || "").includes("transfer") || route.section === "transfers") return "airport";
  if (route.section === "metro" || route.section === "taxi" || route.section === "buses") return "city";
  if (route.section === "card" || route.section === "rental") return "cards";
  return "airport";
}

function tabHasAirport(state, catalog) {
  const place = cityProfile(state);
  if (!catalog || !place) return false;
  if (Object.keys(place.airports || {}).length) return true;
  return cityTransferFacts(state, catalog, "center").some((fact) => shouldShowFact(fact, state.today));
}

function tabHasCity(state, catalog) {
  if (!catalog) return false;
  const metro = (catalog.metro || []).some((fact) => shouldShowFact(fact, state.today));
  const selected = cardSelection(state);
  const region = rentalRegion(state, selected);
  const city = listedCityId(selected, placeGuide(state));
  const taxi = factsFor(((catalog.tariffs) || []).concat(catalog.rides || []), {
    country: (placeGuide(state) && placeGuide(state).country) || "",
    region,
    city,
  });
  const buses = cityTrainFacts(catalog, selectedCity(state));
  return metro || taxi.length > 0 || buses.summaryFacts.length > 0 || Boolean(buses.mapFact);
}

function tabHasCards(state, catalog) {
  if (!catalog) return false;
  const selected = cardSelection(state);
  if (cardFacts(catalog, selected.city).length) return true;
  const facts = factsFor((catalog.rental) || [], {
    country: (placeGuide(state) && placeGuide(state).country) || "",
    region: rentalRegion(state, selected),
    city: rentalCityId(state, selected),
  });
  return facts.length > 0;
}

function transportTabs(state, catalog, active) {
  const base = rootPath(state);
  const items = [
    ["airport", "Из аэропорта", base, tabHasAirport(state, catalog) || active === "airport"],
    ["city", "Метро и такси", `${base}/taxi`, tabHasCity(state, catalog) || active === "city"],
    ["cards", "Карты и авто", `${base}/card`, tabHasCards(state, catalog) || active === "cards"],
  ].filter((item) => item[3]);
  if (items.length < 2) return "";
  return `<div class="ut-tr-tabs" role="tablist" aria-label="Разделы транспорта">${items.map(([id, label, path]) => (
    `<button type="button" class="ut-chip${active === id ? " is-on" : ""}" role="tab" data-shell="route" data-path="${esc(path)}" aria-selected="${active === id ? "true" : "false"}">${label}</button>`
  )).join("")}</div>`;
}

function airportOverviewBody(state, catalog) {
  const place = cityProfile(state);
  const code = airportCode(state);
  const name = (place && place.airports[code]) || "";
  const open = Boolean(state.transportAirportOpen);
  const airportIds = Object.keys((place && place.airports) || {});
  const menu = open && airportIds.length
    ? `<div class="ut-tr-menu">${Object.entries(place.airports).map(([id, label]) => (
      `<button type="button" data-shell="transport-airport" data-id="${id}">${esc(label)}</button>`
    )).join("")}</div>`
    : "";
  const sources = ((catalog && catalog.airports) || []).filter((item) => (
    item.topic !== "visa" && item.topic !== "entry" && airportBelongsToCity(item, place && place.city)
  )).map((item) => (
    factLine(state, item, `${item.airport === "PEK/PKX" ? "Пекин. " : ""}${item.text}`)
  )).join("");
  const centerFacts = cityTransferFacts(state, catalog, "center").filter((fact) => shouldShowFact(fact, state.today));
  const centerTitle = name && place && place.centerPlace ? `🛬 ${name} → ${place.centerPlace}` : "";
  const center = centerTitle
    ? `<div class="ut-tr-heading"><span>${esc(centerTitle)}</span></div>${centerFacts.length ? transferSteps(centerFacts, state) : ""}`
    : "";
  const pair = pairFactsReady(state)
    ? `<div class="ut-tr-heading"><span>${esc((place && place.pairLabel) || "Между аэропортами")}</span></div>${embedInner(renderTransfer({ ...state, route: { ...(state.route || {}), ref: "pair", name: String((state.route && state.route.name) || "").includes("country") ? "country-transport-transfer" : "trip-transport-transfer" } }, catalog))}`
    : "";
  const transfers = airportIds.length
    ? `<div class="ut-tr-heading"><span>✈️ Трансферы</span><button type="button" class="ut-tr-quiet" data-shell="transport-airport-toggle">Аэропорт: ${esc(name)} ▾</button></div>
      ${menu}
      ${center}
      ${pair}`
    : `<div class="ut-tr-heading"><span>✈️ Трансферы</span></div>
      ${gatheringCard()}`;
  return `${transfers}
      <button type="button" class="ut-tr-minor is-blue" data-shell="route" data-path="${esc(payPath(state))}"><span>🔗 Сервисы и оплата · Справочник</span><span aria-hidden="true">›</span></button>
      ${fold("Источники", sources || gatheringCard(), false)}`;
}

function dropGathering(html) {
  return String(html || "").replace(/<p class="ut-gather">[\s\S]*?<\/p>/g, "");
}

function sectionBlock(title, html) {
  const body = String(html || "").trim();
  if (!body) return "";
  return `<div class="ut-tr-heading"><span>${esc(title)}</span></div>${body}`;
}

function cityTabBody(state, catalog) {
  const section = (state.route && state.route.section) || "";
  if (section === "metro") return sectionBlock("Метро", embedInner(renderMetro(state, catalog)));
  if (section === "buses") return sectionBlock("Автобусы и поезда", embedInner(renderBuses(state, catalog)));
  const metroFacts = ((catalog && catalog.metro) || []).some((fact) => shouldShowFact(fact, state.today));
  const metro = metroFacts ? dropGathering(embedInner(renderMetro(state, catalog))) : "";
  const buses = dropGathering(embedInner(renderBuses(state, catalog)));
  return `${sectionBlock("Метро", metro)}${sectionBlock("Такси", embedInner(renderTaxi(state, catalog)))}${sectionBlock("Автобусы и поезда", buses)}`;
}

function cardsTabBody(state, catalog) {
  const section = (state.route && state.route.section) || "";
  if (section === "rental") return sectionBlock("Аренда авто", embedInner(renderRental(state, catalog)));
  const rental = dropGathering(embedInner(renderRental(state, catalog)));
  return `${sectionBlock("Транспортная карта", embedInner(renderCard(state, catalog)))}${sectionBlock("Аренда авто", rental)}`;
}

function renderUnifiedTransport(state, catalog) {
  const tab = transportTabId(state);
  const slot = state.route.tab === "guide" ? "guide-transport" : "trip-transport";
  const route = state.route || {};
  let body = "";
  if (tab === "airport") {
    body = String(route.name || "").includes("transfer")
      ? embedInner(renderTransfer(state, catalog))
      : airportOverviewBody(state, catalog);
  } else if (tab === "city") {
    body = cityTabBody(state, catalog);
  } else {
    body = cardsTabBody(state, catalog);
  }
  return `${header("Транспорт")}
    <div data-slot="${slot}">
      ${kicker(state)}
      ${transportTabs(state, catalog, tab)}
      ${body}
      ${saveStub()}
    </div>`;
}

export function renderTransport(state) {
  const catalog = countryCatalog(state);
  if (!catalog) return missing("Транспорт", state);
  return renderUnifiedTransport(state, catalog);
}
