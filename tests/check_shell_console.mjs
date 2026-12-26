import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const base = process.argv[2];
const chromeBin = process.argv[3];
const problems = [];

function note(text) {
  const value = String(text || "");
  if (!value) return;
  if (/telegram\.org|favicon|Failed to load resource/i.test(value)) return;
  problems.push(value);
}

function cdp(ws) {
  let id = 0;
  const pending = new Map();
  ws.addEventListener("message", (event) => {
    const msg = JSON.parse(event.data);
    if (msg.method === "Runtime.exceptionThrown") {
      const details = msg.params && msg.params.exceptionDetails;
      note(details && (details.exception && details.exception.description || details.text));
    }
    if (msg.method === "Runtime.consoleAPICalled" && msg.params && msg.params.type === "error") {
      note((msg.params.args || []).map((item) => item.value || item.description || "").join(" "));
    }
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(JSON.stringify(msg.error)));
      else resolve(msg.result || {});
    }
  });
  return {
    send(method, params = {}) {
      const next = ++id;
      ws.send(JSON.stringify({ id: next, method, params }));
      return new Promise((resolve, reject) => pending.set(next, { resolve, reject }));
    },
  };
}

async function evaluate(client, expression) {
  const probe = await client.send("Runtime.evaluate", { expression, returnByValue: true });
  if (probe.exceptionDetails) {
    const details = probe.exceptionDetails;
    throw new Error(details.exception && details.exception.description || details.text || expression);
  }
  return probe.result && probe.result.value;
}

async function assertSupportComposerVisible(client, label) {
  await evaluate(client, `(() => {
    const root = document.documentElement;
    root.style.setProperty("--tg-safe-area-inset-top", "59px");
    root.style.setProperty("--tg-content-safe-area-inset-top", "46px");
    root.style.setProperty("--tg-safe-area-inset-bottom", "34px");
    window.dispatchEvent(new Event("resize"));
    return "ok";
  })()`);
  const measured = await evaluate(client, `(() => {
    const composer = document.querySelector(".ut-support-composer");
    const feed = document.querySelector("[data-support-feed]");
    const box = composer ? composer.getBoundingClientRect() : null;
    return {
      hasComposer: Boolean(composer),
      top: box ? box.top : null,
      bottom: box ? box.bottom : null,
      innerHeight: window.innerHeight,
      pageOverflow: document.documentElement.scrollHeight - window.innerHeight,
      feedOverflow: feed ? getComputedStyle(feed).overflowY : "",
    };
  })()`);
  if (!measured || !measured.hasComposer) {
    throw new Error(`${label} composer missing ${JSON.stringify(measured)}`);
  }
  if (!(measured.bottom <= measured.innerHeight + 0.5) || measured.top < 0) {
    throw new Error(`${label} composer is outside the viewport ${JSON.stringify(measured)}`);
  }
  if (measured.pageOverflow > 1) {
    throw new Error(`${label} still needs page scroll ${JSON.stringify(measured)}`);
  }
  if (measured.feedOverflow !== "auto" && measured.feedOverflow !== "scroll") {
    throw new Error(`${label} message list is not independently scrollable ${JSON.stringify(measured)}`);
  }
}

async function assertNoOverflow(client, label) {
  const measured = await evaluate(client, `(() => {
    const doc = document.documentElement;
    return { scrollWidth: doc.scrollWidth, clientWidth: doc.clientWidth };
  })()`);
  if (!measured || measured.scrollWidth > measured.clientWidth + 1) {
    throw new Error(`horizontal overflow on ${label} ${JSON.stringify(measured)}`);
  }
}

async function exerciseTrip(client) {
  await evaluate(client, `document.querySelector("[data-path='/trip/checklist']").click()`);
  await waitFor(client, `document.querySelector("[data-shell-screen='trip-checklist']") ? "ok" : ""`);
  await evaluate(client, `document.querySelector("[data-shell='check'][data-id='insurance']").click()`);
  await waitFor(client, `document.body.innerText.includes("3 из 6") ? "ok" : ""`);
  const stored = await evaluate(client, `(() => {
    const trips = JSON.parse(localStorage.getItem("ut.personal.trips") || "[]");
    const trip = trips[0] || {};
    return { steps: trip.stepsDone, checks: trip.checks || [] };
  })()`);
  if (!stored || stored.steps !== 3 || !stored.checks.includes("insurance")) {
    throw new Error(`checklist was not stored ${JSON.stringify(stored)}`);
  }
  await evaluate(client, `document.querySelector("[data-shell='back']").click()`);
  await waitFor(client, `document.querySelector("[data-shell-screen='trip']") ? "ok" : ""`);
  await evaluate(client, `document.querySelector(".ut-nav [data-path='/home']").click()`);
  await waitFor(client, `document.body.innerText.includes("3 из 6") ? "home" : ""`);
  await evaluate(client, `document.querySelector(".ut-nav [data-path='/trip']").click()`);
  await waitFor(client, `document.querySelector("[data-shell-screen='trip']") ? "ok" : ""`);
  await assertNoOverflow(client, "trip");
  await evaluate(client, `document.querySelector("[data-path='/trip/flight-add']").click()`);
  await waitFor(client, `document.body.innerText.includes("Формат номера: SU 204") ? "empty" : ""`);
  await assertNoOverflow(client, "flight-add");

  const typeFlight = (number, date) => `(() => {
    const num = document.querySelector("[data-shell-field='flight-number'][data-index='0']");
    num.value = ${JSON.stringify(number)};
    num.dispatchEvent(new Event("input", { bubbles: true }));
    const date = document.querySelector("[data-shell-field='flight-date'][data-index='0']");
    date.value = ${JSON.stringify(date)};
    date.dispatchEvent(new Event("input", { bubbles: true }));
    const save = document.querySelector("[data-shell='flight-save']");
    return save && save.classList.contains("is-idle") ? "idle" : "ready";
  })()`;

  const blocked = await evaluate(client, typeFlight("СУ 204", "12.12.2026"));
  if (blocked !== "idle") throw new Error(`bad flight number can be saved (${blocked})`);
  await waitFor(client, `document.body.innerText.includes("Неверный формат. Пример: SU 204") ? "bad" : ""`);
  await evaluate(client, `document.querySelector("[data-shell='flight-save']").click()`);
  if (await evaluate(client, `document.querySelector("[data-shell-screen='flight-add']") ? "stay" : ""`) !== "stay") {
    throw new Error("invalid flight number left the form");
  }

  const noDate = await evaluate(client, typeFlight("SU 204", ""));
  if (noDate !== "idle") throw new Error("missing date can be saved");
  await waitFor(client, `document.body.innerText.includes("Укажите дату вылета") ? "date" : ""`);

  const unknown = await evaluate(client, typeFlight("MU 510", "12.12.2026"));
  if (unknown !== "ready") throw new Error("unknown flight is blocked");
  await waitFor(client, `document.body.innerText.includes("сведения не сверены") ? "open" : ""`);
  await evaluate(client, `document.querySelector("[data-shell='flight-save']").click()`);
  await waitFor(client, `document.body.innerText.includes("MU 510") && document.querySelector("[data-shell-screen='trip']") ? "saved" : ""`);
  await evaluate(client, `document.querySelector("[data-flight-number='MU 510'] [data-shell='flight-delete']").click()`);
  await waitFor(client, `document.querySelector("[data-flight-number='MU 510']") ? "" : "gone"`);

  await evaluate(client, `document.querySelector("[data-path='/trip/flight-add']").click()`);
  await waitFor(client, `document.querySelector("[data-shell-screen='flight-add']") ? "ok" : ""`);
  const outside = await evaluate(client, typeFlight("MU 510", "21.12.2026"));
  if (outside !== "ready") throw new Error("date outside the trip is blocked");
  await waitFor(client, `document.body.innerText.includes("Дата вне поездки 12–20 декабря 2026. Сохранить можно.") ? "out" : ""`);
  await evaluate(client, `document.querySelector("[data-shell='flight-save']").click()`);
  await waitFor(client, `document.body.innerText.includes("21.12.2026") ? "saved" : ""`);
  await evaluate(client, `document.querySelector("[data-flight-number='MU 510'] [data-shell='flight-delete']").click()`);
  await waitFor(client, `document.querySelector("[data-flight-number='MU 510']") ? "" : "gone"`);

  await evaluate(client, `document.querySelector("[data-path='/trip/flight-add']").click()`);
  await waitFor(client, `document.querySelector("[data-shell-screen='flight-add']") ? "ok" : ""`);
  const legs = await evaluate(client, typeFlight("SU 204", "12.12.2026"));
  if (legs !== "ready") throw new Error("sample legs are blocked");
  await waitFor(client, `document.body.innerText.includes("Пример, не расписание") && document.body.innerText.includes("Казань — Шанхай") ? "legs" : ""`);
  await evaluate(client, `document.querySelector("[data-leg='kzn-sha']").click()`);
  await evaluate(client, `document.querySelector("[data-shell='flight-save']").click()`);
  await waitFor(client, `document.body.innerText.includes("Казань — Шанхай") && document.body.innerText.includes("Пример, не расписание") ? "saved" : ""`);

  await evaluate(client, `document.querySelector("[data-path='/trip/flight-add']").click()`);
  await waitFor(client, `document.querySelector("[data-shell-screen='flight-add']") ? "ok" : ""`);
  const duplicate = await evaluate(client, typeFlight("SU 204", "12.12.2026"));
  if (duplicate !== "ready") throw new Error("duplicate flight is blocked");
  await waitFor(client, `document.body.innerText.includes("Этот рейс уже есть в поездке") ? "dup" : ""`);
  await evaluate(client, `document.querySelector("[data-shell='flight-save']").click()`);
  await waitFor(client, `document.querySelectorAll("[data-flight-number='SU 204'][data-flight-date='2026-12-12']").length === 2 ? "two" : ""`);

  await evaluate(client, `document.querySelector("[data-path='/trip/flight-add']").click()`);
  await waitFor(client, `document.querySelector("[data-shell-screen='flight-add']") ? "ok" : ""`);
  const otherDate = await evaluate(client, typeFlight("SU 204", "13.12.2026"));
  if (otherDate !== "ready") throw new Error("same number on another date is blocked");
  const warned = await evaluate(client, `document.body.innerText.includes("Этот рейс уже есть в поездке") ? "warn" : "clear"`);
  if (warned !== "clear") throw new Error("same number on another date shows a duplicate warning");
  await evaluate(client, `document.querySelector("[data-shell='flight-save']").click()`);
  await waitFor(client, `document.body.innerText.includes("13.12.2026") ? "saved" : ""`);

  await evaluate(client, `document.querySelector("[data-path='/trip/edit']").click()`);
  await waitFor(client, `document.querySelector("[data-shell-form='trip-edit']") ? "edit" : ""`);
  await evaluate(client, `(() => {
    const form = document.querySelector("[data-shell-form='trip-edit']");
    form.destination.value = "Пекин";
    form.country.value = "Китай";
    form.requestSubmit();
    return "sent";
  })()`);
  await waitFor(client, `document.body.innerText.includes("Москва → Пекин") ? "edited" : ""`);
  await evaluate(client, `document.querySelector("[data-path='/trip/pay']").click()`);
  await waitFor(client, `document.querySelector("[data-slot='trip-pay']") ? "pay" : ""`);
  await evaluate(client, `document.querySelector("[data-shell='back']").click()`);
  await waitFor(client, `document.querySelector("[data-shell-screen='trip']") ? "trip" : ""`);
  await evaluate(client, `document.querySelector("[data-path='/trip/transport']").click()`);
  await waitFor(client, `document.querySelector("[data-slot='trip-transport']") ? "transport" : ""`);
  await assertNoOverflow(client, "trip-transport");
  await evaluate(client, `document.querySelector("[data-shell='save-open']").click()`);
  await waitFor(client, `document.querySelector("[data-shell-screen='save']") && document.querySelector("[data-id='transport'][aria-pressed='true']") ? "sheet" : ""`);
  await assertNoOverflow(client, "save");
  await evaluate(client, `document.querySelector("[data-shell='back']").click()`);
  await waitFor(client, `document.querySelector("[data-slot='trip-transport']") ? "transport" : ""`);
  await evaluate(client, `location.hash = "#/trip/transport/metro"`);
  await waitFor(client, `document.body.innerText.includes("Коротко о метро") && document.body.innerText.includes("Собираем данные по этому городу — добавим, как только сверим") && !document.body.innerText.includes("пока не проверено") ? "metro" : ""`);
  await assertNoOverflow(client, "metro");
  await evaluate(client, `document.querySelector("[data-shell='back']").click()`);
  await waitFor(client, `document.querySelector("[data-slot='trip-transport']") ? "transport" : ""`);
  await evaluate(client, `document.querySelector("[data-path='/trip/transport/taxi']").click()`);
  await waitFor(client, `document.body.innerText.includes("Коротко о такси") && document.body.innerText.includes("Пекин") && !document.body.innerText.includes("от 35 CNY") && !document.body.innerText.includes("Хунцяо") && !document.body.innerText.includes("ХУНЦЯО") && !document.body.innerText.includes("Собираем данные по этому городу — добавим, как только сверим") && !document.body.innerText.includes("Заказ без местного номера") && !document.body.innerText.includes("пример шаблона") && document.body.innerText.includes("Выберите разделы и поездку") && document.body.innerText.includes("наш замер") ? "taxi" : ""`);
  await assertNoOverflow(client, "taxi");
  const taxiLayout = await evaluate(client, `(() => {
    const slot = document.querySelector("[data-slot='transport-taxi']");
    const save = document.querySelector("[data-slot='trip-transport'] .ut-save");
    const caption = document.querySelector("[data-slot='trip-transport'] .ut-caption");
    const demo = slot.querySelector(".ut-tr-demo");
    if (demo) return { demoLeft: true };
    const support = document.querySelector(".ut-support");
    const mark = document.querySelector(".ut-support-mark");
    const nav = document.querySelector(".ut-nav");
    window.scrollTo(0, document.documentElement.scrollHeight);
    const box = (el) => {
      const rect = el.getBoundingClientRect();
      return { top: rect.top, right: rect.right, bottom: rect.bottom, left: rect.left, width: rect.width, height: rect.height };
    };
    const overlaps = (a, b) => a.bottom > b.top + 0.5 && a.top < b.bottom - 0.5 && a.right > b.left + 0.5 && a.left < b.right - 0.5;
    const saveBox = box(save);
    const captionBox = box(caption);
    const supportBox = box(support);
    const navBox = box(nav);
    const markBox = box(mark);
    return {
      saveOverlapsSupport: overlaps(saveBox, supportBox),
      saveOverlapsNav: overlaps(saveBox, navBox),
      captionOverlapsSupport: overlaps(captionBox, supportBox),
      captionOverlapsNav: overlaps(captionBox, navBox),
      demoOverlapsSupport: false,
      demoOverlapsNav: false,
      supportRight: Math.round(window.innerWidth - supportBox.right),
      supportBottom: Math.round(window.innerHeight - supportBox.bottom),
      glyphDeltaX: Math.round((markBox.left + markBox.width / 2) - (supportBox.left + supportBox.width / 2)),
      glyphDeltaY: Math.round((markBox.top + markBox.height / 2) - (supportBox.top + supportBox.height / 2)),
    };
  })()`);
  if (!taxiLayout || taxiLayout.demoLeft || taxiLayout.saveOverlapsSupport || taxiLayout.saveOverlapsNav || taxiLayout.captionOverlapsSupport || taxiLayout.captionOverlapsNav || taxiLayout.demoOverlapsSupport || taxiLayout.demoOverlapsNav) {
    throw new Error(`taxi save overlaps the support button or the nav ${JSON.stringify(taxiLayout)}`);
  }
  if (Math.abs(taxiLayout.supportRight - 14) > 1 || Math.abs(taxiLayout.supportBottom - 94) > 1) {
    throw new Error(`support button is not fixed at right 14 bottom 94 ${JSON.stringify(taxiLayout)}`);
  }
  if (Math.abs(taxiLayout.glyphDeltaX) > 1 || Math.abs(taxiLayout.glyphDeltaY) > 1) {
    throw new Error(`support glyph is off center ${JSON.stringify(taxiLayout)}`);
  }
  await evaluate(client, `document.querySelector("[data-slot='trip-transport'] [data-shell='save-open']").click()`);
  await waitFor(client, `document.querySelector("[data-shell-screen='save']") && document.querySelector("[data-id='transport'][aria-pressed='true']") && document.querySelector("[data-id='pay'][aria-pressed='false']") ? "taxi-save" : ""`);
  await evaluate(client, `document.querySelector("[data-id='pay']").click()`);
  await waitFor(client, `document.querySelector("[data-id='pay'][aria-pressed='true']") && document.querySelector("[data-id='transport'][aria-pressed='true']") ? "pay-added" : ""`);
  await evaluate(client, `document.querySelector("[data-shell='back']").click()`);
  await waitFor(client, `document.querySelector("[data-slot='transport-taxi']") ? "taxi" : ""`);
  await evaluate(client, `document.querySelector("[data-shell='back']").click()`);
  await waitFor(client, `document.querySelector("[data-slot='trip-transport']") ? "transport" : ""`);
  const beijingHasPair = await evaluate(client, `document.body.innerText.includes("Пудун") || document.body.innerText.includes("Хунцяо")`);
  if (beijingHasPair) throw new Error("Beijing trip should not open a Shanghai airport pair");
  const beijingHasPudong = await evaluate(client, `document.body.innerText.includes("Пудун")`);
  if (beijingHasPudong) throw new Error("Beijing trip should not show Shanghai airports");
  await evaluate(client, `location.hash = "#/trip/transport/transfers/center"`);
  await waitFor(client, `document.body.innerText.includes("Собираем данные по этому городу — добавим, как только сверим") && !document.body.innerText.includes("пока не проверено") && !document.body.innerText.includes("200 CNY") && !document.body.innerText.includes("60 минут") ? "center" : ""`);
  await assertNoOverflow(client, "transfer-center");
  await evaluate(client, `document.querySelector("[data-shell='transport-reverse']").click()`);
  await waitFor(client, `!document.body.innerText.includes("200 CNY") && !document.body.innerText.includes("60 минут") && document.body.innerText.includes("Собираем данные по этому городу — добавим, как только сверим") && !document.body.innerText.includes("пока не проверено") ? "flipped" : ""`);
  await evaluate(client, `document.querySelector("[data-shell='back']").click()`);
  await waitFor(client, `document.querySelector("[data-slot='trip-transport']") ? "overview" : ""`);
  await evaluate(client, `location.hash = "#/trip/transport/buses"`);
  await waitFor(client, `document.body.innerText.includes("Коротко об автобусах и поездах") && document.body.innerText.includes("Набор сведений зависит от выбранного города") && document.body.innerText.includes("Собираем данные по этому городу — добавим, как только сверим") && !document.body.innerText.includes("пока не проверено") && document.body.innerText.includes("Выберите разделы и поездку") && !document.body.innerText.includes("2 ¥") && !document.body.innerText.includes("Airport Link") && !document.body.innerText.includes("26 юаней") && !document.body.innerText.includes("Как оплатить проезд") ? "buses" : ""`);
  await assertNoOverflow(client, "buses");
  const busesLayout = await evaluate(client, `(() => {
    const slot = document.querySelector("[data-slot='transport-buses']");
    const save = document.querySelector("[data-slot='trip-transport'] .ut-save");
    const caption = document.querySelector("[data-slot='trip-transport'] .ut-caption");
    const demo = slot.querySelector(".ut-tr-demo");
    const support = document.querySelector(".ut-support");
    const mark = document.querySelector(".ut-support-mark");
    const nav = document.querySelector(".ut-nav");
    window.scrollTo(0, document.documentElement.scrollHeight);
    const box = (el) => {
      const rect = el.getBoundingClientRect();
      return { top: rect.top, right: rect.right, bottom: rect.bottom, left: rect.left, width: rect.width, height: rect.height };
    };
    const overlaps = (a, b) => a.bottom > b.top + 0.5 && a.top < b.bottom - 0.5 && a.right > b.left + 0.5 && a.left < b.right - 0.5;
    if (demo) return { demoLeft: true };
    const saveBox = box(save);
    const captionBox = box(caption);
    const supportBox = box(support);
    const navBox = box(nav);
    const markBox = box(mark);
    return {
      saveOverlapsSupport: overlaps(saveBox, supportBox),
      saveOverlapsNav: overlaps(saveBox, navBox),
      captionOverlapsSupport: overlaps(captionBox, supportBox),
      captionOverlapsNav: overlaps(captionBox, navBox),
      supportRight: Math.round(window.innerWidth - supportBox.right),
      supportBottom: Math.round(window.innerHeight - supportBox.bottom),
      glyphDeltaX: Math.round((markBox.left + markBox.width / 2) - (supportBox.left + supportBox.width / 2)),
      glyphDeltaY: Math.round((markBox.top + markBox.height / 2) - (supportBox.top + supportBox.height / 2)),
    };
  })()`);
  if (!busesLayout || busesLayout.demoLeft || busesLayout.saveOverlapsSupport || busesLayout.saveOverlapsNav || busesLayout.captionOverlapsSupport || busesLayout.captionOverlapsNav) {
    throw new Error(`buses save overlaps the support button or the nav ${JSON.stringify(busesLayout)}`);
  }
  if (Math.abs(busesLayout.supportRight - 14) > 1 || Math.abs(busesLayout.supportBottom - 94) > 1) {
    throw new Error(`support button is not fixed at right 14 bottom 94 ${JSON.stringify(busesLayout)}`);
  }
  if (Math.abs(busesLayout.glyphDeltaX) > 1 || Math.abs(busesLayout.glyphDeltaY) > 1) {
    throw new Error(`support glyph is off center ${JSON.stringify(busesLayout)}`);
  }
  await evaluate(client, `document.querySelector("[data-slot='trip-transport'] [data-shell='save-open']").click()`);
  await waitFor(client, `document.querySelector("[data-shell-screen='save']") && document.querySelector("[data-id='transport'][aria-pressed='true']") && document.querySelector("[data-id='pay'][aria-pressed='false']") ? "buses-save" : ""`);
  await evaluate(client, `document.querySelector("[data-shell='back']").click()`);
  await waitFor(client, `document.querySelector("[data-slot='transport-buses']") ? "buses" : ""`);
  await evaluate(client, `document.querySelector("[data-shell='back']").click()`);
  await waitFor(client, `document.querySelector("[data-slot='trip-transport']") && document.body.innerText.includes("Из аэропорта") && !document.body.innerText.includes("как сэкономить") ? "overview" : ""`);
  await evaluate(client, `document.querySelector("[data-path='/trip/transport/card']").click()`);
  await waitFor(client, `document.querySelector("[data-slot='transport-card'][data-card-city='beijing']") && document.body.innerText.includes("BEIJING PASS") && document.body.innerText.includes("сверено 01.12.2026") && document.body.innerText.includes("Выберите разделы и поездку") && !document.body.innerText.includes("上海交通卡") && !document.body.innerText.includes("Собираем данные по этому городу — добавим, как только сверим") && !document.body.innerText.includes("без китайского номера") ? "card-bj" : ""`);
  await assertNoOverflow(client, "card-beijing");
  await evaluate(client, `document.querySelector("[data-shell='transport-card-city'][data-id='shanghai']").click()`);
  await waitFor(client, `document.querySelector("[data-slot='transport-card'][data-card-city='shanghai']") && document.body.innerText.includes("上海交通卡") && document.body.innerText.includes("сверено 01.12.2026") && !document.body.innerText.includes("BEIJING PASS") && !document.body.innerText.includes("Собираем данные по этому городу — добавим, как только сверим") ? "card-sha" : ""`);
  await assertNoOverflow(client, "card-shanghai");
  const cardLayout = await evaluate(client, `(() => {
    const slot = document.querySelector("[data-slot='transport-card']");
    const save = document.querySelector("[data-slot='trip-transport'] .ut-save");
    const caption = document.querySelector("[data-slot='trip-transport'] .ut-caption");
    const support = document.querySelector(".ut-support");
    const mark = document.querySelector(".ut-support-mark");
    const nav = document.querySelector(".ut-nav");
    window.scrollTo(0, document.documentElement.scrollHeight);
    const box = (el) => {
      const rect = el.getBoundingClientRect();
      return { top: rect.top, right: rect.right, bottom: rect.bottom, left: rect.left, width: rect.width, height: rect.height };
    };
    const overlaps = (a, b) => a.bottom > b.top + 0.5 && a.top < b.bottom - 0.5 && a.right > b.left + 0.5 && a.left < b.right - 0.5;
    const saveBox = box(save);
    const captionBox = box(caption);
    const supportBox = box(support);
    const navBox = box(nav);
    const markBox = box(mark);
    return {
      saveOverlapsSupport: overlaps(saveBox, supportBox),
      saveOverlapsNav: overlaps(saveBox, navBox),
      captionOverlapsSupport: overlaps(captionBox, supportBox),
      captionOverlapsNav: overlaps(captionBox, navBox),
      supportRight: Math.round(window.innerWidth - supportBox.right),
      supportBottom: Math.round(window.innerHeight - supportBox.bottom),
      glyphDeltaX: Math.round((markBox.left + markBox.width / 2) - (supportBox.left + supportBox.width / 2)),
      glyphDeltaY: Math.round((markBox.top + markBox.height / 2) - (supportBox.top + markBox.height / 2)),
    };
  })()`);
  if (!cardLayout || cardLayout.saveOverlapsSupport || cardLayout.saveOverlapsNav || cardLayout.captionOverlapsSupport || cardLayout.captionOverlapsNav) {
    throw new Error(`card save overlaps the support button or the nav ${JSON.stringify(cardLayout)}`);
  }
  if (Math.abs(cardLayout.supportRight - 14) > 1 || Math.abs(cardLayout.supportBottom - 94) > 1) {
    throw new Error(`support button is not fixed at right 14 bottom 94 ${JSON.stringify(cardLayout)}`);
  }
  if (Math.abs(cardLayout.glyphDeltaX) > 1 || Math.abs(cardLayout.glyphDeltaY) > 1) {
    throw new Error(`support glyph is off center ${JSON.stringify(cardLayout)}`);
  }
  await evaluate(client, `document.querySelector("[data-slot='trip-transport'] [data-shell='save-open']").click()`);
  await waitFor(client, `document.querySelector("[data-shell-screen='save']") && document.querySelector("[data-id='transport'][aria-pressed='true']") && document.querySelector("[data-id='pay'][aria-pressed='false']") ? "card-save" : ""`);
  await evaluate(client, `document.querySelector("[data-shell='back']").click()`);
  await waitFor(client, `document.querySelector("[data-slot='transport-card'][data-card-city='shanghai']") ? "card" : ""`);
  await evaluate(client, `document.querySelector("[data-shell='back']").click()`);
  await waitFor(client, `document.querySelector("[data-slot='trip-transport']") ? "overview" : ""`);
  await evaluate(client, `document.querySelector("[data-shell='back']").click()`);
  await waitFor(client, `document.querySelector("[data-shell-screen='trip']") ? "trip" : ""`);
  await evaluate(client, `document.querySelector(".ut-nav [data-path='/home']").click()`);
  await waitFor(client, `document.body.innerText.includes("Москва → Пекин") && document.body.innerText.includes("3 из 6") ? "home" : ""`);
}

async function exerciseProfile(client) {
  await evaluate(client, `document.querySelector(".ut-nav [data-path='/profile']").click()`);
  await waitFor(client, `document.body.innerText.includes("Добавить паспорт") ? "before" : ""`);
  await assertNoOverflow(client, "profile-before");
  await evaluate(client, `document.querySelector("[data-path='/passport']").click()`);
  await waitFor(client, `document.querySelector("[data-shell-form='passport']") ? "form" : ""`);
  await assertNoOverflow(client, "passport-empty");
  await evaluate(client, `document.querySelector("[data-shell-form='passport']").requestSubmit()`);
  await waitFor(client, `document.body.innerText.includes("Укажите имя латиницей.") ? "err" : ""`);
  await evaluate(client, `(() => {
    const form = document.querySelector("[data-shell-form='passport']");
    form.given.value = "Ivan";
    form.given.dispatchEvent(new Event("input", { bubbles: true }));
    form.surname.value = "Ivanov";
    form.surname.dispatchEvent(new Event("input", { bubbles: true }));
    form.number.value = "4510123456";
    form.expires.value = "2031-08-15";
    form.consent.checked = true;
    form.requestSubmit();
    return "sent";
  })()`);
  await waitFor(client, `document.body.innerText.includes("Гражданство РФ") && document.body.innerText.includes("15.08.2031") ? "saved" : ""`);
  if (await evaluate(client, `document.body.innerText.includes("4510123456") ? "leak" : "clean"`) !== "clean") {
    throw new Error("passport number is on the profile");
  }
  await assertNoOverflow(client, "profile-after");
  await evaluate(client, `document.querySelector("[data-path='/loyalty']").click()`);
  await waitFor(client, `document.querySelector("[data-slot='loyalty']") ? "wallet" : ""`);
  await evaluate(client, `document.querySelector("[data-path='/loyalty/add']").click()`);
  await waitFor(client, `document.querySelector("[data-shell-form='loyalty-add']") ? "add" : ""`);
  await assertNoOverflow(client, "loyalty-add");
  await evaluate(client, `(() => {
    const form = document.querySelector("[data-shell-form='loyalty-add']");
    form.programId.value = "turkish-airlines";
    form.programId.dispatchEvent(new Event("change", { bubbles: true }));
    return "picked";
  })()`);
  await evaluate(client, `(() => {
    const form = document.querySelector("[data-shell-form='loyalty-add']");
    form.number.value = "9988777390";
    form.note.value = "золото";
    if (form.consent) form.consent.checked = true;
    form.requestSubmit();
    return "sent";
  })()`);
  await waitFor(client, `document.body.innerText.includes("•••• 7390") && document.querySelector("[data-shell-screen='loyalty']") ? "card" : ""`);
  if (await evaluate(client, `document.body.innerText.includes("9988777390") ? "leak" : "clean"`) !== "clean") {
    throw new Error("card number is visible in the collapsed wallet card");
  }
  const storedCard = await evaluate(client, `(() => {
    const rows = JSON.parse(localStorage.getItem("ut.personal.loyalty") || "[]");
    return rows[0] && rows[0].number;
  })()`);
  if (storedCard !== "9988777390") throw new Error(`card was not stored on the device (${storedCard})`);
  await evaluate(client, `document.querySelector("[data-shell='loyalty-open']").click()`);
  await waitFor(client, `document.body.innerText.includes("9988777390") && document.querySelector("[data-shell='loyalty-delete']") ? "open" : ""`);
  await assertNoOverflow(client, "wallet");
  await evaluate(client, `document.querySelector("[data-shell='loyalty-delete']").click()`);
  await waitFor(client, `document.body.innerText.includes("Пока нет карт") ? "empty" : ""`);
  await evaluate(client, `document.querySelector("[data-path='/guide/airlines']").click()`);
  await waitFor(client, `document.body.innerText.includes("Авиакомпании и мили") && document.body.innerText.includes("Miles&Smiles") ? "ref" : ""`);
  await assertNoOverflow(client, "loyalty-ref");
  await evaluate(client, `(() => {
    const input = document.querySelector("[data-shell-field='search']");
    input.value = "Turkish";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    return "q";
  })()`);
  await waitFor(client, `document.body.innerText.includes("Miles&Smiles") && document.querySelector(".ut-result .ut-dot-yellow") && !document.body.innerText.includes("Pegasus") ? "hit" : ""`);
  await assertNoOverflow(client, "loyalty-search");
  await evaluate(client, `(() => {
    const input = document.querySelector("[data-shell-field='search']");
    input.value = "Qatar";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    return "q";
  })()`);
  await waitFor(client, `document.body.innerText.includes("Privilege Club") && document.querySelector(".ut-result .ut-dot-green") ? "green" : ""`);
  await evaluate(client, `(() => {
    const input = document.querySelector("[data-shell-field='search']");
    input.value = "";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    document.querySelector("[data-shell='alliance'][data-id='sky']").click();
    return "sky";
  })()`);
  await waitFor(client, `document.body.innerText.includes("Аэрофлот Бонус") && !document.body.innerText.includes("Miles&Smiles") ? "sky" : ""`);
  await evaluate(client, `document.querySelector(".ut-nav [data-path='/profile']").click()`);
  await waitFor(client, `document.querySelector("[data-path='/settings']") ? "profile" : ""`);
  await evaluate(client, `document.querySelector("[data-path='/settings']").click()`);
  await waitFor(client, `document.querySelector("[data-key='currency']") ? "settings" : ""`);
  await assertNoOverflow(client, "settings");
  await evaluate(client, `document.querySelector("[data-key='currency']").click()`);
  await waitFor(client, `document.body.innerText.includes("Доллары США") ? "currency" : ""`);
  await evaluate(client, `document.querySelector("[data-path='/settings/notifications']").click()`);
  await waitFor(client, `document.querySelector("[data-shell='notify-master']") ? "notify" : ""`);
  await evaluate(client, `document.querySelector("[data-shell='notify-master']").click()`);
  await waitFor(client, `document.body.innerText.includes("Выключены") ? "off" : ""`);
  await evaluate(client, `document.querySelector("[data-shell='back']").click()`);
  await waitFor(client, `document.querySelector("[data-key='currency']") ? "settings" : ""`);
  await evaluate(client, `document.querySelector("[data-shell='revoke']").click()`);
  await waitFor(client, `document.body.innerText.includes("Отозвать согласие?") ? "sheet" : ""`);
  await assertNoOverflow(client, "revoke");
  await evaluate(client, `document.querySelector("[data-shell='sheet-ok']").click()`);
  await waitFor(client, `document.body.innerText.includes("Добавить паспорт") && document.querySelector("[data-shell-screen='profile']") ? "revoked" : ""`);
  const after = await evaluate(client, `(() => {
    const trips = JSON.parse(localStorage.getItem("ut.personal.trips") || "[]");
    const settings = JSON.parse(localStorage.getItem("ut.personal.settings") || "{}");
    return {
      destination: trips[0] && trips[0].destination,
      passport: localStorage.getItem("ut.personal.passport"),
      loyalty: localStorage.getItem("ut.personal.loyalty"),
      consent: settings.consentAt || "",
    };
  })()`);
  if (!after || after.destination !== "Пекин" || after.passport || after.loyalty || after.consent) {
    throw new Error(`revoke did not clear personal data ${JSON.stringify(after)}`);
  }
  await assertNoOverflow(client, "profile-revoked");
}

async function exercisePayments(client) {
  await evaluate(client, `document.querySelector(".ut-nav [data-path='/profile']").click()`);
  await waitFor(client, `document.querySelector("[data-shell-screen='profile']") ? "ok" : ""`);
  await evaluate(client, `document.querySelector("[data-path='/pay']").click()`);
  await waitFor(client, `document.querySelector("[data-slot='pay']") ? "pay" : ""`);
  await assertNoOverflow(client, "pay");
  await evaluate(client, `document.querySelector("[data-path='/pay/add']").click()`);
  await waitFor(client, `document.querySelector("[data-shell-form='pay-add']") ? "add" : ""`);
  await assertNoOverflow(client, "pay-add");
  await evaluate(client, `document.querySelector("[data-shell-form='pay-add']").requestSubmit()`);
  await waitFor(client, `document.body.innerText.includes("Выберите платёжную систему.") ? "err" : ""`);
  await evaluate(client, `(() => {
    const form = document.querySelector("[data-shell-form='pay-add']");
    form.title.value = ${JSON.stringify("Я".repeat(31))};
    form.title.dispatchEvent(new Event("input", { bubbles: true }));
    return "title";
  })()`);
  await evaluate(client, `document.querySelector("[data-shell='pay-system'][data-id='unionpay']").click()`);
  await evaluate(client, `(() => {
    const form = document.querySelector("[data-shell-form='pay-add']");
    form.countryQuery.value = "Росс";
    form.countryQuery.dispatchEvent(new Event("input", { bubbles: true }));
    return "query";
  })()`);
  await waitFor(client, `document.querySelector("[data-shell='pay-country'][data-iso='RU']") ? "ru" : ""`);
  await evaluate(client, `document.querySelector("[data-shell='pay-country'][data-iso='RU']").click()`);
  await evaluate(client, `document.querySelector("[data-shell-form='pay-add']").requestSubmit()`);
  await waitFor(client, `document.body.innerText.includes("до 30 символов") ? "long" : ""`);
  await evaluate(client, `(() => {
    const form = document.querySelector("[data-shell-form='pay-add']");
    form.title.value = "UnionPay РФ";
    form.title.dispatchEvent(new Event("input", { bubbles: true }));
    return "short";
  })()`);
  await evaluate(client, `(() => {
    const form = document.querySelector("[data-shell-form='pay-add']");
    if (form.consent) form.consent.checked = true;
    form.requestSubmit();
    return "sent";
  })()`);
  await waitFor(client, `document.querySelector("[data-slot='pay-experience-prompt']") ? "exp" : ""`);
  await assertNoOverflow(client, "experience");
  await evaluate(client, `document.querySelector("[data-shell='experience-skip']").click()`);
  await waitFor(client, `document.querySelector("[data-shell-screen='pay']") && document.body.innerText.includes("UnionPay РФ") ? "list" : ""`);
  const skipped = await evaluate(client, `(() => {
    const rows = JSON.parse(localStorage.getItem("ut.personal.payments") || "[]");
    return rows[0] ? rows[0].experience : "missing";
  })()`);
  if (skipped) throw new Error(`skip wrote an experience ${JSON.stringify(skipped)}`);
  await evaluate(client, `document.querySelector("[data-path='/pay/add']").click()`);
  await waitFor(client, `document.querySelector("[data-shell-form='pay-add']") ? "add2" : ""`);
  await evaluate(client, `document.querySelector("[data-shell='pay-kind'][data-id='app']").click()`);
  await waitFor(client, `document.querySelector("[data-shell='pay-system'][data-id='alipay']") ? "ali" : ""`);
  await evaluate(client, `document.querySelector("[data-shell='pay-system'][data-id='alipay']").click()`);
  await evaluate(client, `document.querySelector("[data-shell-form='pay-add']").requestSubmit()`);
  await waitFor(client, `document.querySelector("[data-slot='pay-experience-prompt']") ? "exp2" : ""`);
  await evaluate(client, `document.querySelector("[data-shell='experience-open']").click()`);
  await waitFor(client, `document.querySelector("[data-shell-form='pay-experience']") ? "form" : ""`);
  await assertNoOverflow(client, "experience-form");
  await evaluate(client, `(() => {
    const form = document.querySelector("[data-shell-form='pay-experience']");
    form.countryQuery.value = "Герма";
    form.countryQuery.dispatchEvent(new Event("input", { bubbles: true }));
    form.comment.value = "личный комментарий";
    return "q";
  })()`);
  await waitFor(client, `document.querySelector("[data-shell='experience-country']") ? "de" : ""`);
  await evaluate(client, `document.querySelector("[data-shell='experience-country']").click()`);
  await evaluate(client, `document.querySelector("[data-shell='experience-channel'][data-id='shops']").click()`);
  await evaluate(client, `document.querySelector("[data-shell='experience-result'][data-id='ok']").click()`);
  await evaluate(client, `document.querySelector("[data-shell-form='pay-experience']").requestSubmit()`);
  await waitFor(client, `document.body.innerText.includes("Опыт сохранён на этом устройстве.") ? "saved" : ""`);
  const stored = await evaluate(client, `(() => {
    const rows = JSON.parse(localStorage.getItem("ut.personal.payments") || "[]");
    return rows.map((item) => ({
      system: item.system,
      experience: item.experience,
      pan: item.pan || "",
      cvv: item.cvv || "",
    }));
  })()`);
  const ali = (stored || []).find((item) => item.system === "alipay");
  const union = (stored || []).find((item) => item.system === "unionpay");
  if (!ali || !ali.experience || !ali.experience.countries.includes("Германия") || !ali.experience.channels.includes("shops")) {
    throw new Error(`experience was not stored locally ${JSON.stringify(stored)}`);
  }
  if (!union || union.experience) throw new Error("skipped method gained an experience");
  if ((stored || []).some((item) => item.pan || item.cvv)) throw new Error("card secrets were stored");
  await evaluate(client, `document.querySelector(".ut-nav [data-path='/trip']").click()`);
  await waitFor(client, `document.querySelector("[data-path='/trip/pay']") ? "trip" : ""`);
  await evaluate(client, `document.querySelector("[data-path='/trip/pay']").click()`);
  await waitFor(client, `document.body.innerText.includes("Чем платить") && document.body.innerText.includes("Выберите разделы и поездку") ? "pay" : ""`);
  await assertNoOverflow(client, "trip-pay");
  await evaluate(client, `document.querySelector("[data-path='/guide/china/pay']").click()`);
  await waitFor(client, `document.body.innerText.includes("работает не везде, по отзывам") && document.body.innerText.includes("есть сведения") && document.body.innerText.includes("мало данных") && !document.body.innerText.includes("не сверено") ? "match" : ""`);
  await assertNoOverflow(client, "country-pay");
}

async function waitFor(client, expression) {
  const started = Date.now();
  while (Date.now() - started < 8000) {
    const probe = await client.send("Runtime.evaluate", { expression, returnByValue: true });
    if (probe.result && probe.result.value) return probe.result.value;
    await new Promise((resolve) => setTimeout(resolve, 80));
  }
  throw new Error(`timeout: ${expression}`);
}

async function exerciseMemo(client) {
  await evaluate(client, `document.querySelector(".ut-nav [data-path='/home']").click()`);
  await waitFor(client, `document.body.innerText.includes("Популярные страны") ? "home" : ""`);
  await evaluate(client, `location.hash = "#/offers"`);
  await waitFor(client, `location.hash === "#/" && document.body.innerText.includes("Популярные страны") ? "offers-home" : ""`);
  await evaluate(client, `location.hash = "#/promo"`);
  await waitFor(client, `location.hash === "#/" && document.body.innerText.includes("Популярные страны") ? "promo-home" : ""`);
  await evaluate(client, `document.querySelector(".ut-nav [data-path='/trip']").click()`);
  await waitFor(client, `document.querySelector("[data-shell-screen='trip']") ? "trip" : ""`);
  await evaluate(client, `document.querySelector("[data-path='/trip/pay']").click()`);
  await waitFor(client, `document.querySelector("[data-shell='save-open']") ? "pay" : ""`);
  await evaluate(client, `document.querySelector("[data-shell='save-open']").click()`);
  await waitFor(client, `document.querySelector("[data-id='pay'][aria-pressed='true']") ? "pre" : ""`);
  await evaluate(client, `document.querySelector("[data-shell='save-confirm']").click()`);
  await waitFor(client, `document.body.innerText.includes("Файл на устройстве") ? "saved" : ""`);
  const stored = await evaluate(client, `(() => {
    const trips = JSON.parse(localStorage.getItem("ut.personal.trips") || "[]");
    const memo = trips[0] && trips[0].memos && trips[0].memos[0];
    return memo ? { title: memo.title, created: memo.created, sections: memo.sections } : null;
  })()`);
  if (!stored || !String(stored.created).includes("2026") || !(stored.sections || []).includes("pay")) {
    throw new Error(`memo was not stored ${JSON.stringify(stored)}`);
  }
  await evaluate(client, `document.querySelector(".ut-nav [data-path='/profile']").click()`);
  await waitFor(client, `document.querySelector("[data-shell-screen='profile']") ? "profile" : ""`);
  await evaluate(client, `document.querySelector("[data-path='/trips']").click()`);
  await waitFor(client, `document.body.innerText.includes("Памятка") ? "listed" : ""`);
  await evaluate(client, `document.querySelector("[data-shell='back']").click()`);
  await evaluate(client, `document.querySelector("[data-shell='stories-open']").click()`);
  await waitFor(client, `document.querySelector("[data-story='1']") ? "again" : ""`);
  for (let step = 0; step < 7; step += 1) {
    await evaluate(client, `document.querySelector("[data-shell='story-next']").click()`);
  }
  await waitFor(client, `document.querySelector("[data-story='final']") ? "final" : ""`);
  const finalText = await evaluate(client, `document.body.innerText`);
  if (String(finalText).includes("8/8") || String(finalText).includes("Пропустить")) {
    throw new Error(`final story shows a counter or skip: ${finalText.slice(0, 180)}`);
  }
  await assertNoOverflow(client, "story-final");
  await evaluate(client, `document.querySelector("[data-shell='story-decline']").click()`);
  await waitFor(client, `document.querySelector("[data-shell-screen='profile']") ? "back" : ""`);
}

const profile = await mkdtemp(join(tmpdir(), "shell-console-"));
const chrome = spawn(chromeBin, [
  "--headless=new",
  "--no-sandbox",
  "--disable-gpu",
  "--disable-dev-shm-usage",
  "--remote-debugging-port=0",
  `--user-data-dir=${profile}`,
], { stdio: ["ignore", "ignore", "pipe"] });

let stderr = "";
try {
  const port = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`devtools timeout\n${stderr}`)), 15000);
    chrome.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
      const match = stderr.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
      if (match) {
        clearTimeout(timer);
        resolve(match[1]);
      }
    });
    chrome.on("exit", (code) => reject(new Error(`chrome exited ${code}\n${stderr}`)));
  });
  const created = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" });
  if (!created.ok) throw new Error(`json/new ${created.status}`);
  const tab = await created.json();
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve);
    ws.addEventListener("error", () => reject(new Error("websocket failed")));
  });
  const client = cdp(ws);
  await client.send("Page.enable");
  await client.send("Runtime.enable");
  await client.send("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await client.send("Page.navigate", { url: `${base}/miniapp/#/home` });
  await waitFor(client, `document.querySelector("[data-shell='story-skip']") ? "story" : ""`);
  await evaluate(client, `document.querySelector("[data-shell='story-skip']").click()`);
  const home = await waitFor(client, `document.body && document.body.innerText.includes("Шанхай") ? "home" : ""`);
  if (home !== "home") throw new Error("home did not show the demo trip");
  await client.send("Runtime.evaluate", { expression: `document.querySelector("[data-mode='empty']").click()` });
  await waitFor(client, `document.body.innerText.includes("Пока нет поездки") ? "empty" : ""`);
  await client.send("Runtime.evaluate", { expression: `document.querySelector("[data-mode='trip']").click()` });
  await waitFor(client, `document.body.innerText.includes("Москва → Шанхай") ? "trip" : ""`);
  await client.send("Runtime.evaluate", { expression: `document.querySelector(".ut-nav [data-path='/trip']").click()` });
  await waitFor(client, `document.querySelector("[data-shell-screen='trip']") ? "ok" : ""`);
  await exerciseTrip(client);
  await client.send("Runtime.evaluate", { expression: `document.querySelector(".ut-nav [data-path='/guide']").click()` });
  await waitFor(client, `document.querySelector("[data-shell='legend-open']") ? "ok" : ""`);
  await evaluate(client, `document.querySelector("[data-shell='legend-open']").click()`);
  await waitFor(client, `document.body.innerText.includes("официальный источник") ? "legend" : ""`);
  await evaluate(client, `document.querySelector("[data-shell='sheet-close']").click()`);
  await client.send("Runtime.evaluate", { expression: `document.querySelector("[data-path='/guide/china']").click()` });
  await waitFor(client, `document.querySelector("[data-shell-screen='country']") ? "ok" : ""`);
  await client.send("Runtime.evaluate", { expression: `document.querySelector("[data-path='/guide/china/transport']").click()` });
  await waitFor(client, `document.querySelector("[data-slot='guide-transport']") && document.body.innerText.includes("Пудун") ? "transport" : ""`);
  await assertNoOverflow(client, "guide-transport");
  await client.send("Runtime.evaluate", { expression: `location.hash = "#/guide/china/transport/buses"` });
  await waitFor(client, `document.body.innerText.includes("Автобус по городу") && document.body.innerText.includes("Линия Airport Link между PVG и SHA: 40 минут, полный проезд 26 юаней, поезда каждые 15 минут") && document.body.innerText.includes("наш замер 14.12.2026") && !document.body.innerText.includes("пока не проверено") ? "buses" : ""`);
  await assertNoOverflow(client, "buses");
  await client.send("Runtime.evaluate", { expression: `document.querySelector("[data-shell='back']").click()` });
  await waitFor(client, `document.querySelector("[data-slot='guide-transport']") ? "transport" : ""`);
  await client.send("Runtime.evaluate", { expression: `location.hash = "#/guide/china/transport/rental"` });
  await waitFor(client, `document.querySelector("[data-slot='transport-rental']") ? "rental" : ""`);
  await client.send("Runtime.evaluate", { expression: `document.querySelector("[data-shell='transport-card-city'][data-id='shanghai']").click()` });
  await waitFor(client, `document.body.innerText.includes("Аренда авто") && document.body.innerText.includes("как его получить в Шанхае") && document.body.innerText.includes("C2") && !document.body.innerText.includes("10 юаней") && !document.body.innerText.includes("Собираем данные по этому городу — добавим, как только сверим") && !document.body.innerText.includes("пока не проверено") ? "rental-shanghai" : ""`);
  await client.send("Runtime.evaluate", { expression: `[...document.querySelectorAll("summary")].find((el) => el.textContent.includes("Как получить разрешение")).click()` });
  await waitFor(client, `document.body.innerText.includes("Online learning") ? "rental-shanghai-how" : ""`);
  await client.send("Runtime.evaluate", { expression: `[...document.querySelectorAll("summary")].find((el) => el.textContent.includes("Где оформить")).click()` });
  await waitFor(client, `document.body.innerText.includes("Хунцяо") && !document.body.innerText.includes("10 юаней") ? "rental-shanghai-where" : ""`);
  await assertNoOverflow(client, "rental-shanghai");
  await client.send("Runtime.evaluate", { expression: `document.querySelector("[data-shell='transport-card-city'][data-id='beijing']").click()` });
  await waitFor(client, `document.body.innerText.includes("как его получить в Пекине") && !document.body.innerText.includes("Хунцяо") && !document.body.innerText.includes("Собираем данные по этому городу — добавим, как только сверим") ? "rental-beijing" : ""`);
  await client.send("Runtime.evaluate", { expression: `[...document.querySelectorAll("summary")].find((el) => el.textContent.includes("Как получить разрешение")).click()` });
  await waitFor(client, `document.body.innerText.includes("10 юаней за бланк") && document.body.innerText.includes("трёх рабочих дней") ? "rental-beijing-fee" : ""`);
  await client.send("Runtime.evaluate", { expression: `[...document.querySelectorAll("summary")].find((el) => el.textContent.includes("Где оформить")).click()` });
  await waitFor(client, `document.body.innerText.includes("Шоуду") ? "rental-beijing-where" : ""`);
  await assertNoOverflow(client, "rental-beijing");
  const tripsBackup = await evaluate(client, `localStorage.getItem("ut.personal.trips")`);
  await client.send("Runtime.evaluate", { expression: `document.querySelector(".ut-nav [data-path='/home']").click()` });
  await waitFor(client, `document.querySelector("[data-mode='empty']") ? "home" : ""`);
  await client.send("Runtime.evaluate", { expression: `document.querySelector("[data-mode='empty']").click()` });
  await waitFor(client, `document.body.innerText.includes("Пока нет поездки") ? "empty" : ""`);
  await client.send("Runtime.evaluate", { expression: `document.querySelector(".ut-nav [data-path='/guide']").click()` });
  await waitFor(client, `document.querySelector("[data-path='/guide/china']") ? "guide" : ""`);
  await client.send("Runtime.evaluate", { expression: `document.querySelector("[data-path='/guide/china']").click()` });
  await waitFor(client, `document.querySelector("[data-path='/guide/china/transport']") ? "country" : ""`);
  await client.send("Runtime.evaluate", { expression: `document.querySelector("[data-path='/guide/china/transport']").click()` });
  await waitFor(client, `document.querySelector("[data-slot='guide-transport']") ? "transport" : ""`);
  await client.send("Runtime.evaluate", { expression: `location.hash = "#/guide/china/transport/rental"` });
  await waitFor(client, `document.querySelector("[data-shell='transport-card-pick']") ? "pick" : ""`);
  await client.send("Runtime.evaluate", { expression: `document.querySelector("[data-shell='transport-card-pick']").click()` });
  await waitFor(client, `document.querySelector("[data-shell='transport-card-choose'][data-id='guangzhou']") ? "menu" : ""`);
  await client.send("Runtime.evaluate", { expression: `document.querySelector("[data-shell='transport-card-choose'][data-id='guangzhou']").click()` });
  await waitFor(client, `document.body.innerText.includes("Собираем данные по этому городу — добавим, как только сверим") && document.body.innerText.includes("По этому городу ещё нет местных сведений") && document.body.innerText.includes("C2") && document.body.innerText.includes("Нужна машина с водителем") && !document.body.innerText.includes("10 юаней") && !document.body.innerText.includes("Хунцяо") && !document.body.innerText.includes("пока не проверено") ? "rental-guangzhou" : ""`);
  await assertNoOverflow(client, "rental-guangzhou");
  await evaluate(client, `localStorage.setItem("ut.personal.trips", ${JSON.stringify(tripsBackup)})`);
  await client.send("Page.reload", { ignoreCache: true });
  await waitFor(client, `document.body.innerText.includes("как его получить в Пекине") && !document.body.innerText.includes("10 юаней") ? "rental" : ""`);
  await assertNoOverflow(client, "rental");
  await client.send("Runtime.evaluate", { expression: `document.querySelector("[data-shell='back']").click()` });
  await waitFor(client, `document.querySelector("[data-slot='guide-transport']") ? "transport" : ""`);
  await client.send("Runtime.evaluate", { expression: `document.querySelector("[data-shell='back']").click()` });
  await waitFor(client, `document.querySelector("[data-shell-screen='country']") ? "ok" : ""`);
  await client.send("Runtime.evaluate", { expression: `document.querySelector("[data-shell='back']").click()` });
  await waitFor(client, `document.querySelector("[data-shell-screen='guide']") ? "ok" : ""`);
  await client.send("Runtime.evaluate", { expression: `document.querySelector(".ut-nav [data-path='/profile']").click()` });
  await waitFor(client, `document.querySelector("[data-shell-screen='profile']") ? "ok" : ""`);
  await client.send("Runtime.evaluate", { expression: `document.querySelector("[data-path='/pay']").click()` });
  await waitFor(client, `document.body.innerText.includes("Мои способы оплаты") ? "ok" : ""`);
  await client.send("Runtime.evaluate", { expression: `document.querySelector("[data-shell='back']").click()` });
  await client.send("Runtime.evaluate", { expression: `document.querySelector("[data-path='/settings']").click()` });
  await waitFor(client, `document.querySelector("[data-shell-screen='settings']") ? "ok" : ""`);
  await client.send("Runtime.evaluate", { expression: `document.querySelector(".ut-support").click()` });
  await waitFor(client, `document.querySelector("[data-slot='support-new']") ? "ok" : ""`);
  const hidden = await client.send("Runtime.evaluate", {
    expression: `document.querySelector(".ut-support") ? "shown" : "hidden"`,
    returnByValue: true,
  });
  if (!hidden.result || hidden.result.value !== "hidden") throw new Error("support button stays visible while the support chat is open");
  const supportCopy = await client.send("Runtime.evaluate", {
    expression: `document.body.innerText.includes("Не пишите паспортные данные, номера карт и коды") && document.body.innerText.includes("Мои обращения") ? "ok" : "missing"`,
    returnByValue: true,
  });
  if (!supportCopy.result || supportCopy.result.value !== "ok") throw new Error("support chat is missing the personal-data warning or inbox link");
  await assertSupportComposerVisible(client, "support-new");
  await evaluate(client, `(() => {
    const original = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const url = String(input || "");
      if (url.includes("/api/miniapp/support-thread")) {
        const closed = url.includes("closed=1") || window.__utSupportClosed;
        return new Response(JSON.stringify({
          ticket: {
            id: "11111111-1111-1111-1111-111111111111",
            status: closed ? "closed" : "open",
            label: "Обращение #1",
          },
          messages: [{ id: 1, sender: "user", text: "Не проходит оплата", created_at: "2026-12-26T12:00:00Z" }],
        }), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      return original(input, init);
    };
    location.hash = "#/support/11111111-1111-1111-1111-111111111111";
    return "ok";
  })()`);
  await waitFor(client, `document.querySelector("[data-slot='support-thread'] .ut-support-composer") ? "ok" : ""`);
  await assertSupportComposerVisible(client, "support-thread");
  await evaluate(client, `(() => {
    window.__utSupportClosed = true;
    location.hash = "#/support";
    return "ok";
  })()`);
  await waitFor(client, `document.querySelector("[data-shell-screen='support']") ? "ok" : ""`);
  await evaluate(client, `location.hash = "#/support/11111111-1111-1111-1111-111111111111"`);
  await waitFor(client, `document.querySelector(".ut-support-closed .ut-support-reopen") ? "ok" : ""`);
  await assertSupportComposerVisible(client, "support-thread-closed");
  await evaluate(client, `location.hash = "#/settings"`);
  await waitFor(client, `document.querySelector("[data-shell-screen='settings']") && document.querySelector(".ut-support") ? "back" : ""`);
  const width = await client.send("Runtime.evaluate", {
    expression: `(() => {
      const doc = document.documentElement;
      const mark = document.querySelector(".ut-support-mark");
      const button = document.querySelector(".ut-support");
      const box = button.getBoundingClientRect();
      const glyph = mark.getBoundingClientRect();
      return {
        scrollWidth: doc.scrollWidth,
        clientWidth: doc.clientWidth,
        width: Math.round(box.width),
        height: Math.round(box.height),
        glyphCenter: Math.round(glyph.left + glyph.width / 2),
        buttonCenter: Math.round(box.left + box.width / 2),
      };
    })()`,
    returnByValue: true,
  });
  const measured = width.result && width.result.value;
  if (!measured || measured.scrollWidth > measured.clientWidth + 1) {
    throw new Error(`horizontal overflow ${JSON.stringify(measured)}`);
  }
  if (measured.width !== 48 || measured.height !== 48) {
    throw new Error(`support button size ${measured.width}x${measured.height}`);
  }
  if (Math.abs(measured.glyphCenter - measured.buttonCenter) > 1) {
    throw new Error(`question mark is off center ${JSON.stringify(measured)}`);
  }
  await exerciseProfile(client);
  await exercisePayments(client);
  await exerciseMemo(client);
  if (problems.length) throw new Error(problems.join("\n"));
  console.log(JSON.stringify({ ok: true, ...measured }));
  ws.close();
} finally {
  chrome.kill();
  await new Promise((resolve) => chrome.once("exit", resolve));
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}
