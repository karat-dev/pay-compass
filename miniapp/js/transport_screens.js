/** Transport screens. Layout follows the section mockups; checked lines come from the catalog. */

import { factDot, lineCheckLabel, shouldShowFact } from "./fact_stamp.js";
import { factsFor } from "./fact_scope.js";
import { gatheringCard } from "./gathering.js";
import { guideSlugFor } from "./trip_flow.js";
import {
  TRANSPORT_CATALOG,
  samplesLabel,
} from "./transport_catalog.js";
import { esc } from "./ui.js";

const AIRPORTS = {
  PVG: "Пудун",
  SHA: "Хунцяо",
};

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

function chinaCatalog(state) {
  const slug = contextSlug(state);
  return slug === "china" ? TRANSPORT_CATALOG.china : null;
}

function payPath(state) {
  const slug = contextSlug(state);
  return slug ? `/guide/${slug}/pay` : "/pay";
}

function airportCode(state) {
  return state.transportAirport === "SHA" ? "SHA" : "PVG";
}

function popSource(label) {
  const text = String(label || "").trim();
  if (!text || text === "пока не проверено") return "";
  if (text === "свой замер") return "Наш замер";
  return text;
}

function factStamp(state, fact) {
  const zone = factDot(fact, state.today);
  const label = lineCheckLabel(fact, state.today);
  if (!label && zone !== "red") return "";
  const open = state.factPop === fact.id;
  const samples = samplesLabel(fact.samples);
  const source = popSource(fact.sourceLabel);
  const pop = open
    ? `<span class="ut-pop" role="status">${label ? `<b>${esc(label)}</b>` : ""}${source ? `<span>${esc(source)}</span>` : ""}${samples ? `<span>${esc(samples)}</span>` : ""}</span>`
    : "";
  const caption = label ? `<span>${esc(label)}</span>` : "";
  return `<span class="ut-popwrap">${pop}<button type="button" class="ut-factdot" data-shell="fact-pop" data-id="${esc(fact.id)}" aria-expanded="${open ? "true" : "false"}"><i class="ut-dot ut-dot-${zone}"></i>${caption}</button></span>`;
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
  if (chinaCatalog(state)) {
    return `<p class="ut-lead ut-tr-kicker">${esc(cardSelection(state).place)}</p>`;
  }
  const trip = state.trips && state.trips[0];
  const place = (trip && String(trip.destination || "").trim()) || "Город";
  return `<p class="ut-lead ut-tr-kicker">${esc(place)}</p>`;
}

function saveStub() {
  return `<button type="button" class="ut-primary ut-save" data-shell="save-open" data-section="transport">Сохранить</button><p class="ut-caption">Выберите разделы и поездку</p>`;
}

function missing(title) {
  return `<header class="ut-header"><h1 class="ut-h1"><button type="button" class="ut-back" data-shell="back" aria-label="Назад">‹</button>${esc(title)}</h1><button type="button" class="ut-sos" data-shell="sos">SOS</button></header>
    ${gatheringCard()}`;
}

function header(title) {
  return `<header class="ut-header"><h1 class="ut-h1"><button type="button" class="ut-back" data-shell="back" aria-label="Назад">‹</button>${esc(title)}</h1><button type="button" class="ut-sos" data-shell="sos">SOS</button></header>`;
}

function renderOverview(state) {
  const catalog = chinaCatalog(state);
  if (!catalog) {
    return `${header("Транспорт")}<div data-slot="${state.route.tab === "guide" ? "guide-transport" : "trip-transport"}">${missing("Транспорт")}</div>`;
  }
  const code = airportCode(state);
  const name = AIRPORTS[code];
  const base = rootPath(state);
  const open = Boolean(state.transportAirportOpen);
  const menu = open
    ? `<div class="ut-tr-menu">${["PVG", "SHA"].map((id) => (
      `<button type="button" data-shell="transport-airport" data-id="${id}">${esc(AIRPORTS[id])}</button>`
    )).join("")}</div>`
    : "";
  const slot = state.route.tab === "guide" ? "guide-transport" : "trip-transport";
  const sources = catalog.airports.filter((item) => item.topic !== "visa").map((item) => (
    factLine(state, item, `${item.airport === "PEK/PKX" ? "Пекин. " : ""}${item.text}`)
  )).join("");
  return `${header("Транспорт")}
    <div data-slot="${slot}">
      ${kicker(state)}
      <div class="ut-tr-heading"><span>✈️ Трансферы</span><button type="button" class="ut-tr-quiet" data-shell="transport-airport-toggle">Аэропорт: ${esc(name)} ▾</button></div>
      ${menu}
      <section class="ut-tr-group is-blue">
        <button type="button" class="ut-tr-item" data-shell="route" data-path="${esc(`${base}/transfers/center`)}">
          <span class="ut-tr-copy"><b>🛬 ${esc(name)} → Народная площадь <span class="ut-tr-swap">⇄</span></b><span>Ориентиры времени и стоимости до центра</span></span>
          <span class="ut-chev" aria-hidden="true">›</span>
        </button>
        <button type="button" class="ut-tr-item" data-shell="route" data-path="${esc(`${base}/transfers/pair`)}">
          <span class="ut-tr-copy"><b>🔁 Пудун → Хунцяо <span class="ut-tr-swap">⇄</span></b><span>Между аэропортами · сколько закладывать</span></span>
          <span class="ut-chev" aria-hidden="true">›</span>
        </button>
      </section>
      <div class="ut-tr-heading">🏙 По городу</div>
      <section class="ut-tr-group">
        <button type="button" class="ut-tr-item" data-shell="route" data-path="${esc(`${base}/metro`)}"><span class="ut-tr-copy"><b>🚇 Метро</b><span>Схема, оплата и правила проезда</span></span><span class="ut-chev" aria-hidden="true">›</span></button>
        <button type="button" class="ut-tr-item" data-shell="route" data-path="${esc(`${base}/taxi`)}"><span class="ut-tr-copy"><b>🚕 Такси</b><span>DiDi · как заказать и чем платить</span></span><span class="ut-chev" aria-hidden="true">›</span></button>
        <button type="button" class="ut-tr-item" data-shell="route" data-path="${esc(`${base}/buses`)}"><span class="ut-tr-copy"><b>🚌 Автобусы и поезда</b><span>В городе и между городами</span></span><span class="ut-chev" aria-hidden="true">›</span></button>
      </section>
      <div class="ut-tr-heading">💡 Полезно знать</div>
      <div class="ut-tr-minor is-green"><button type="button" data-shell="route" data-path="${esc(`${base}/card`)}"><span>🎫 Транспортная карта · скидки по карте и QR</span><span aria-hidden="true">›</span></button></div>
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

function taxiCityId(selected) {
  if (selected.city === "shanghai" || selected.city === "beijing" || selected.city === "guangzhou") {
    return selected.city;
  }
  const place = String(selected.place || "").toLowerCase();
  if (place.includes("пекин") || place.includes("beijing")) return "beijing";
  if (place.includes("шанхай") || place.includes("shanghai")) return "shanghai";
  if (place.includes("гуанчжоу") || place.includes("guangzhou")) return "guangzhou";
  return "";
}

function taxiFoldBody(state, facts, block) {
  if (block === "cost") return tariffBlock(state, facts);
  if (block === "source") return rideLines(state, facts);
  return facts.filter((fact) => fact.block === block).map((fact) => factLine(state, fact)).join("");
}

function renderTaxi(state, catalog) {
  const selected = cardSelection(state);
  const region = rentalRegion(selected);
  const city = taxiCityId(selected);
  const facts = factsFor(((catalog && catalog.tariffs) || []).concat((catalog && catalog.rides) || []), {
    country: "china",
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
      <button type="button" class="ut-tr-quiet" data-shell="route" data-path="${esc(`${base}/transfers/pair`)}">Между аэропортами · в «Трансферах»</button>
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
  if (route.tab === "guide") return contextSlug(state) === "china" ? "shanghai" : "";
  const trip = state.trips && state.trips[0];
  const name = String((trip && trip.destination) || "").trim().toLowerCase();
  if (name.includes("пекин") || name.includes("beijing")) return "beijing";
  if (name.includes("шанхай") || name.includes("shanghai")) return "shanghai";
  return "";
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
  const cityNote = `<p class="ut-tr-short">Набор сведений зависит от выбранного города.</p>`;
  const inCity = `${gatheringCard()}<button type="button" class="ut-tr-quiet" data-shell="route" data-path="${esc(`${base}/card`)}">Транспортная карта ›</button>`;
  return `${header("Автобусы и поезда")}
    <div data-slot="transport-buses">
      ${kicker(state)}
      ${cityNote}
      <section class="ut-tr-summary"><h2><span class="ut-tr-bi">🚌</span>Коротко об автобусах и поездах</h2><p>Автобус по городу и билет на поезд или междугородний автобус.<br>Это не расписание и не касса.</p></section>
      <button type="button" class="ut-tr-jump" data-shell="route" data-path="${esc(`${base}/transfers/pair`)}"><span><b>🛬 Из аэропорта и между аэропортами</b><span>в «Трансферах»</span></span><span aria-hidden="true">›</span></button>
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

const CARD_CITIES = [
  ["shanghai", "Шанхай"],
  ["beijing", "Пекин"],
];

/** No trip-city picker exists. These are the China cities already listed for the product. */
const CHINA_CITY_LIST = [
  ["beijing", "Пекин"],
  ["shanghai", "Шанхай"],
  ["guangzhou", "Гуанчжоу"],
];

const CARD_BLOCKS = [
  ["pay", "<span class=\"ut-tr-bi\">💳</span>Как оплатить", true],
  ["deposit", "<span class=\"ut-tr-bi\">💴</span>Залог и возврат", false],
  ["buy", "<span class=\"ut-tr-bi\">🏪</span>Где купить и пополнить", false],
  ["coverage", "<span class=\"ut-tr-bi\">🚇</span>Где действует", false],
  ["discount", "<span class=\"ut-tr-bi\">💸</span>Скидки", false],
  ["source", "<span class=\"ut-tr-bi\">🔗</span>Источники", false],
];

function tripDestination(state) {
  const trip = state.trips && state.trips[0];
  return String((trip && trip.destination) || "").trim();
}

function knownCardCity(name) {
  const low = String(name || "").toLowerCase();
  if (low.includes("пекин") || low.includes("beijing")) return "beijing";
  if (low.includes("шанхай") || low.includes("shanghai")) return "shanghai";
  return "";
}

function cardSelection(state) {
  const destination = tripDestination(state);
  const known = knownCardCity(destination);
  const picked = state.transportCardCity;
  if (!destination) {
    if (picked === "beijing") return { city: "beijing", place: "Пекин" };
    if (picked === "guangzhou") return { city: "guangzhou", place: "Гуанчжоу" };
    return { city: "shanghai", place: "Шанхай" };
  }
  if (picked === "beijing" || picked === "shanghai") {
    return { city: picked, place: picked === "beijing" ? "Пекин" : "Шанхай" };
  }
  if (known) return { city: known, place: known === "beijing" ? "Пекин" : "Шанхай" };
  return { city: "trip", place: destination };
}

function cardFacts(catalog, city) {
  return ((catalog && catalog.cards) || []).filter((fact) => (
    fact && fact.city === city && fact.block !== "catalog" && shouldShowFact(fact)
  ));
}

function cardSwitch(state, city) {
  const destination = tripDestination(state);
  const extra = destination && !knownCardCity(destination)
    ? [["trip", destination]]
    : (!destination && (city === "guangzhou" || state.transportCardCity === "guangzhou") ? [["guangzhou", "Гуанчжоу"]] : []);
  const buttons = extra.concat(CARD_CITIES).map(([id, label]) => (
    `<button type="button" class="ut-chip${city === id ? " is-on" : ""}" data-shell="transport-card-city" data-id="${id}" aria-pressed="${city === id ? "true" : "false"}">${esc(label)}</button>`
  )).join("");
  return `<p class="ut-tr-short">Набор сведений зависит от выбранного города.</p><div class="ut-tr-chips" role="tablist" aria-label="Город">${buttons}</div>`;
}

function exampleCityNote(state, city) {
  if (tripDestination(state) || state.transportCardChosen) return "";
  const place = city === "beijing" ? "Пекин" : "Шанхай";
  return `<p class="ut-tr-hint">${place} для примера — данные настоящие и сверены</p>`;
}

function cityPicker(state) {
  if (tripDestination(state)) return "";
  const open = Boolean(state.transportCardCityOpen);
  const list = open
    ? `<div class="ut-tr-menu" role="listbox" aria-label="Город">${CHINA_CITY_LIST.map(([id, label]) => (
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
  const facts = selected.city === "shanghai" || selected.city === "beijing"
    ? cardFacts(catalog, selected.city)
    : [];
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

function rentalRegion(selected) {
  const blob = `${selected.city} ${selected.place}`.toLowerCase();
  if (blob.includes("hongkong") || blob.includes("hong kong") || blob.includes("гонконг")) return "hongkong";
  if (blob.includes("macau") || blob.includes("macao") || blob.includes("макао")) return "macau";
  return "mainland";
}

function rentalCityId(selected) {
  if (selected.city === "shanghai" || selected.city === "beijing" || selected.city === "guangzhou") {
    return selected.city;
  }
  return "";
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
  const region = rentalRegion(selected);
  const city = rentalCityId(selected);
  const facts = factsFor((catalog && catalog.rental) || [], {
    country: "china",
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
  const summary = region === "mainland" && facts.length
    ? `<section class="ut-tr-summary"><h2><span class="ut-tr-bi">🚗</span>Коротко об аренде авто</h2><p>${esc(rentalSummary(city, hasCity))}</p></section>`
    : "";
  const gap = region === "mainland" && facts.length && !hasCity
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

function pairFacts(state, catalog, reverse, mode) {
  const facts = catalog.transfers.facts.filter((fact) => {
    if (fact.id === "pvg_sha_google_transit") return mode === "transit";
    if (fact.id === "pvg_sha_driving") return mode === "taxi" && !reverse;
    if (fact.id === "ceair_pvg_sha_minutes") return true;
    if (mode === "transit") return fact.id !== "pvg_sha_driving";
    return false;
  });
  const lines = facts.map((fact) => factLine(state, fact)).join("");
  return lines || gatheringCard();
}

function renderTransfer(state, catalog) {
  const ref = state.route.ref === "pair" ? "pair" : "center";
  const reverse = Boolean(state.transportReverse);
  const mode = state.transportMode === "transit" ? "transit" : "taxi";
  const code = airportCode(state);
  const origin = ref === "pair" ? "Пудун · PVG" : `${AIRPORTS[code]} · ${code}${code === "PVG" ? ", терминал 2" : ""}`;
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
      ${ref === "center" ? `<p class="ut-tr-short">Точка в центре — Народная площадь. До вашего адреса время может отличаться.</p>` : `<p class="ut-tr-short">Между аэропортами. Обратные цифры не копируем из прямого направления.</p>`}
      <div class="ut-tr-actions"><button type="button" data-shell="transport-static" data-text="Маршрут на карте из приложения не открываем.">Показать маршрут на карте ↗</button><button type="button" data-shell="transport-reverse" aria-pressed="${reverse ? "true" : "false"}">Развернуть маршрут ⇄</button></div>
      <p class="ut-tr-short">Обратное направление — отдельные замеры.</p>
      ${modeChips(state)}
      ${periods(state)}
      ${body}
      <button type="button" class="ut-tr-linkrow" data-shell="route" data-path="${esc(base)}"><span>🔗 Все варианты</span><span>›</span></button>
      <button type="button" class="ut-tr-linkrow" data-shell="route" data-path="${esc(`${base}/taxi`)}"><span>❓ Что это за сервисы?</span><span>›</span></button>
    </div>`;
}

export function renderTransport(state) {
  const route = state.route || {};
  const catalog = chinaCatalog(state);
  if (!catalog) return missing("Транспорт");
  if (route.name === "trip-transport" || route.name === "country-transport") return renderOverview(state);
  if (route.name === "trip-transport-transfer" || route.name === "country-transport-transfer") return renderTransfer(state, catalog);
  const section = route.section || "";
  if (section === "taxi") return renderTaxi(state, catalog);
  if (section === "metro") return renderMetro(state, catalog);
  if (section === "buses") return renderBuses(state, catalog);
  if (section === "card") return renderCard(state, catalog);
  if (section === "rental") return renderRental(state, catalog);
  if (section === "transfers") return renderOverview(state);
  return renderOverview(state);
}
