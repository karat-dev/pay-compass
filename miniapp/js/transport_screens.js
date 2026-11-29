/** Transport screens. Layout follows the section mockups; checked lines come from the catalog. */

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

function dotDate(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
  if (!match) return "";
  return `${match[3]}.${match[2]}.${match[1]}`;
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
  const when = fact.checked ? dotDate(fact.checked) : TRANSPORT_UNKNOWN;
  const open = state.factPop === fact.id;
  const samples = samplesLabel(fact.samples);
  const pop = open
    ? `<span class="ut-pop" role="status"><b>${esc(fact.checked ? `проверено ${dotDate(fact.checked)}` : TRANSPORT_UNKNOWN)}</b><span>${esc(fact.sourceLabel || TRANSPORT_UNKNOWN)}</span>${samples ? `<span>${esc(samples)}</span>` : ""}</span>`
    : "";
  return `<span class="ut-popwrap">${pop}<button type="button" class="ut-factdot" data-shell="fact-pop" data-id="${esc(fact.id)}" aria-expanded="${open ? "true" : "false"}"><i class="ut-dot ut-dot-${zone}"></i><span>${esc(when)}</span></button></span>`;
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
  return `<button type="button" class="ut-primary ut-save" data-shell="soon" data-text="Выберите разделы и поездку">Сохранить</button><p class="ut-caption">Выберите разделы и поездку</p>`;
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

function tariffBlock(state, catalog) {
  const tariff = catalog.tariffs[0];
  if (!tariff) return `<p class="ut-tr-fact">${unknownStamp(state, "taxi-fare")} Тариф такси ${esc(TRANSPORT_UNKNOWN)}</p>`;
  const lines = tariff.lines.map((line) => {
    const base = line.base != null ? `, подача ${money(line.base)}` : "";
    const perKm = line.perKm != null ? `, далее ${money(line.perKm)} ${esc(tariff.currency)}/км` : "";
    return `<p class="ut-tr-fact"><b>${esc(line.name)}</b> от ${esc(money(line.minFare))} ${esc(tariff.currency)}${base}${perKm}</p>`;
  }).join("");
  return `<div class="ut-tr-price">
      <div class="ut-tr-step">ЗОНА ПОСАДКИ ХУНЦЯО · СВОЙ ЗАМЕР</div>
      <p class="ut-tr-fact">DiDi ${factStamp(state, tariff)}</p>
      ${lines}
      <p class="ut-tr-short">Особый тариф зоны посадки. Платные дороги и парковка отдельно.</p>
    </div>`;
}

function rideLines(state, catalog) {
  return catalog.rides.map((ride) => {
    const text = [ride.service, ride.availability, ride.pricing, ride.interfaceLang ? `язык: ${ride.interfaceLang}` : ""].filter(Boolean).join(" · ");
    return `<p class="ut-tr-fact">${esc(text)} ${factStamp(state, ride)}</p>`;
  }).join("");
}

function renderTaxi(state, catalog) {
  const base = rootPath(state);
  return `${header("Такси")}
    <div data-slot="transport-taxi">
      ${kicker(state).replace("пример", "пример универсального шаблона")}
      <section class="ut-tr-summary"><h2><span class="ut-tr-bi">🚕</span>Коротко о такси</h2><p>Как заказать, понять стоимость и подготовить оплату.<br>DiDi · пример сервиса. Зависит от города и службы.</p></section>
      <p class="ut-tr-short">Пример оформления · тарифы и оплата не подтверждены целиком. Ниже только то, что есть в сведениях.</p>
      <section class="ut-tr-group">
        ${fold("<span class=\"ut-tr-bi\">🧭</span>Как заказать", tiles([["📱", "Приложение", "DiDi · пример"], ["📍", "Адрес", "точка посадки"], ["✅", "Подтвердить", "цена и машина"]]), true)}
        ${fold("<span class=\"ut-tr-bi\">💰</span>Стоимость и доплаты", tariffBlock(state, catalog), true)}
        ${payFold(state, "<span class=\"ut-tr-bi\">💳</span>Чем платить", ["В приложении DiDi", "Alipay", "WeChat Pay", "Карта при терминале", "Наличные юани · запасной"], `<p class="ut-tr-short">Обычно в приложении. Карта — если виден логотип сети.</p><p class="ut-tr-hint">Сравнение по стране не гарантирует оплату в конкретной службе такси.</p>`)}
        ${fold("<span class=\"ut-tr-bi\">🔗</span>Источники", rideLines(state, catalog), false)}
      </section>
      <button type="button" class="ut-tr-quiet" data-shell="route" data-path="${esc(`${base}/transfers/pair`)}">Между аэропортами · в «Трансферах»</button>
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

function renderBuses(state) {
  const base = rootPath(state);
  return `${header("Автобусы и поезда")}
    <div data-slot="transport-buses">
      ${kicker(state).replace("пример", "пример универсального шаблона")}
      <section class="ut-tr-summary"><h2>Коротко</h2><p>Автобус по городу и билет на поезд или междугородний автобус.<br>Это не расписание и не касса.</p></section>
      <button type="button" class="ut-tr-jump" data-shell="route" data-path="${esc(`${base}/transfers/pair`)}"><span><b>🛬 Из аэропорта и между аэропортами</b><span>в «Трансферах»</span></span><span aria-hidden="true">›</span></button>
      <section class="ut-tr-group">
        ${fold("В городе", `<p class="ut-tr-label">Как ехать · пример</p>${tiles([["🚏", "Остановка", ""], ["🚪", "Передняя дверь", "обычно"], ["✅", "Сразу оплатить", ""]])}<p class="ut-tr-short">Номер и конечные — на табло и на остановке.</p><p class="ut-tr-label">Как оплатить проезд</p>${chips(["Билет", "QR в приложении", "Транспортная карта"])}<p class="ut-tr-short">Зависит от города и маршрута</p><div class="ut-tr-price"><div class="ut-tr-step">ОРИЕНТИР СТОИМОСТИ · ПРИМЕР</div><p class="ut-tr-big">≈ 2 ¥ ${unknownStamp({ factPop: state.factPop }, "bus-fare")}</p><p class="ut-tr-sub">Короткая поездка по городу</p><p class="ut-tr-short">Длиннее — дороже · не тариф рейса</p></div><button type="button" class="ut-tr-quiet" data-shell="route" data-path="${esc(`${base}/card`)}">💳 Транспортная карта ›</button>`, true)}
        ${fold("Между городами", `<p class="ut-tr-fact">${unknownStamp(state, "bus-intercity")} Расписание и касса ${esc(TRANSPORT_UNKNOWN)}</p>`, false)}
        ${payFold(state, "Чем платить", ["Alipay", "WeChat Pay", "Наличные юани"], "")}
        ${fold("Источники", `<p class="ut-tr-fact">${unknownStamp(state, "bus-src")} ${esc(TRANSPORT_UNKNOWN)}</p>`, false)}
      </section>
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
        ${fold("<span class=\"ut-tr-bi\">💰</span>Стоимость", `<div class="ut-tr-price"><div class="ut-tr-step">ОРИЕНТИР СТОИМОСТИ · ПРИМЕР</div><p class="ut-tr-big">≈ 80–300 ¥ ${unknownStamp(state, "rental-price")}</p><p class="ut-tr-sub">Сутки · компакт, без доплат</p><p class="ut-tr-short">Не тариф компании</p></div><p class="ut-tr-fact"><b>Залог</b> Примерно 2 000–5 000 ¥ · ориентир</p><p class="ut-tr-fact"><b>Страховка</b> Примерно 50–150 ¥/сутки за расширенное покрытие · ориентир</p><p class="ut-tr-fact"><b>Топливо</b> Обычно полный бак при возврате; 92-й около 8–9 ¥/л · ориентир</p><p class="ut-tr-fact"><b>Платные дороги</b> Отдельно, часто через ETC в машине; списывают при возврате</p>`, true)}
        ${payFold(state, "<span class=\"ut-tr-bi\">💳</span>Чем платить", ["Alipay", "WeChat Pay", "Банковская карта", "Наличные"], `<p class="ut-tr-notice">Иностранная карта может не подойти — держите запасной способ. Пример, не проверка.</p>`)}
        ${fold("<span class=\"ut-tr-bi\">⚠️</span>Ограничения", `<p class="ut-tr-fact"><b>Возраст</b> Для разрешения на легковой автомобиль — от 18 лет; компания может требовать больше</p><p class="ut-tr-fact"><b>Стаж</b> Условия задаёт прокатная компания, уточняйте заранее</p><p class="ut-tr-fact"><b>Штрафы и камеры</b> Нарушения часто фиксируют автоматически и списывают с залога</p><p class="ut-tr-fact"><b>Парковка</b> Только в разрешённых местах; в городе обычно платная</p>`, true)}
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
    if (fact.id === "pvg_sha_driving") return mode === "taxi" && !reverse;
    if (fact.id === "ceair_pvg_sha_minutes") return true;
    if (mode === "transit") return fact.id !== "pvg_sha_driving";
    return false;
  });
  const lines = facts.map((fact) => `<p class="ut-tr-fact">${esc(fact.text)} ${factStamp(state, fact)}</p>`).join("");
  const priceUnknown = mode === "taxi"
    ? `<p class="ut-tr-fact">${unknownStamp(state, reverse ? "pair-taxi-back" : "pair-taxi")} Тариф такси между аэропортами ${esc(TRANSPORT_UNKNOWN)}</p>`
    : `<p class="ut-tr-fact">${unknownStamp(state, "pair-transit-gap")} Общественный транспорт в картах ${esc(TRANSPORT_UNKNOWN)}</p>`;
  const driveUnknown = mode === "taxi" && reverse
    ? `<p class="ut-tr-fact">${unknownStamp(state, "pair-drive-back")} Время на машине в обратную сторону ${esc(TRANSPORT_UNKNOWN)}</p>`
    : "";
  return `${lines}${driveUnknown}${priceUnknown}`;
}

function cityExample(state, reverse, mode) {
  if (reverse || mode === "transit") {
    const text = mode === "transit"
      ? "Нет замера для выбранного периода"
      : "Обратное направление — отдельные замеры.";
    return `<p class="ut-tr-fact">${unknownStamp(state, reverse ? "center-back" : "center-transit")} ${esc(text)}</p><p class="ut-tr-short">Числа не из замеров: для этого маршрута в сведениях ${esc(TRANSPORT_UNKNOWN)}</p>`;
  }
  const count = Math.min(6, Math.max(1, Number(state.transportPassengers) || 2));
  const each = 200 / count;
  const eachText = Number.isInteger(each) ? String(each) : String(Math.round(each * 10) / 10).replace(".", ",");
  const mod10 = count % 10;
  const mod100 = count % 100;
  const paxWord = mod10 === 1 && mod100 !== 11
    ? "пассажир"
    : (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? "пассажира" : "пассажиров");
  return `<section class="ut-tr-entry"><div class="ut-tr-line"><b><span class="ut-tr-bi">👥</span>Пассажиры</b><span class="ut-tr-pax"><button type="button" data-shell="transport-pax" data-delta="-1" aria-label="Меньше">−</button>${count}<button type="button" data-shell="transport-pax" data-delta="1" aria-label="Больше">+</button></span></div></section>
    <section class="ut-tr-entry is-blue"><div class="ut-tr-step">🚕 ТАКСИ · ВЫМЫШЛЕННЫЙ ПРИМЕР</div><p class="ut-tr-big">≈ 200 CNY <span>за группу</span> ${unknownStamp(state, "center-example")}</p><p class="ut-tr-sub">≈ ${esc(eachText)} CNY на человека · ${count} ${paxWord}</p><p class="ut-tr-line"><b>⏱ Около 60 минут</b><span>Дороги: нет данных</span></p></section>
    <p class="ut-tr-short">Числа не из замеров: пример оформления, не тариф этого маршрута.</p>`;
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
  if (section === "buses") return renderBuses(state);
  if (section === "card") return renderCard(state);
  if (section === "rental") return renderRental(state);
  if (section === "transfers") return renderOverview(state);
  return renderOverview(state);
}
