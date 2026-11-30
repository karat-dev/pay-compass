/** Transport screens. Layout follows the section mockups; checked lines come from the catalog. */

import { lineCheckLabel } from "./fact_stamp.js";
import { guideSlugFor } from "./trip_flow.js";
import {
  TRANSPORT_CATALOG,
  TRANSPORT_UNKNOWN,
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

function factStamp(state, fact) {
  const zone = fact.zone === "red" || fact.zone === "green" ? fact.zone : "yellow";
  const label = lineCheckLabel(fact);
  const open = state.factPop === fact.id;
  const samples = samplesLabel(fact.samples);
  const pop = open
    ? `<span class="ut-pop" role="status"><b>${esc(label)}</b><span>${esc(fact.sourceLabel || TRANSPORT_UNKNOWN)}</span>${samples ? `<span>${esc(samples)}</span>` : ""}</span>`
    : "";
  return `<span class="ut-popwrap">${pop}<button type="button" class="ut-factdot" data-shell="fact-pop" data-id="${esc(fact.id)}" aria-expanded="${open ? "true" : "false"}"><i class="ut-dot ut-dot-${zone}"></i><span>${esc(label)}</span></button></span>`;
}

function unknownStamp(state, id) {
  return factStamp(state, {
    id,
    zone: "yellow",
    checked: "",
    sourceLabel: TRANSPORT_UNKNOWN,
    samples: 0,
  });
}

function splitFact(label, stamp) {
  return `<p class="ut-tr-fact ut-tr-split"><span>${esc(label)}</span>${stamp}</p>`;
}

function chips(items) {
  return `<div class="ut-tr-chips">${items.map((item) => `<span class="ut-chip">${esc(item)}</span>`).join("")}</div>`;
}

function tiles(items) {
  return `<div class="ut-tr-tiles">${items.map((item) => (
    `<span class="ut-chip"><span class="ut-tr-ico">${item[0]}</span>${esc(item[1])}${item[2] ? `<small>${esc(item[2])}</small>` : ""}</span>`
  )).join("")}</div>`;
}

function fold(title, body, open) {
  return `<details class="ut-tr-fold"${open ? " open" : ""}><summary><span>${title}</span><span class="ut-twist" aria-hidden="true"></span></summary>${body}</details>`;
}

function payFold(state, title, items, extra) {
  const path = payPath(state);
  return fold(
    title,
    `<p class="ut-tr-label">Оплата в стране · пример</p>${chips(items)}${extra || ""}<button type="button" class="ut-tr-quiet" data-shell="route" data-path="${esc(path)}">Сверить с моими способами ›</button>`,
    true,
  );
}

function kicker(state) {
  const catalog = chinaCatalog(state);
  const trip = state.trips && state.trips[0];
  const place = catalog ? "Шанхай · пример" : ((trip && trip.destination) || "Город");
  return `<p class="ut-lead ut-tr-kicker">${esc(place)}</p>`;
}

function exampleNote() {
  return `<p class="ut-tr-demo">Это пример. Реальные значения могут отличаться.</p>`;
}

function saveStub() {
  return `<button type="button" class="ut-primary ut-save" data-shell="save-open" data-section="transport">Сохранить</button><p class="ut-caption">Выберите разделы и поездку</p>`;
}

function missing(title) {
  return `<header class="ut-header"><h1 class="ut-h1"><button type="button" class="ut-back" data-shell="back" aria-label="Назад">‹</button>${esc(title)}</h1><button type="button" class="ut-sos" data-shell="sos">SOS</button></header>
    <p class="ut-lead">Для этой страны раздел транспорта ещё не собран.</p>
    <p class="ut-tr-line">${unknownStamp({ factPop: "" }, "transport-missing")} ${esc(TRANSPORT_UNKNOWN)}</p>
    ${exampleNote()}`;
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
    `<p class="ut-tr-fact"><span>${esc(item.airport === "PEK/PKX" ? "Пекин. " : "")}${esc(item.text)}</span> ${factStamp(state, item)}</p>`
  )).join("");
  return `${header("Транспорт")}
    <div data-slot="${slot}">
      ${kicker(state)}
      <div class="ut-tr-heading"><span>✈️ Трансферы</span><button type="button" class="ut-tr-quiet" data-shell="transport-airport-toggle">Аэропорт: ${esc(name)} ▾</button></div>
      ${menu}
      <section class="ut-tr-group is-blue">
        <button type="button" class="ut-tr-item" data-shell="route" data-path="${esc(`${base}/transfers/center`)}">
          <span class="ut-tr-copy"><b>🛬 ${esc(name)} → Народная площадь <span class="ut-tr-swap">⇄</span></b><span>Пример точки в центре города<br>Ориентиры времени и стоимости до центра</span></span>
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
      <div class="ut-tr-minor is-green"><button type="button" data-shell="route" data-path="${esc(`${base}/card`)}"><span>🎫 Транспортная карта · как сэкономить</span><span aria-hidden="true">›</span></button>${unknownStamp(state, "card-row")}</div>
      <div class="ut-tr-minor is-lilac"><button type="button" data-shell="route" data-path="${esc(`${base}/rental`)}"><span>🚗 Аренда авто</span><span aria-hidden="true">›</span></button>${unknownStamp(state, "rental-row")}</div>
      <button type="button" class="ut-tr-minor is-blue" data-shell="route" data-path="${esc(payPath(state))}"><span>🔗 Сервисы и оплата · Справочник</span><span aria-hidden="true">›</span></button>
      ${fold("Источники", sources, false)}
      ${saveStub()}
      ${exampleNote()}
    </div>`;
}

function tariffGaps(state) {
  return [
    ["Тариф по городу", "taxi-city"],
    ["Тариф из Пудуна (PVG)", "taxi-pvg"],
    ["Тариф SHA вне зоны посадки", "taxi-sha-outside"],
  ].map(([label, id]) => splitFact(label, unknownStamp(state, id))).join("");
}

function tariffBlock(state, catalog) {
  const tariff = catalog.tariffs[0];
  if (!tariff) {
    return `<p class="ut-tr-fact">${unknownStamp(state, "taxi-fare")} Тариф такси ${esc(TRANSPORT_UNKNOWN)}</p>${tariffGaps(state)}`;
  }
  const lines = tariff.lines.map((line) => {
    const base = line.base != null ? `, подача ${money(line.base)}` : "";
    const perKm = line.perKm != null ? `, далее ${money(line.perKm)} ${esc(tariff.currency)}/км` : "";
    return `<p class="ut-tr-fact"><b>${esc(line.name)}</b> от ${esc(money(line.minFare))} ${esc(tariff.currency)}${base}${perKm}</p>`;
  }).join("");
  return `<div class="ut-tr-price">
      <div class="ut-tr-step">ЗОНА ПОСАДКИ ХУНЦЯО · СВОЙ ЗАМЕР</div>
      ${splitFact("DiDi", factStamp(state, tariff))}
      ${lines}
      <p class="ut-tr-short">Особый тариф зоны посадки. Платные дороги и парковка отдельно.</p>
    </div>${tariffGaps(state)}`;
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

function rideLines(state, catalog) {
  return catalog.rides.map((ride) => splitFact(rideCopy(ride), factStamp(state, ride))).join("");
}

function taxiPayFold(state) {
  const path = payPath(state);
  return fold(
    "<span class=\"ut-tr-bi\">💳</span>Чем платить",
    `<p class="ut-tr-label">Оплата в стране · пример</p>${chips(["В приложении DiDi", "Alipay", "WeChat Pay", "Карта при терминале", "Наличные юани · запасной"])}<p class="ut-tr-short">Обычно в приложении. Карта — если виден логотип сети.</p><button type="button" class="ut-tr-quiet" data-shell="route" data-path="${esc(path)}">Сверить с моими способами ›</button><p class="ut-tr-hint">Сравнение по стране не гарантирует оплату в конкретной службе такси.</p>`,
    true,
  );
}

function renderTaxi(state, catalog) {
  const base = rootPath(state);
  const order = `${tiles([["📱", "Приложение", "DiDi · пример"], ["📍", "Адрес", "точка посадки"], ["✅", "Подтвердить", "цена и машина"]])}<p class="ut-tr-short">Шаги — пример шаблона, не проверенная инструкция DiDi.</p>${splitFact("Заказ без местного номера", unknownStamp(state, "taxi-no-local-number"))}`;
  return `${header("Такси")}
    <div data-slot="transport-taxi">
      ${kicker(state).replace("пример", "пример универсального шаблона")}
      <section class="ut-tr-summary"><h2><span class="ut-tr-bi">🚕</span>Коротко о такси</h2><p>Как заказать, понять стоимость и подготовить оплату.<br>DiDi · пример сервиса. Зависит от города и службы.</p></section>
      <p class="ut-tr-short">Пример оформления. Ниже только то, что есть в сведениях; остальное помечено «пока не проверено».</p>
      <section class="ut-tr-group">
        ${fold("<span class=\"ut-tr-bi\">🧭</span>Как заказать", order, true)}
        ${fold("<span class=\"ut-tr-bi\">💰</span>Стоимость и доплаты", tariffBlock(state, catalog), true)}
        ${taxiPayFold(state)}
        ${fold("<span class=\"ut-tr-bi\">🔗</span>Источники", rideLines(state, catalog), true)}
      </section>
      <button type="button" class="ut-tr-quiet" data-shell="route" data-path="${esc(`${base}/transfers/pair`)}">Между аэропортами · в «Трансферах»</button>
      ${saveStub()}
      ${exampleNote()}
    </div>`;
}

function renderMetro(state, catalog) {
  const fact = catalog.metro[0];
  const checked = fact ? `<p class="ut-tr-fact">${esc(fact.text)} ${factStamp(state, fact)}</p>` : "";
  return `${header("Метро")}
    <div data-slot="transport-metro">
      ${kicker(state).replace("пример", "пример универсального шаблона")}
      <section class="ut-tr-summary"><h2><span class="ut-tr-bi">🚇</span>Коротко о метро</h2><p>Центр и оба аэропорта · пример покрытия.<br>Проход по билету или QR, где доступно.</p></section>
      <button type="button" class="ut-primary ut-tr-wide" data-shell="soon" data-text="Схема откроется, когда появится проверенный источник.">🗺 Открыть схему</button>
      <section class="ut-tr-group">
        ${fold("<span class=\"ut-tr-bi\">🚪</span>Как пройти", tiles([["🎫", "Билет или QR", "в автомате · пример"], ["📱", "Приложение", "QR-проход"], ["🚪", "Турникет", "вход и выход"]]), true)}
        ${fold("<span class=\"ut-tr-bi\">💰</span>Стоимость", `<p class="ut-tr-fact">${unknownStamp(state, "metro-fare")} Стоимость проезда ${esc(TRANSPORT_UNKNOWN)}</p>`, false)}
        ${payFold(state, "<span class=\"ut-tr-bi\">💳</span>Чем платить", ["Alipay · QR", "WeChat Pay", "Транспортная карта", "Наличные в автомате"], `${checked}<p class="ut-tr-notice">Иностранная карта может не подойти — держите запасной способ. Пример, не проверка.</p>`)}
        ${fold("<span class=\"ut-tr-bi\">⚠️</span>Ограничения", `<p class="ut-tr-fact">${unknownStamp(state, "metro-limits")} ${esc(TRANSPORT_UNKNOWN)}</p>`, false)}
        ${fold("<span class=\"ut-tr-bi\">💡</span>Как сэкономить", `<button type="button" class="ut-tr-quiet" data-shell="route" data-path="${esc(`${rootPath(state)}/card`)}">Транспортная карта ›</button>`, false)}
        ${fold("<span class=\"ut-tr-bi\">🔗</span>Источники", fact ? `<p class="ut-tr-fact">${esc(fact.text)}</p>` : `<p class="ut-tr-fact">${unknownStamp(state, "metro-src")} ${esc(TRANSPORT_UNKNOWN)}</p>`, false)}
      </section>
      ${exampleNote()}
    </div>`;
}

const TRAIN_SUMMARY_IDS = {
  shanghai: ["pvg_sha_link_minutes", "pvg_sha_fare_cny", "pvg_sha_interval"],
};

const SOURCE_CAPTIONS = {
  pvg_sha_link_minutes: "время Airport Link Line",
  pvg_sha_fare_cny: "тариф и интервал Airport Link Line",
  pvg_sha_interval: "тариф и интервал Airport Link Line",
  pvg_sha_google_transit: "покрытие общественным транспортом PVG–SHA",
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
  else if (summaryFacts.length) lines = summaryFacts.map((fact) => `<p class="ut-tr-fact"><span>${esc(fact.text)}</span></p>`).join("");
  else lines = splitFact("Поезд между аэропортами", unknownStamp(state, `bus-train-${city || "city"}`));
  const mapLine = mapFact
    ? splitFact(mapFact.text, factStamp(state, mapFact))
    : "";
  return `${intro}${lines}${mapLine}`;
}

function trainSources(state, catalog, city) {
  const { summaryFacts, mapFact } = cityTrainFacts(catalog, city);
  const facts = mapFact ? summaryFacts.concat(mapFact) : summaryFacts;
  if (!facts.length) return `<p class="ut-tr-fact">${unknownStamp(state, "bus-src")}</p>`;
  return sourceLines(state, facts);
}

function busesPayFold(state) {
  const path = payPath(state);
  return fold(
    "<span class=\"ut-tr-bi\">💳</span>Чем платить",
    `<p class="ut-tr-label">Оплата в стране · пример</p>${chips(["Alipay", "WeChat Pay", "Транспортная карта", "Наличные юани"])}<button type="button" class="ut-tr-quiet" data-shell="route" data-path="${esc(path)}">Сверить с моими способами ›</button><p class="ut-tr-hint">Сравнение по стране не гарантирует оплату на конкретном маршруте.</p>`,
    true,
  );
}

function renderBuses(state, catalog) {
  const base = rootPath(state);
  const city = selectedCity(state);
  const cityNote = `<p class="ut-tr-short">Набор сведений зависит от выбранного города.</p>`;
  const inCity = `<p class="ut-tr-label">Как ехать · пример</p>${tiles([["🚏", "Остановка", ""], ["🚪", "Передняя дверь", "обычно"], ["✅", "Сразу оплатить", ""]])}<p class="ut-tr-short">Шаги — пример шаблона, не проверенная инструкция перевозчика. Номер и конечные смотрите на табло и на остановке.</p>${splitFact("Стоимость проезда", unknownStamp(state, "bus-fare"))}<button type="button" class="ut-tr-quiet" data-shell="route" data-path="${esc(`${base}/card`)}">Транспортная карта ›</button>`;
  return `${header("Автобусы и поезда")}
    <div data-slot="transport-buses">
      ${kicker(state).replace("пример", "пример универсального шаблона")}
      ${cityNote}
      <section class="ut-tr-summary"><h2><span class="ut-tr-bi">🚌</span>Коротко об автобусах и поездах</h2><p>Автобус по городу и билет на поезд или междугородний автобус.<br>Это не расписание и не касса.</p></section>
      <p class="ut-tr-short">Пример оформления. Ниже только то, что есть в сведениях; остальное помечено «пока не проверено».</p>
      <button type="button" class="ut-tr-jump" data-shell="route" data-path="${esc(`${base}/transfers/pair`)}"><span><b>🛬 Из аэропорта и между аэропортами</b><span>в «Трансферах»</span></span><span aria-hidden="true">›</span></button>
      <button type="button" class="ut-tr-jump" data-shell="route" data-path="${esc(`${base}/metro`)}"><span><b>🚇 Метро</b><span>схема, оплата и правила</span></span><span aria-hidden="true">›</span></button>
      <section class="ut-tr-group">
        ${fold("<span class=\"ut-tr-bi\">🏙</span>В городе", inCity, true)}
        ${fold("<span class=\"ut-tr-bi\">🚆</span>Поезд между аэропортами", trainBody(state, catalog, city), true)}
        ${fold("<span class=\"ut-tr-bi\">🛤</span>Между городами", splitFact("Расписание, касса и стоимость поезда или междугороднего автобуса", unknownStamp(state, "bus-intercity")), false)}
        ${busesPayFold(state)}
        ${fold("<span class=\"ut-tr-bi\">🔗</span>Источники", trainSources(state, catalog, city), true)}
      </section>
      ${saveStub()}
      ${exampleNote()}
    </div>`;
}

function renderCard(state) {
  return `${header("Транспортная карта")}
    <div data-slot="transport-card">
      ${kicker(state).replace("пример", "пример универсального шаблона")}
      <section class="ut-tr-summary"><h2><span class="ut-tr-bi">🎫</span>Коротко о транспортной карте</h2><p>Одна карта для метро и автобусов · пример.<br>Пополняется заранее, оплата при входе.</p><p class="ut-tr-fact">${unknownStamp(state, "card-top")} В сведениях по карте ${esc(TRANSPORT_UNKNOWN)}</p></section>
      <section class="ut-tr-group">
        ${fold("<span class=\"ut-tr-bi\">🛒</span>Как получить", tiles([["🏪", "Купить", "касса или автомат"], ["📱", "В приложении", "где доступно"], ["💰", "Пополнить", "автомат · касса"]]), true)}
        ${fold("<span class=\"ut-tr-bi\">💰</span>Стоимость и залог", `<p class="ut-tr-fact">${unknownStamp(state, "card-price")} ${esc(TRANSPORT_UNKNOWN)}</p>`, false)}
        ${fold("<span class=\"ut-tr-bi\">💡</span>Выгодно ли", `<p class="ut-tr-fact">${unknownStamp(state, "card-save")} ${esc(TRANSPORT_UNKNOWN)}</p>`, false)}
        ${payFold(state, "<span class=\"ut-tr-bi\">💳</span>Чем платить", ["Наличные юани", "Alipay", "WeChat Pay", "Карта при терминале"], "")}
        ${fold("<span class=\"ut-tr-bi\">⚠️</span>Ограничения", `<p class="ut-tr-fact">${unknownStamp(state, "card-limit")} ${esc(TRANSPORT_UNKNOWN)}</p>`, false)}
        ${fold("<span class=\"ut-tr-bi\">🔗</span>Источники", `<p class="ut-tr-fact">${unknownStamp(state, "card-src")} ${esc(TRANSPORT_UNKNOWN)}</p>`, false)}
      </section>
      ${exampleNote()}
    </div>`;
}

function renderRental(state) {
  return `${header("Аренда авто")}
    <div data-slot="transport-rental">
      ${kicker(state).replace("пример", "пример универсального шаблона")}
      <section class="ut-tr-summary"><h2><span class="ut-tr-bi">🚗</span>Коротко</h2><p>Международные права (МВУ) в Китае не действуют.<br>Чтобы сесть за руль, нужны китайские права или временное местное разрешение, иначе машину не арендуют.</p><p class="ut-tr-fact">${unknownStamp(state, "rental-top")} Эти правила в наших сведениях ${esc(TRANSPORT_UNKNOWN)}</p></section>
      <section class="ut-tr-group">
        ${fold("<span class=\"ut-tr-bi\">📄</span>Документы", tiles([["🪪", "Права", "китайские или временные"], ["🛂", "Паспорт и виза", "плюс перевод прав"], ["💳", "Залог", "карта или депозит"]]), true)}
        ${fold("<span class=\"ut-tr-bi\">🧭</span>Как арендовать", `${tiles([["🏢", "Стойка в аэропорту", "если есть разрешение"], ["📱", "В приложении", "бронь не заменяет права"], ["🚘", "Машина с водителем", "без своих прав"]])}<p class="ut-tr-notice">Без китайских прав или временного местного разрешения аренда недоступна. В Шанхае разрешение оформляют в ГАИ, в том числе на стойках полиции в аэропортах Пудун и Хунцяо; часы работы ограничены. Для короткой поездки проще взять машину с водителем.</p>`, true)}
        ${fold("<span class=\"ut-tr-bi\">💰</span>Стоимость", `<p class="ut-tr-fact">${unknownStamp(state, "rental-price")} Сутки, залог, страховка и топливо ${esc(TRANSPORT_UNKNOWN)}</p>`, true)}
        ${payFold(state, "<span class=\"ut-tr-bi\">💳</span>Чем платить", ["Alipay", "WeChat Pay", "Банковская карта", "Наличные"], `<p class="ut-tr-notice">Иностранная карта может не подойти — держите запасной способ. Пример, не проверка.</p>`)}
        ${fold("<span class=\"ut-tr-bi\">⚠️</span>Ограничения", `<p class="ut-tr-fact"><b>Возраст</b> ${unknownStamp(state, "rental-age")} ${esc(TRANSPORT_UNKNOWN)}</p><p class="ut-tr-fact"><b>Стаж</b> Условия задаёт прокатная компания, уточняйте заранее</p><p class="ut-tr-fact"><b>Штрафы и камеры</b> Нарушения часто фиксируют автоматически и списывают с залога</p><p class="ut-tr-fact"><b>Парковка</b> Только в разрешённых местах; в городе обычно платная</p>`, true)}
        ${fold("<span class=\"ut-tr-bi\">💡</span>Что выгоднее", `<p class="ut-tr-sub">По городу обычно хватает метро или такси. Самостоятельно арендовать имеет смысл, только если уже есть китайские права или вы готовы оформить разрешение. Иначе проще машина с водителем.</p>`, true)}
        ${fold("<span class=\"ut-tr-bi\">🔗</span>Источники", `<p class="ut-tr-linkrow"><span>Временное разрешение · портал Шанхая</span>${unknownStamp(state, "rental-src")}</p><p class="ut-tr-short">Официальная инструкция english.shanghai.gov.cn · в наших сведениях ${esc(TRANSPORT_UNKNOWN)}</p>`, true)}
      </section>
      ${exampleNote()}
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
    `<button type="button" class="ut-chip${current === id ? " is-on" : ""}" data-shell="transport-period" data-id="${id}" aria-pressed="${current === id ? "true" : "false"}">${label}<small>Время уточняется</small></button>`
  )).join("")}</div><p class="ut-tr-short">Время — местное для города. Границы часа пик ${esc(TRANSPORT_UNKNOWN)}</p>`;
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
    if (fact.id === "pvg_sha_google_transit") return false;
    if (fact.id === "pvg_sha_driving") return mode === "taxi" && !reverse;
    if (fact.id === "ceair_pvg_sha_minutes") return true;
    if (mode === "transit") return fact.id !== "pvg_sha_driving";
    return false;
  });
  const lines = facts.map((fact) => `<p class="ut-tr-fact">${esc(fact.text)} ${factStamp(state, fact)}</p>`).join("");
  const google = catalog.transfers.facts.find((fact) => fact.id === "pvg_sha_google_transit");
  const priceUnknown = mode === "taxi"
    ? `<p class="ut-tr-fact">${unknownStamp(state, reverse ? "pair-taxi-back" : "pair-taxi")} Тариф такси между аэропортами ${esc(TRANSPORT_UNKNOWN)}</p>`
    : (google
      ? `<p class="ut-tr-fact">${esc(google.text)} ${factStamp(state, google)}</p>`
      : `<p class="ut-tr-fact">${unknownStamp(state, "pair-transit-gap")} Общественный транспорт в картах ${esc(TRANSPORT_UNKNOWN)}</p>`);
  const driveUnknown = mode === "taxi" && reverse
    ? `<p class="ut-tr-fact">${unknownStamp(state, "pair-drive-back")} Время на машине в обратную сторону ${esc(TRANSPORT_UNKNOWN)}</p>`
    : "";
  return `${lines}${driveUnknown}${priceUnknown}`;
}

function cityExample(state, reverse, mode) {
  const id = reverse ? "center-back" : (mode === "transit" ? "center-transit" : "center-example");
  const text = mode === "transit"
    ? "Нет замера для выбранного периода"
    : (reverse ? "Обратное направление — отдельные замеры." : `Стоимость и время ${TRANSPORT_UNKNOWN}`);
  return `<p class="ut-tr-fact">${unknownStamp(state, id)} ${esc(text)}</p>`;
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
    : `${cityExample(state, reverse, mode)}${mode === "transit" && !reverse ? "" : ""}`;
  return `${header("Трансфер")}
    <div data-slot="transport-transfer" data-transport-ref="${esc(ref)}">
      <p class="ut-tr-route"><span class="ut-tr-bi">✈️</span>${esc(from)}<br><span class="ut-tr-down">↓</span> ${esc(to)}</p>
      ${ref === "center" ? `<p class="ut-tr-short">Пример точки в центре города · до вашего адреса может отличаться.</p>` : `<p class="ut-tr-short">Между аэропортами. Обратные цифры не копируем из прямого направления.</p>`}
      <div class="ut-tr-actions"><button type="button" data-shell="transport-static" data-text="Маршрут на карте из приложения не открываем.">Показать маршрут на карте ↗</button><button type="button" data-shell="transport-reverse" aria-pressed="${reverse ? "true" : "false"}">Развернуть маршрут ⇄</button></div>
      <p class="ut-tr-short">Обратное направление — отдельные замеры.</p>
      ${modeChips(state)}
      ${periods(state)}
      ${body}
      <button type="button" class="ut-tr-linkrow" data-shell="route" data-path="${esc(base)}"><span>🔗 Все варианты</span><span>›</span></button>
      <button type="button" class="ut-tr-linkrow" data-shell="route" data-path="${esc(`${base}/taxi`)}"><span>❓ Что это за сервисы?</span><span>›</span></button>
      ${exampleNote()}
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
  if (section === "card") return renderCard(state);
  if (section === "rental") return renderRental(state);
  if (section === "transfers") return renderOverview(state);
  return renderOverview(state);
}
