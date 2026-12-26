import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lineCheckLabel, shouldShowFact } from "../miniapp/js/fact_stamp.js";
import { pinStaleAsOf } from "../miniapp/js/fact_freshness.js";

pinStaleAsOf("2026-12-15");
import { buildMemo } from "../miniapp/js/memo_content.js";
import { buildMemoPdf, readMemoPdf } from "../miniapp/js/memo_pdf.js";
import { qrMatrix } from "../miniapp/js/qr_code.js";
import { renderStories } from "../miniapp/js/onboarding_stories.js";
import {
  LOYALTY_ALLIANCES,
  LOYALTY_CHECKED,
  LOYALTY_PROGRAMS,
  allianceIdFromSource,
  filterLoyalty,
  programTag,
  trustZone,
} from "../miniapp/js/loyalty_catalog.js";
import {
  CHINA_GUIDE,
  CHINA_RULES,
  PAYMENT_CATALOG,
  PAYMENT_CHECKED,
  deriveChinaPayment,
  searchCountries,
} from "../miniapp/js/payment_catalog.js";
import { factsFor } from "../miniapp/js/fact_scope.js";
import {
  TRANSPORT_CATALOG,
  TRANSPORT_UNKNOWN,
  deriveTransportCatalog,
  samplesLabel,
} from "../miniapp/js/transport_catalog.js";
import {
  filterPayments,
  groupPayments,
  matchMethod,
  readExperience,
  readPaymentMethod,
  sortPayments,
} from "../miniapp/js/payment_flow.js";
import { createPersonalStore, createMemoryBackend, PERSONAL_SECTIONS } from "../miniapp/js/personal_store.js";
import {
  cardLooksTypical,
  cardsWord,
  cycleSetting,
  normalizeSettings,
  readLoyaltyCard,
  readPassport,
  revokedPersonal,
} from "../miniapp/js/profile_flow.js";
import { GATHERING_COUNTRY_TEXT } from "../miniapp/js/gathering.js";
import { countryCover, countryHasFacts, hubTiles, sectionStamp } from "../miniapp/js/country_hub.js";
import { createNavHistory, noteNavHash, takeNavBack } from "../miniapp/js/shell.js";
import { parseShellRoute, backTarget, readTripForm, readTripEdit, retiredAdsPath } from "../miniapp/js/shell_router.js";
import { cleanSubId, partnerSubId, pickSubId } from "../miniapp/js/flow.js";
import { ticketVariants } from "../miniapp/js/ticket_link.js";
import { renderShell, shellState, formatStay, DEMO_TRIP, formatSupportWhen, formatSupportClock, formatSupportDayLabel, groupSupportMessages } from "../miniapp/js/shell_screens.js";
import {
  markSupportTicketSeen,
  readSupportSeen,
  supportTicketUnread,
  unreadSupportCount,
} from "../miniapp/js/support_send.js";
import { renderTransportCard } from "../miniapp/js/transport_screens.js";
import {
  applyChecks,
  assessFlightRows,
  checklistCaption,
  tripChecks,
} from "../miniapp/js/trip_flow.js";

const banned = ["supabase", "/api/", "OAG", "CAAC"];
for (const name of ["personal_store.js", "shell.js", "shell_screens.js", "shell_router.js", "trip_flow.js", "profile_flow.js", "loyalty_catalog.js", "payment_catalog.js", "payment_flow.js", "transport_catalog.js", "transport_screens.js", "fact_scope.js"]) {
  const text = readFileSync(new URL(`../miniapp/js/${name}`, import.meta.url), "utf8");
  for (const word of banned) assert.equal(text.includes(word), false, `${name} contains ${word}`);
  assert.equal(/fetch\s*\(/.test(text), false, `${name} fetches`);
}

assert.deepEqual(parseShellRoute(""), { name: "home", tab: "home", inner: false, slug: "" });
assert.deepEqual(parseShellRoute("#/trip"), { name: "trip", tab: "trip", inner: false, slug: "" });
assert.equal(parseShellRoute("#/pay").inner, true);
assert.equal(parseShellRoute("#/pay").tab, "profile");
assert.equal(parseShellRoute("#/settings").name, "settings");
assert.equal(parseShellRoute("#/settings/notifications").name, "settings-notifications");
assert.equal(parseShellRoute("#/settings/notifications").tab, "profile");
assert.equal(backTarget(parseShellRoute("#/settings/notifications")), "/settings");
assert.equal(parseShellRoute("#/guide/china").name, "country");
assert.equal(parseShellRoute("#/guide/china").slug, "china");
assert.equal(backTarget(parseShellRoute("#/settings")), "/profile");
assert.equal(backTarget(parseShellRoute("#/pay")), "/profile");
assert.equal(backTarget(parseShellRoute("#/guide/china")), "/guide");
const fromHome = createNavHistory("#/home");
noteNavHash(fromHome, "#/guide/china");
assert.equal(takeNavBack(fromHome, parseShellRoute("#/guide/china"), backTarget(parseShellRoute("#/guide/china"))), "/home");
const fromGuide = createNavHistory("#/guide");
noteNavHash(fromGuide, "#/guide/china");
assert.equal(takeNavBack(fromGuide, parseShellRoute("#/guide/china"), backTarget(parseShellRoute("#/guide/china"))), "/guide");
const directCountry = createNavHistory("#/guide/china");
assert.equal(takeNavBack(directCountry, parseShellRoute("#/guide/china"), backTarget(parseShellRoute("#/guide/china"))), "/guide");
const fromHomeInner = createNavHistory("#/home");
noteNavHash(fromHomeInner, "#/guide/china");
noteNavHash(fromHomeInner, "#/guide/china/transport");
assert.equal(takeNavBack(fromHomeInner, parseShellRoute("#/guide/china/transport"), backTarget(parseShellRoute("#/guide/china/transport"))), "/guide/china");
noteNavHash(fromHomeInner, "#/guide/china");
assert.equal(takeNavBack(fromHomeInner, parseShellRoute("#/guide/china"), backTarget(parseShellRoute("#/guide/china"))), "/home");
assert.equal(backTarget(parseShellRoute("#/home")), "");
assert.equal(parseShellRoute("#/unknown").name, "home");
assert.equal(parseShellRoute("#/support").name, "support");
assert.equal(parseShellRoute("#/support").tab, "profile");
assert.equal(backTarget(parseShellRoute("#/support")), "/profile");
assert.equal(parseShellRoute("#/support/11111111-1111-1111-1111-111111111111").name, "support-thread");
assert.equal(backTarget(parseShellRoute("#/support/11111111-1111-1111-1111-111111111111")), "/support");
assert.equal(parseShellRoute("#/support/new").name, "support-new");
assert.equal(parseShellRoute("#/support/new").inner, true);
assert.equal(backTarget(parseShellRoute("#/support/new")), "/support");
assert.equal(parseShellRoute("#/trips").name, "trips");
assert.equal(parseShellRoute("#/trips/feedback").name, "trips");
assert.equal(parseShellRoute("#/trips/feedback").feedback, true);
assert.equal(backTarget(parseShellRoute("#/trips/feedback")), "/profile");

assert.equal(formatStay("2026-12-12", "2026-12-20"), "12–20 декабря 2026");
assert.match(formatStay("2026-12-12", "2027-01-05"), /2026/);
assert.match(formatStay("2026-12-12", "2027-01-05"), /2027/);
assert.equal(formatStay("", ""), "Даты не указаны");

const bad = readTripForm({ origin: "Москва", destination: "", depart: "", ret: "" });
assert.match(bad.error, /даты/);
const early = readTripForm({ destination: "Шанхай", depart: "2026-12-20", ret: "2026-12-12" });
assert.match(early.error, /раньше/);
const saved = readTripForm({ origin: "Москва", destination: "Шанхай", depart: "2026-12-12", ret: "2026-12-20" });
assert.equal(saved.trip.destination, "Шанхай");
assert.match(saved.trip.depart, /^\d{4}-\d{2}-\d{2}$/);

const home = renderShell(shellState({
  route: parseShellRoute("#/home"),
  trips: [DEMO_TRIP],
  outside: true,
  demoPreview: true,
}));
assert.match(home, /Москва → Шанхай/);
assert.match(home, /12–20 декабря 2026/);
assert.match(home, /2 из 6/);
assert.match(home, /ut-support-mark">\?</);
assert.match(home, /Главная/);
assert.match(home, /Поездка/);
assert.match(home, /Справочник/);
assert.match(home, /Профиль/);
assert.match(home, /Шанхай, 12–20 декабря 2026/);
assert.equal(home.includes("Пример. Промокод условный"), false);
assert.equal(home.includes("сезонные темы"), false);
assert.equal(home.includes("Тема ·"), false);
assert.equal(home.includes('data-shell="theme-open"'), false);

const empty = renderShell(shellState({
  route: parseShellRoute("#/home"),
  trips: [],
  outside: true,
  demoPreview: true,
}));
assert.match(empty, /Пока нет поездки/);
assert.match(empty, /Добавить поездку/);
assert.equal(empty.includes("Москва → Шанхай"), false);

const toast = renderShell(shellState({
  route: parseShellRoute("#/support/new"),
  trips: [DEMO_TRIP],
  supportDraft: "кнопка не нажимается",
  supportShot: { name: "screen.png", dataUrl: "data:image/png;base64,aaa" },
  supportShots: [{ name: "screen.png", dataUrl: "data:image/png;base64,aaa", type: "image/png" }],
}));
assert.match(toast, /Поддержка/);
assert.match(toast, /Не пишите паспортные данные, номера карт и коды/);
assert.match(toast, /кнопка не нажимается/);
assert.match(toast, /screen\.png/);
assert.match(toast, /Убрать/);
assert.match(toast, /data-shell="support-send"/);
assert.match(toast, /Мои обращения/);
assert.match(toast, /data-slot="support-new"/);
assert.equal(toast.includes("ut-support-mark"), false);
assert.equal(toast.includes("Сообщить о проблеме"), false);
assert.equal(toast.includes("Скриншот сохранён"), false);
assert.equal(toast.includes("ut-nav"), false);
const supportSendSource = readFileSync(new URL("../miniapp/js/support_send.js", import.meta.url), "utf8");
assert.match(supportSendSource, /\/api\/miniapp\/support/);
assert.match(supportSendSource, /X-Telegram-Init-Data/);
assert.equal(supportSendSource.includes("supabase"), false);
const supportShellSource = readFileSync(new URL("../miniapp/js/shell.js", import.meta.url), "utf8");
assert.equal(supportShellSource.includes("Обращение отправлено"), true);
assert.equal(supportShellSource.includes("clearSupportDraft"), true);
assert.equal(supportShellSource.includes("sendSupportRequest"), true);
assert.match(supportShellSource, /go\("\/support\/new"\)/);
assert.match(supportShellSource, /supportFrom/);
assert.match(home, /ut-safe-top/);

const pay = renderShell(shellState({
  route: parseShellRoute("#/pay"),
  payments: [{ title: "Мир", detail: "Россия · физическая", bank: "Сбер", pan: "4111" }],
}));
for (const word of ["Сбер", "Тинькофф", "Т-Банк", "Альфа", "ВТБ", "OAG", "CAAC", "4111"]) {
  assert.equal(pay.includes(word), false, word);
}
assert.match(pay, /Мир/);
assert.match(pay, /Россия/);
assert.match(pay, /По платёжной системе/);

const guide = renderShell(shellState({ route: parseShellRoute("#/guide") }));
assert.match(guide, /data-shell="legend-open"/);
assert.equal(guide.includes("официальный источник"), false);
assert.match(guide, /ut-legend-foot/);
assert.match(guide, /ut-dot-green/);
assert.match(guide, /ut-dot-yellow/);
const guideLegend = renderShell(shellState({ route: parseShellRoute("#/guide"), sheet: "legend" }));
assert.match(guideLegend, /официальный источник/);
assert.match(guideLegend, /неофициальный \/ наш замер \/ опыт путешественников/);
assert.match(guideLegend, /риск/);
assert.match(guideLegend, /ut-dot-red/);

const profile = renderShell(shellState({
  route: parseShellRoute("#/profile"),
  passport: { citizenship: "РФ", expires: "2031-08-15", number: "4510 123456" },
}));
assert.match(profile, /15\.08\.2031/);
assert.match(profile, /Мои обращения/);
assert.match(profile, /Написать в поддержку/);
assert.match(profile, /data-path="\/support\/new"/);
assert.equal(profile.includes("4510"), false);
assert.equal(profile.includes("123456"), false);
const supportList = renderShell(shellState({
  route: parseShellRoute("#/support"),
  supportTickets: [{
    id: "11111111-1111-1111-1111-111111111111",
    code: "#S-111111",
    label: "Обращение #1 · 26.12.2026",
    title: "Обращение #1 · 26.12.2026",
    number: 1,
    status: "waiting_user",
    preview: "<script>alert(1)</script>",
  }],
}));
assert.match(supportList, /Мои обращения/);
assert.match(supportList, /Есть ответ/);
assert.match(supportList, /<span class="ut-row-title">Обращение #1 · 26\.12\.2026<\/span>/);
assert.equal(supportList.includes("#S-11111111-1111-1111-1111-111111111111"), false);
assert.equal(supportList.includes("<script>alert(1)</script>"), false);
assert.match(supportList, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
assert.match(supportList, /ut-support-badge/);
const supportThread = renderShell(shellState({
  route: parseShellRoute("#/support/11111111-1111-1111-1111-111111111111"),
  supportThread: {
    ticket: { id: "11111111-1111-1111-1111-111111111111", code: "#S-1", label: "Обращение #1 · 26.12.2026", title: "Обращение #1 · 26.12.2026", status: "open" },
    messages: [{ id: 1, sender: "user", text: "<b>hi</b>", has_screenshot: true }],
  },
}));
assert.match(supportThread, /Вопрос решён/);
assert.match(supportThread, /is-mine/);
assert.match(supportThread, /placeholder="Сообщение"/);
assert.match(supportThread, /Обращение #1 · 26\.12\.2026/);
assert.equal(supportThread.includes("<b>hi</b>"), false);
assert.match(supportThread, /data-support-media="1"/);
assert.match(supportThread, /ut-support-msg-shot/);
const supportLightbox = renderShell(shellState({
  route: parseShellRoute("#/support/11111111-1111-1111-1111-111111111111"),
  supportLightbox: "blob:preview",
  supportThread: {
    ticket: { id: "11111111-1111-1111-1111-111111111111", label: "Обращение #1 · 26.12.2026", status: "open" },
    messages: [{ id: 1, sender: "user", text: "фото", has_screenshot: true }],
  },
}));
assert.match(supportLightbox, /ut-support-lightbox/);
assert.match(supportLightbox, /Закрыть/);
assert.equal(supportThread.includes("ut-nav"), false);
assert.equal(supportThread.includes("ut-support-mark"), false);
assert.match(supportThread, /accept="image\/\*,application\/pdf"/);
assert.match(supportThread, /multiple/);
const timedThread = renderShell(shellState({
  route: parseShellRoute("#/support/11111111-1111-1111-1111-111111111111"),
  supportThread: {
    ticket: { id: "11111111-1111-1111-1111-111111111111", label: "Обращение #1 · 26.12.2026", status: "open" },
    messages: [{ id: 1, sender: "user", text: "фото", has_screenshot: true, created_at: "2026-12-25T22:30:00+00:00" }],
  },
}));
assert.equal(formatSupportWhen("2026-12-25T22:30:00+00:00"), "26.12.2026, 01:30");
assert.equal(formatSupportClock("2026-12-25T22:30:00+00:00"), "01:30");
assert.equal(formatSupportDayLabel("2026-12-25T22:30:00+00:00", new Date("2026-12-26T10:00:00+03:00")), "Сегодня");
assert.equal(formatSupportDayLabel("2026-12-24T22:30:00+00:00", new Date("2026-12-26T10:00:00+03:00")), "Вчера");
assert.equal(formatSupportDayLabel("2026-12-19T10:00:00+03:00", new Date("2026-12-26T10:00:00+03:00")), "19 декабря");
assert.match(timedThread, /01:30/);
assert.match(timedThread, /ut-support-msg-when/);
assert.match(timedThread, /ut-support-day/);
const albumGroups = groupSupportMessages([
  { id: 1, sender: "admin", text: "", has_screenshot: true, mime_type: "image/jpeg", created_at: "2026-12-26T10:00:00+00:00" },
  { id: 2, sender: "admin", text: "", has_screenshot: true, mime_type: "image/jpeg", created_at: "2026-12-26T10:00:20+00:00" },
  { id: 3, sender: "admin", text: "", has_screenshot: true, mime_type: "image/jpeg", created_at: "2026-12-26T10:00:40+00:00" },
]);
assert.equal(albumGroups.length, 1);
assert.equal(albumGroups[0].items.length, 3);
const albumThread = renderShell(shellState({
  route: parseShellRoute("#/support/11111111-1111-1111-1111-111111111111"),
  supportThread: {
    ticket: { id: "11111111-1111-1111-1111-111111111111", label: "Обращение #1 · 26.12.2026", status: "open" },
    messages: [
      { id: 1, sender: "admin", text: "", has_screenshot: true, mime_type: "image/jpeg", created_at: "2026-12-26T10:00:00+00:00" },
      { id: 2, sender: "admin", text: "", has_screenshot: true, mime_type: "image/jpeg", created_at: "2026-12-26T10:00:20+00:00" },
    ],
  },
}));
assert.match(albumThread, /ut-support-album/);
assert.match(albumThread, /is-album/);
const pdfThread = renderShell(shellState({
  route: parseShellRoute("#/support/11111111-1111-1111-1111-111111111111"),
  supportThread: {
    ticket: { id: "11111111-1111-1111-1111-111111111111", label: "Обращение #1 · 26.12.2026", status: "open" },
    messages: [{ id: 9, sender: "admin", text: "", has_screenshot: true, mime_type: "application/pdf", created_at: "2026-12-26T10:00:00+00:00" }],
  },
}));
assert.match(pdfThread, /PDF-документ/);
assert.match(pdfThread, /Скачать/);
assert.match(pdfThread, /ut-support-pdf-ico/);
assert.match(pdfThread, /data-shell="support-pdf-download"/);
const closedThread = renderShell(shellState({
  route: parseShellRoute("#/support/11111111-1111-1111-1111-111111111111"),
  supportThread: {
    ticket: { id: "11111111-1111-1111-1111-111111111111", label: "Обращение #1 · 26.12.2026", status: "closed" },
    messages: [{ id: 1, sender: "user", text: "готово", created_at: "2026-12-26T10:00:00+00:00" }],
  },
}));
assert.match(closedThread, /Обращение закрыто/);
assert.match(closedThread, /Возобновить обращение/);
assert.match(closedThread, /ut-support-reopen/);
assert.equal(closedThread.includes("ut-sheet-ok"), false);
assert.equal(closedThread.includes("Вопрос решён"), false);
assert.match(supportSendSource, /support-reopen/);
assert.match(supportSendSource, /application\/pdf/);
assert.match(supportShellSource, /disableVerticalSwipes/);
assert.match(supportShellSource, /scrollIntoView\(\{ block: "nearest" \}\)/);
assert.match(supportShellSource, /visualViewport/);
assert.match(supportShellSource, /syncSupportViewport/);
assert.match(supportShellSource, /feed\.scrollTop = feed\.scrollHeight/);

const settings = renderShell(shellState({ route: parseShellRoute("#/settings") }));
assert.match(settings, /Настройки/);
assert.match(settings, /Отозвать согласие/);
assert.match(settings, /data-shell="back"/);
assert.match(settings, /data-path="\/settings\/notifications"/);
assert.match(settings, /Бот в Telegram · 5 из 5/);
const notifyScreen = renderShell(shellState({ route: parseShellRoute("#/settings/notifications") }));
assert.match(notifyScreen, /Уведомления в боте Telegram/);
assert.match(notifyScreen, /Новая страна/);
assert.match(notifyScreen, /Срок паспорта/);
assert.match(notifyScreen, /data-shell="notify-master"/);
assert.match(notifyScreen, /data-id="passport_expiry"/);

const hostile = renderShell(shellState({
  route: { name: "country", tab: "guide", inner: true, slug: `"><img` },
  trips: [{ ...DEMO_TRIP, destination: "<script>" }],
}));
assert.equal(hostile.includes("<img"), false);
assert.equal(hostile.includes("<script>"), false);

const local = createMemoryBackend();
const cloud = {
  fail: false,
  data: {},
  getItem(key, cb) {
    if (this.fail) cb("down");
    else cb(null, Object.prototype.hasOwnProperty.call(this.data, key) ? this.data[key] : null);
  },
  setItem(key, value, cb) {
    if (this.fail) cb("down");
    else {
      this.data[key] = value;
      cb(null);
    }
  },
  removeItem(key, cb) {
    delete this.data[key];
    cb(null);
  },
};
const store = createPersonalStore({ cloud, local });
assert.equal(store.kind, "cloud");
await store.write("trips", [DEMO_TRIP]);
assert.match(cloud.data["ut.personal.trips"], /Шанхай/);
const readBack = await store.read("trips");
assert.equal(readBack[0].destination, "Шанхай");
cloud.fail = true;
await store.write("settings", { language: "Русский" });
const settingsRow = await store.read("settings");
assert.equal(settingsRow.language, "Русский");
cloud.fail = false;
await store.remove("trips");
assert.equal(await store.read("trips"), null);
assert.equal(await store.read("settings").then((row) => row.language), "Русский");
assert.equal(PERSONAL_SECTIONS.includes("passport"), true);
await assert.rejects(() => createPersonalStore({ local: createMemoryBackend(), cloud: null }).read("secret"));

assert.deepEqual(parseShellRoute("#/trip"), { name: "trip", tab: "trip", inner: false, slug: "" });
assert.equal(parseShellRoute("#/trip/flight-add").name, "flight-add");
assert.equal(parseShellRoute("#/trip/flight-add").inner, true);
assert.equal(parseShellRoute("#/trip/flight-add").tab, "trip");
assert.equal(parseShellRoute("#/trip/edit").name, "trip-edit");
assert.equal(parseShellRoute("#/trip/pay").name, "trip-pay");
assert.equal(parseShellRoute("#/trip/transport").name, "trip-transport");
assert.equal(parseShellRoute("#/trip/checklist").name, "trip-checklist");
assert.equal(backTarget(parseShellRoute("#/trip/flight-add")), "/trip");
assert.equal(backTarget(parseShellRoute("#/trip/pay")), "/trip");
assert.equal(backTarget(parseShellRoute("#/trip/transport")), "/trip");
assert.equal(backTarget(parseShellRoute("#/trip/checklist")), "/trip");
assert.equal(backTarget(parseShellRoute("#/trip/edit")), "/trip");
assert.equal(backTarget(parseShellRoute("#/trip")), "");

const stay = "12–20 декабря 2026";
const baseTrip = { ...DEMO_TRIP, checks: ["entry", "docs"], flights: [] };
function flightHtml(draft, flights) {
  return renderShell(shellState({
    route: parseShellRoute("#/trip/flight-add"),
    trips: [{ ...baseTrip, flights: flights || [] }],
    flightDraft: draft,
  }));
}

const emptyFlight = flightHtml([
  { number: "", date: "", legId: "" },
  { number: "", date: "", legId: "" },
]);
assert.match(emptyFlight, /Формат номера: SU 204/);
assert.match(emptyFlight, /К поездке Москва → Шанхай, 12–20 декабря 2026/);
assert.match(emptyFlight, /is-idle/);
assert.equal(emptyFlight.includes("Неверный формат"), false);
assert.equal(emptyFlight.includes("Укажите дату вылета"), false);

const badNumber = assessFlightRows([{ number: "СУ 204", date: "12.12.2026", legId: "" }], baseTrip, stay);
assert.equal(badNumber.canSave, false);
assert.equal(badNumber.rows[0].formatError, true);
const badNumberHtml = flightHtml([{ number: "СУ 204", date: "12.12.2026", legId: "" }]);
assert.match(badNumberHtml, /Неверный формат\. Пример: SU 204/);
assert.match(badNumberHtml, /is-bad/);
assert.match(badNumberHtml, /is-idle/);
assert.equal(badNumberHtml.includes("<img"), false);

const missingDate = assessFlightRows([{ number: "SU 204", date: "", legId: "" }], baseTrip, stay);
assert.equal(missingDate.canSave, false);
assert.equal(missingDate.rows[0].dateError, true);
assert.match(flightHtml([{ number: "SU 204", date: "", legId: "" }]), /Укажите дату вылета/);

const unknown = assessFlightRows([{ number: "mu510", date: "12.12.2026", legId: "" }], baseTrip, stay);
assert.equal(unknown.canSave, true);
assert.equal(unknown.rows[0].unverified, true);
assert.equal(unknown.rows[0].number, "MU 510");
assert.equal(unknown.ready[0].from, "");
assert.equal(unknown.ready[0].sample, false);
const unknownHtml = flightHtml([{ number: "MU 510", date: "12.12.2026", legId: "" }]);
assert.match(unknownHtml, /сведения не сверены/);
assert.match(unknownHtml, /ut-dot-yellow/);
assert.equal(unknownHtml.includes("is-idle"), false);
assert.equal(unknownHtml.includes("OAG"), false);

const outside = assessFlightRows([{ number: "MU 510", date: "21.12.2026", legId: "" }], baseTrip, stay);
assert.equal(outside.canSave, true);
assert.equal(outside.rows[0].outside, true);
assert.match(flightHtml([{ number: "MU 510", date: "21.12.2026", legId: "" }]), /Дата вне поездки 12–20 декабря 2026\. Сохранить можно\./);

const legs = assessFlightRows([{ number: "SU 204", date: "12.12.2026", legId: "kzn-sha" }], baseTrip, stay);
assert.equal(legs.canSave, true);
assert.equal(legs.rows[0].legs.length, 2);
assert.equal(legs.ready[0].from, "Казань");
assert.equal(legs.ready[0].to, "Шанхай");
assert.equal(legs.ready[0].sample, true);
const legsHtml = flightHtml([{ number: "SU 204", date: "12.12.2026", legId: "kzn-sha" }]);
assert.match(legsHtml, /Пример, не расписание/);
assert.match(legsHtml, /Москва — Казань/);
assert.match(legsHtml, /Казань — Шанхай/);
assert.equal(legsHtml.includes("is-idle"), false);

const otherDay = assessFlightRows([{ number: "SU 204", date: "13.12.2026", legId: "" }], baseTrip, stay);
assert.equal(otherDay.rows[0].duplicate, false);
assert.equal(otherDay.rows[0].legs.length, 0);
assert.equal(otherDay.canSave, true);
const thirdLeg = assessFlightRows([
  { number: "SU 204", date: "12.12.2026", legId: "" },
  { number: "MU 510", date: "20.12.2026", legId: "" },
  { number: "TK 400", date: "16.12.2026", legId: "" },
], baseTrip, stay);
assert.equal(thirdLeg.rows[2].label, "Пересадка / участок 3");

const savedFlight = { id: "flt-1", number: "SU 204", date: "2026-12-12", from: "Казань", to: "Шанхай", sample: true };
const duplicate = assessFlightRows(
  [{ number: "SU 204", date: "12.12.2026", legId: "" }],
  { ...baseTrip, flights: [savedFlight] },
  stay,
);
assert.equal(duplicate.canSave, true);
assert.equal(duplicate.rows[0].duplicate, true);
const duplicateHtml = flightHtml([{ number: "SU 204", date: "12.12.2026", legId: "" }], [savedFlight]);
assert.match(duplicateHtml, /Этот рейс уже есть в поездке/);
assert.equal(duplicateHtml.includes("is-idle"), false);
const sameNumberOtherDate = assessFlightRows(
  [{ number: "SU 204", date: "13.12.2026", legId: "" }],
  { ...baseTrip, flights: [savedFlight] },
  stay,
);
assert.equal(sameNumberOtherDate.rows[0].duplicate, false);
assert.equal(sameNumberOtherDate.canSave, true);

const edited = readTripEdit({
  origin: "Москва",
  destination: "Пекин",
  country: "Китай",
  depart: "2026-12-12",
  ret: "2026-12-20",
}, { ...baseTrip, flights: [savedFlight], checks: ["entry", "docs"] });
assert.equal(edited.trip.destination, "Пекин");
assert.equal(edited.trip.country, "Китай");
assert.equal(edited.trip.flights[0].id, "flt-1");
assert.deepEqual(edited.trip.checks, ["entry", "docs"]);

const marked = applyChecks(baseTrip, ["entry", "docs", "insurance"]);
assert.equal(marked.stepsDone, 3);
assert.equal(checklistCaption(marked), "Шаг 4 из 6: оплата");
const progressStore = createPersonalStore({ local: createMemoryBackend(), cloud: null });
await progressStore.write("trips", [marked]);
const storedTrips = await progressStore.read("trips");
assert.deepEqual(tripChecks(storedTrips[0]), ["entry", "docs", "insurance"]);
const homeProgress = renderShell(shellState({
  route: parseShellRoute("#/home"),
  trips: storedTrips,
}));
const tripProgress = renderShell(shellState({
  route: parseShellRoute("#/trip"),
  trips: storedTrips,
}));
assert.match(homeProgress, /3 из 6/);
assert.match(tripProgress, /3 из 6/);
assert.match(tripProgress, /SU 204|Добавьте рейс|Шаг 4 из 6/);
assert.match(tripProgress, /data-path="\/trip\/pay"/);
assert.match(tripProgress, /data-path="\/trip\/transport"/);
assert.match(tripProgress, /data-path="\/guide\/china\/entry"/);
assert.match(tripProgress, /data-path="\/guide\/china\/link"/);
assert.match(tripProgress, /data-path="\/guide\/china\/insurance"/);
assert.match(tripProgress, /data-shell="memo-quick"/);
assert.match(tripProgress, /Скачать PDF-памятку/);
assert.match(tripProgress, /Настроить разделы/);
assert.match(tripProgress, /data-shell="save-trip"/);

const withFlight = [{ ...marked, flights: [savedFlight] }];
await progressStore.write("trips", withFlight);
const viewed = renderShell(shellState({
  route: parseShellRoute("#/trip"),
  trips: await progressStore.read("trips"),
}));
assert.match(viewed, /SU 204 · 12\.12\.2026/);
assert.match(viewed, /Казань — Шанхай/);
assert.match(viewed, /Пример, не расписание/);
assert.match(viewed, /Удалить/);
assert.match(viewed, /сведения не сверены/);
const removed = withFlight[0].flights.filter((item) => item.id !== "flt-1");
await progressStore.write("trips", [{ ...withFlight[0], flights: removed }]);
const afterDelete = renderShell(shellState({
  route: parseShellRoute("#/trip"),
  trips: await progressStore.read("trips"),
}));
assert.equal(afterDelete.includes("SU 204 · 12.12.2026"), false);

const paySlot = renderShell(shellState({
  route: parseShellRoute("#/trip/pay"),
  trips: [baseTrip],
}));
assert.match(paySlot, /data-slot="trip-pay"/);
assert.match(paySlot, /ut-timeline/);
assert.match(paySlot, /Привяжите карту/);
assert.match(paySlot, /Москва · Шанхай · Китай/);
assert.match(paySlot, /12–20 декабря 2026/);
assert.match(paySlot, /data-shell="back"/);
for (const word of ["OAG", "CAAC"]) {
  assert.equal(paySlot.includes(word), false, word);
}
assert.match(paySlot, /Т-Банк/);
assert.match(paySlot, /ВТБ/);
assert.equal(paySlot.includes("4 500"), false);
assert.equal(paySlot.includes("6 000"), false);

const emptyTrip = renderShell(shellState({
  route: parseShellRoute("#/trip"),
  trips: [],
  outside: true,
  demoPreview: true,
}));
assert.match(emptyTrip, /Пока нет поездки/);
assert.match(emptyTrip, /Сохранить поездку/);
assert.match(emptyTrip, /Нет поездок/);

const hostileTrip = renderShell(shellState({
  route: parseShellRoute("#/trip"),
  trips: [{ ...DEMO_TRIP, destination: "<script>", country: "<img>", flights: [{ id: "x", number: "MU 1", date: "2026-12-12", from: "<img src=x>", to: "Шанхай" }] }],
}));
assert.equal(hostileTrip.includes("<script>"), false);
assert.equal(hostileTrip.includes("<img"), false);

const beforeProfile = renderShell(shellState({ route: parseShellRoute("#/profile") }));
assert.match(beforeProfile, /Добавить паспорт/);
assert.match(beforeProfile, /Добавить способы оплаты/);
assert.match(beforeProfile, /Добавить карту миль авиакомпании/);
assert.equal(beforeProfile.includes("Отправлено в чат"), false);
assert.equal(beforeProfile.includes("Добавить номера программ"), false);
assert.equal(beforeProfile.includes("15.08.2031"), false);

const counted = renderShell(shellState({
  route: parseShellRoute("#/profile"),
  passport: { citizenship: "РФ", expires: "2031-08-15", given: "IVAN", surname: "IVANOV" },
  loyalty: [
    { id: "1", program: "Miles&Smiles", number: "9988777390", allianceId: "star" },
    { id: "2", program: "Privilege Club", number: "1122331564", allianceId: "one" },
  ],
}));
assert.match(counted, /2 карты/);
assert.match(counted, /карты миль авиакомпаний/);
assert.equal(counted.includes("Отправлено в чат"), false);
assert.equal(counted.includes("9988777390"), false);
assert.equal(counted.includes("1122331564"), false);
assert.equal(cardsWord(1), "1 карта");
assert.equal(cardsWord(5), "5 карт");

const emptyPassport = readPassport({ citizenship: "РФ", given: "", surname: "", expires: "" }, { today: "2026-11-27", needConsent: true });
assert.match(emptyPassport.errors.given, /латиницей/);
assert.match(emptyPassport.errors.expires, /годом/);
assert.match(emptyPassport.errors.consent, /устройстве/);
const cyrillic = readPassport({ citizenship: "РФ", given: "Иван", surname: "IVANOV", expires: "2031-08-15", consent: true }, { today: "2026-11-27" });
assert.match(cyrillic.errors.given, /латиница/);
const expired = readPassport({ citizenship: "РФ", given: "IVAN", surname: "IVANOV", expires: "2020-01-01", consent: true }, { today: "2026-11-27" });
assert.match(expired.errors.expires, /прошёл/);
const passportOk = readPassport({
  citizenship: "Другое",
  citizenshipOther: "Армения",
  given: "ivan",
  surname: "ivanov",
  number: "4510 123456",
  expires: "2031-08-15",
  consent: true,
}, { today: "2026-11-27", needConsent: true });
assert.equal(passportOk.passport.citizenship, "Армения");
assert.equal(passportOk.passport.given, "IVAN");
assert.equal(passportOk.passport.number, "4510 123456");

const passportScreen = renderShell(shellState({
  route: parseShellRoute("#/passport"),
  passportDraft: {
    citizenship: "РФ",
    given: "<img>",
    surname: "",
    number: "",
    expires: "",
    errors: { given: "Укажите имя латиницей.", surname: "<script>" },
  },
}));
assert.match(passportScreen, /Укажите имя латиницей/);
assert.match(passportScreen, /is-bad/);
assert.match(passportScreen, /ut-err/);
assert.equal(passportScreen.includes("<img>"), false);
assert.equal(passportScreen.includes("<script>"), false);
assert.match(passportScreen, /data-slot="passport"/);
assert.match(passportScreen, /data-shell="back"/);
assert.match(passportScreen, /Серия и номер/);
assert.equal(passportScreen.includes("Номер и серия"), false);
assert.match(passportScreen, /data-copy-from="given"/);
assert.match(passportScreen, /data-copy-from="surname"/);
assert.match(passportScreen, /data-copy-from="number"/);
assert.match(passportScreen, /ut-copy-btn/);
assert.equal(passportScreen.includes(">Скопировать<"), false);

const kept = revokedPersonal({
  trips: [DEMO_TRIP],
  passport: { citizenship: "РФ" },
  loyalty: [{ id: "1", number: "9988777390" }],
  payments: [{ title: "Мир" }],
  settings: { language: "Русский", consentAt: "2026-11-01", nameOrder: "family" },
});
assert.equal(kept.passport, null);
assert.deepEqual(kept.loyalty, []);
assert.deepEqual(kept.payments, []);
assert.equal(kept.trips[0].destination, "Шанхай");
assert.equal(kept.settings.consentAt, "");
assert.equal(kept.settings.language, "Русский");
assert.equal(kept.settings.nameOrder, "family");
const revokeSheet = renderShell(shellState({
  route: parseShellRoute("#/settings"),
  sheet: "revoke",
  settings: { consentAt: "2026-11-01" },
}));
assert.match(revokeSheet, /Отозвать согласие\?/);
assert.match(revokeSheet, /Достижения и поездки сохранятся/);
assert.equal(cycleSetting({ currency: "Рубли" }, "currency").currency, "Доллары США");
assert.equal(cycleSetting({ notifications: "Выключены" }, "notifications").notifications, "Выключены");
assert.equal(cycleSetting({ theme: "Светлая" }, "theme").theme, "Тёмная");
assert.equal(cycleSetting({ theme: "Тёмная" }, "theme").theme, "Хвойный Алтай");
assert.equal(cycleSetting({ theme: "Хвойный Алтай" }, "theme").theme, "Светлая");
assert.equal(normalizeSettings({ theme: "Новогодняя" }).theme, "Хвойный Алтай");
assert.equal(normalizeSettings({ theme: "Хвойный Алтай" }).theme, "Хвойный Алтай");
assert.equal(normalizeSettings({ theme: "Тёмная" }).theme, "Тёмная");
assert.equal(normalizeSettings({ theme: "Обычная" }).theme, "Светлая");
assert.equal(normalizeSettings({ theme: "Светлая" }).theme, "Светлая");
assert.equal(normalizeSettings({ theme: "Хэллоуин" }).theme, "Светлая");
assert.equal(normalizeSettings({}).theme, "Светлая");
const newYearHome = renderShell(shellState({
  route: parseShellRoute("#/home"),
  trips: [DEMO_TRIP],
  settings: { theme: "Новогодняя" },
}));
assert.equal(newYearHome.includes("Тема ·"), false);
assert.equal(newYearHome.includes("Пример. Промокод условный"), false);
const newYearSettings = renderShell(shellState({
  route: parseShellRoute("#/settings"),
  settings: { theme: "Новогодняя" },
}));
assert.match(newYearSettings, /Хвойный Алтай/);
assert.match(newYearSettings, /data-shell="theme-open"/);
assert.match(newYearSettings, /Приложение/);
assert.match(newYearSettings, /Дополнительно/);
assert.equal(newYearSettings.includes("ut-switch"), false);
const themeSheet = renderShell(shellState({
  route: parseShellRoute("#/settings"),
  sheet: "theme",
  settings: { theme: "Хвойный Алтай" },
}));
assert.match(themeSheet, /Тема оформления/);
assert.match(themeSheet, /data-shell="theme-set"/);
assert.match(themeSheet, /data-id="Светлая"/);
assert.match(themeSheet, /data-id="Тёмная"/);
assert.match(themeSheet, /data-id="Хвойный Алтай"/);
assert.match(profile, /Приложение/);
assert.match(profile, /Поддержка/);
assert.match(profile, /Написать в поддержку/);
assert.match(profile, /Мои обращения/);
const searchAli = renderShell(shellState({
  route: parseShellRoute("#/home"),
  trips: [DEMO_TRIP],
  query: "Alipay",
}));
assert.match(searchAli, /Оплата/);
assert.match(searchAli, /data-path="\/guide\/china\/pay"/);
assert.equal(searchAli.includes("Ничего не нашли"), false);
const searchCity = renderShell(shellState({
  route: parseShellRoute("#/home"),
  trips: [DEMO_TRIP],
  query: "Пекин",
}));
assert.match(searchCity, /Китай/);
assert.equal(searchCity.includes("Ничего не нашли"), false);
const searchGuide = renderShell(shellState({
  route: parseShellRoute("#/guide"),
  trips: [DEMO_TRIP],
  query: "eSIM",
}));
assert.match(searchGuide, /Связь/);
assert.match(searchGuide, /data-path="\/guide\/china\/link"/);
assert.equal(searchGuide.includes("Ничего не нашли"), false);
const searchTaxi = renderShell(shellState({
  route: parseShellRoute("#/guide"),
  query: "такси",
}));
assert.match(searchTaxi, /Такси/);
assert.match(searchTaxi, /data-path="\/guide"/);
assert.equal(kept.settings.notificationPrefs.enabled, true);
assert.equal(kept.settings.notifications, "Бот в Telegram · 5 из 5");

const loyaltyJson = JSON.parse(readFileSync(new URL("../database/data/loyalty_programs.json", import.meta.url), "utf8"));
assert.equal(loyaltyJson.alliances.length, 4);
assert.equal(LOYALTY_ALLIANCES.length, 4);
assert.equal(loyaltyJson.programs.length, 16);
assert.equal(LOYALTY_PROGRAMS.length, 16);
for (const source of loyaltyJson.alliances) {
  const id = source.name === "Без альянса" ? "out" : allianceIdFromSource(source.name);
  const row = LOYALTY_ALLIANCES.find((item) => item.id === id);
  assert.equal(row.name, source.name);
  assert.deepEqual(row.members, source.our_members);
}
for (const source of loyaltyJson.programs) {
  const row = LOYALTY_PROGRAMS.find((item) => item.iata === source.iata);
  assert.ok(row, source.iata);
  assert.equal(row.airline, source.airline);
  assert.equal(row.program, source.program);
  assert.equal(row.allianceId, allianceIdFromSource(source.alliance));
  assert.equal(row.zone, trustZone(source));
  assert.equal(row.tag, programTag(source));
  assert.equal(source.checked, LOYALTY_CHECKED);
}
assert.equal(LOYALTY_PROGRAMS.filter((item) => item.zone === "green").length > 0, true);
assert.equal(LOYALTY_PROGRAMS.some((item) => item.zone === "red"), false);

const found = renderShell(shellState({
  route: parseShellRoute("#/guide/airlines"),
  query: "Turkish",
}));
assert.match(found, /Miles&amp;Smiles/);
assert.match(found, /ut-dot-yellow/);
assert.match(found, /data-shell="legend-open"/);
assert.equal(found.includes("Pegasus"), false);
const ajetScreen = renderShell(shellState({
  route: parseShellRoute("#/guide/airlines"),
  query: "AJet",
}));
assert.match(ajetScreen, /AJet/);
assert.match(ajetScreen, /мало данных/);
assert.equal(ajetScreen.includes("своя программа"), false);
assert.equal(ajetScreen.includes("не проверено"), false);
assert.equal(ajetScreen.includes("не сверено"), false);
assert.equal(LOYALTY_PROGRAMS.find((item) => item.id === "ajet").program.includes("не проверено"), true);
assert.equal(parseShellRoute("#/guide/airlines").name, "loyalty-ref");
assert.equal(parseShellRoute("#/guide/airlines").tab, "guide");
assert.equal(backTarget(parseShellRoute("#/guide/airlines")), "/guide");
const green = renderShell(shellState({
  route: parseShellRoute("#/guide/airlines"),
  query: "Qatar",
}));
assert.match(green, /Privilege Club/);
assert.match(green, /ut-dot-green/);
const sky = renderShell(shellState({
  route: parseShellRoute("#/guide/airlines"),
  alliance: "sky",
}));
assert.match(sky, /Аэрофлот Бонус/);
assert.equal(sky.includes("членство приостановлено с 2022"), false);
assert.equal(sky.includes("вышла из SkyTeam"), false);
assert.equal(sky.includes("Miles&amp;Smiles"), false);
assert.equal(filterLoyalty("нет такой", "").length, 0);

const card = readLoyaltyCard({
  programId: "turkish-airlines",
  number: "9988 7773 90",
  given: "ivan",
  surname: "ivanov",
  note: "золото",
  consent: true,
}, {
  program: LOYALTY_PROGRAMS.find((item) => item.id === "turkish-airlines"),
  existing: [],
  needConsent: true,
});
assert.equal(card.card.number, "9988777390");
assert.equal(card.card.given, "IVAN");
assert.equal(card.card.allianceId, "star");
const clash = readLoyaltyCard({ programId: "air-china", number: "12345678", consent: true }, {
  program: LOYALTY_PROGRAMS.find((item) => item.id === "air-china"),
  existing: [{ id: "old", allianceId: "star" }],
});
assert.match(clash.errors.program, /альянс/);
const custom = readLoyaltyCard({ programId: "custom", custom: "", number: "" }, { needConsent: false });
assert.match(custom.errors.custom, /название/);
assert.match(custom.errors.number, /номер/i);

const wallet = renderShell(shellState({
  route: parseShellRoute("#/loyalty"),
  loyalty: [{ ...card.card, id: "tk1" }],
  passport: { given: "IVAN", surname: "IVANOV", citizenship: "РФ", expires: "2031-08-15" },
}));
assert.match(wallet, /•••• 7390/);
assert.match(wallet, /aria-expanded="false"/);
assert.match(wallet, /⌄/);
assert.match(wallet, /data-airline-logo="TK"/);
assert.equal(wallet.includes("IVAN IVANOV"), false);
assert.equal(wallet.includes("Удалить"), false);
assert.match(wallet, /Что такое альянс/);
assert.equal(wallet.includes("9988777390"), false);
assert.equal(wallet.includes("ut-dot"), false);
assert.match(wallet, /data-slot="loyalty"/);
assert.match(wallet, /Добавить карту миль авиакомпании/);
const walletOpen = renderShell(shellState({
  route: parseShellRoute("#/loyalty"),
  loyalty: [{ ...card.card, id: "tk1" }],
  loyaltyOpenId: "tk1",
  passport: { given: "IVAN", surname: "IVANOV", citizenship: "РФ", expires: "2031-08-15" },
}));
assert.match(walletOpen, /aria-expanded="true"/);
assert.match(walletOpen, /⌃/);
assert.match(walletOpen, /9988777390/);
assert.match(walletOpen, /IVAN IVANOV/);
assert.match(walletOpen, /Удалить/);
assert.match(walletOpen, /Изменить/);
assert.match(walletOpen, /data-shell="copy-card"/);
assert.match(walletOpen, /ut-copy-btn/);
assert.equal(walletOpen.includes(">Скопировать<"), false);
assert.equal(cardLooksTypical("TK508586321"), true);
assert.equal(cardLooksTypical("9988777390"), true);
assert.equal(cardLooksTypical("12"), false);
assert.equal(parseShellRoute("#/loyalty/add").name, "loyalty-add");
assert.equal(backTarget(parseShellRoute("#/loyalty/add")), "/loyalty");
const addForm = renderShell(shellState({
  route: parseShellRoute("#/loyalty/add"),
  loyaltyDraft: { programId: "", number: "", errors: { program: "Выберите программу.", number: "Введите номер карты полностью." } },
}));
assert.match(addForm, /Выберите программу/);
assert.match(addForm, /Введите номер карты полностью/);
assert.match(addForm, /Своя программа/);
assert.match(addForm, /is-bad/);

assert.equal(parseShellRoute("#/pay/add").name, "pay-add");
assert.equal(parseShellRoute("#/pay/add").tab, "profile");
assert.equal(backTarget(parseShellRoute("#/pay/add")), "/pay");
assert.equal(parseShellRoute("#/pay/experience").name, "pay-experience");
assert.equal(backTarget(parseShellRoute("#/pay/experience")), "/pay");
assert.equal(parseShellRoute("#/guide/china/pay").name, "country-pay");
assert.equal(parseShellRoute("#/guide/china/pay").slug, "china");
assert.equal(parseShellRoute("#/guide/china/pay").tab, "guide");
assert.equal(backTarget(parseShellRoute("#/guide/china/pay")), "/guide/china");
assert.equal(parseShellRoute("#/guide/china").name, "country");

const missingSystem = readPaymentMethod({
  kind: "card",
  country: "Россия",
  format: "physical",
  title: "Мир",
  consent: true,
}, { needConsent: true });
assert.match(missingSystem.errors.system, /платёжную систему/);
const longTitle = "Основная карта для путешествий!";
assert.equal([...longTitle].length, 31);
const tooLong = readPaymentMethod({
  kind: "card",
  system: "mir",
  country: "Россия",
  format: "physical",
  title: longTitle,
  consent: true,
}, { needConsent: true });
assert.match(tooLong.errors.title, /30/);
const leaked = readPaymentMethod({
  kind: "card",
  system: "unionpay",
  country: "Россия",
  format: "physical",
  title: "UnionPay РФ",
  consent: true,
  pan: "4111222233334444",
  cvv: "123",
  expiry: "12/30",
  number: "4111",
}, { needConsent: true });
assert.equal(leaked.method.title, "UnionPay РФ");
assert.equal(leaked.method.countryIso, "RU");
assert.equal(JSON.stringify(leaked.method).includes("4111"), false);
assert.equal(JSON.stringify(leaked.method).includes("cvv"), false);
const payAdd = renderShell(shellState({ route: parseShellRoute("#/pay/add") }));
assert.match(payAdd, /CVV не нужны/);
assert.equal(/name="(cvv|cvc|pan|expiry|number|cardNumber)"/.test(payAdd), false);
assert.match(payAdd, /Платёжная система/);
assert.equal(payAdd.includes("data-shell-form=\"pay-add\""), true);
const payAddSystem = renderShell(shellState({
  route: parseShellRoute("#/pay/add"),
  payDraft: { kind: "card", system: "", format: "physical", errors: missingSystem.errors },
}));
assert.match(payAddSystem, /Выберите платёжную систему/);
const payAddErrors = renderShell(shellState({
  route: parseShellRoute("#/pay/add"),
  payDraft: { kind: "card", system: "", title: longTitle, format: "physical", errors: tooLong.errors },
}));
assert.match(payAddErrors, /до 30 символов/);
assert.match(payAddErrors, /is-bad/);
assert.match(payAddErrors, /31 \/ 30/);

const germany = searchCountries("Герма");
assert.equal(germany.some((item) => item.name === "Германия"), true);
assert.equal(searchCountries("Ки").some((item) => item.iso === "CN"), true);

const experience = readExperience({
  countries: ["ОАЭ", "Турция"],
  channels: ["shops", "atm"],
  result: "ok",
  when: "earlier",
  comment: "личный комментарий",
});
assert.deepEqual(experience.experience.countries, ["ОАЭ", "Турция"]);
assert.deepEqual(experience.experience.channels, ["shops", "atm"]);
assert.equal(experience.experience.result, "ok");
const experienceScreen = renderShell(shellState({
  route: parseShellRoute("#/pay/experience"),
  experienceOpen: true,
  payExperienceDraft: { countries: ["ОАЭ"], channels: ["shops"], result: "", when: "", query: "" },
}));
assert.match(experienceScreen, /Способ уже сохранён/);
assert.match(experienceScreen, /Пропустить/);
assert.match(experienceScreen, /Поделиться опытом/);
assert.match(experienceScreen, /ОАЭ/);
const flowSource = readFileSync(new URL("../miniapp/js/payment_flow.js", import.meta.url), "utf8");
const shellSource = readFileSync(new URL("../miniapp/js/shell.js", import.meta.url), "utf8");
assert.match(flowSource, /TODO: отправка анонимного опыта/);
assert.match(shellSource, /TODO: отправка анонимного опыта/);

const savedMethods = [
  { id: "card-ru", title: "Карта РФ", kind: "card", system: "visa", systemLabel: "Visa", country: "Россия", countryIso: "RU", format: "physical", bank: "Сбер" },
  { id: "mir", title: "Мир", kind: "card", system: "mir", systemLabel: "Мир", country: "Россия", countryIso: "RU", format: "physical" },
  { id: "up", title: "UnionPay РФ", kind: "card", system: "unionpay", systemLabel: "UnionPay", country: "Россия", countryIso: "RU", format: "physical" },
  { id: "ali", title: "Alipay", kind: "app", system: "alipay", systemLabel: "Alipay", country: "", format: "" },
];
assert.equal(matchMethod(savedMethods[0], "china").shops, "unverified");
assert.equal(matchMethod(savedMethods[1], "china").online, "unverified");
assert.equal(matchMethod(savedMethods[2], "china").shops, "unverified");
assert.equal(matchMethod(savedMethods[2], "china").online, "unverified");
assert.equal(matchMethod(savedMethods[2], "china").atm, "partial");
assert.equal(matchMethod(savedMethods[3], "china").shops, "known");
assert.equal(matchMethod(savedMethods[3], "china").online, "known");
assert.equal(matchMethod(savedMethods[3], "china").atm, "unverified");
const compared = renderShell(shellState({
  route: parseShellRoute("#/guide/china/pay"),
  payments: savedMethods,
}));
assert.match(compared, /есть сведения/);
assert.match(compared, /работает не везде, по отзывам/);
assert.match(compared, /мало данных/);
assert.equal(compared.includes("не сверено"), false);
assert.match(compared, /Имеющиеся сведения не гарантируют приём везде/);
assert.match(compared, /срок сверки истёк · последняя сверка 13\.10\.2026/);
assert.equal(compared.includes("источник от 11.04.2024"), false);
assert.equal(compared.includes("сверено 13.10.2026"), false);
assert.match(compared, /50 000 ¥/);
assert.match(compared, /03\.12\.2026/);
assert.equal(compared.includes("сверено 03.12.2026"), false);
assert.equal(compared.includes("rshb.ru"), false);
assert.equal(compared.includes("-lp-"), false);
assert.match(compared, /T-Bank Pay/);
assert.match(compared, /23\.12\.2026/);
assert.match(compared, /сверено 23\.12\.2026/);
assert.equal(compared.includes("сверено 11.04.2024"), false);
assert.equal(compared.includes("пока не проверено"), false);
assert.equal(compared.includes("«Мир» в этой стране не работает"), false);
assert.equal(compared.includes("по сведениям на"), false);
assert.equal(compared.includes("проверено "), false);
assert.match(compared, /Т-Банк/);
assert.match(compared, /ВТБ/);
assert.match(compared, /Мой МТС/);
assert.equal(compared.includes("открытие 6 000"), false);
assert.equal(compared.includes("4 500 ₽"), false);
const emptyMatch = renderShell(shellState({
  route: parseShellRoute("#/guide/china/pay"),
  payments: [],
}));
assert.match(emptyMatch, /Добавить способы оплаты/);
assert.match(emptyMatch, /data-return="\/guide\/china\/pay"/);
assert.match(emptyMatch, /После сохранения — возврат к сравнению/);

const grouped = groupPayments(sortPayments(filterPayments(savedMethods, "card"), "title"), "system");
assert.equal(grouped.some((group) => group.title === "UnionPay"), true);
assert.equal(grouped.some((group) => group.items.some((item) => item.system === "alipay")), false);
const byBank = renderShell(shellState({
  route: parseShellRoute("#/pay"),
  payGroup: "bank",
  payments: [savedMethods[0]],
}));
assert.match(byBank, /Сбер/);
const bySystem = renderShell(shellState({
  route: parseShellRoute("#/pay"),
  payGroup: "system",
  payments: [savedMethods[0]],
}));
assert.equal(bySystem.includes("Сбер"), false);
assert.match(bySystem, /Фильтр/);
assert.match(bySystem, /Сортировка/);
assert.match(bySystem, /data-path="\/pay\/add"/);

assert.match(paySlot, /Чем платить/);
assert.match(paySlot, /Наличные и снятие/);
assert.match(paySlot, /Выберите разделы и поездку/);
assert.match(paySlot, /срок сверки истёк · последняя сверка 13\.10\.2026/);
assert.equal(paySlot.includes("источник от 11.04.2024"), false);
assert.equal(paySlot.includes("сверено 13.10.2026"), false);
assert.match(paySlot, /50 000 ¥/);
assert.match(paySlot, /03\.12\.2026/);
assert.equal(paySlot.includes("сверено 03.12.2026"), false);
assert.equal(paySlot.includes("rshb.ru"), false);
assert.equal(paySlot.includes("-lp-"), false);
assert.match(paySlot, /T-Bank Pay/);
assert.equal(paySlot.includes("сверено 11.04.2024"), false);
assert.equal(paySlot.includes("пока не проверено"), false);
assert.equal(paySlot.includes("ещё не собрано"), false);
assert.equal(paySlot.includes("Это пример сведений"), false);
assert.equal(paySlot.includes("ut-dot-red"), false);
assert.match(paySlot, /ut-dot-green/);
assert.match(paySlot, /ut-dot-yellow/);
assert.equal(paySlot.includes("проверено "), false);
assert.equal(paySlot.includes("по сведениям на"), false);
assert.match(paySlot, /Сохранить/);

const countriesJson = JSON.parse(readFileSync(new URL("../database/data/countries.json", import.meta.url), "utf8"));
const chinaSections = countriesJson.countries.china.sections;
const derived = deriveChinaPayment(chinaSections);
assert.equal(derived.checked, PAYMENT_CHECKED);
assert.equal(derived.checked, "2026-12-23");
assert.deepEqual(derived.rules, CHINA_RULES);
assert.deepEqual(derived.rules, PAYMENT_CATALOG.china.rules);
assert.deepEqual(derived.lines, PAYMENT_CATALOG.china.lines);
const wechatLine = derived.lines.find((item) => item.text.includes("WeChat Pay"));
assert.equal(wechatLine.dateField, "date_verified");
assert.equal(wechatLine.checked, "2024-04-11");
assert.equal(wechatLine.source_date, "2024-04-11");
assert.equal(wechatLine.date_verified < wechatLine.checked_at, true);
assert.equal(lineCheckLabel(wechatLine, "2026-12-15"), "срок сверки истёк · последняя сверка 13.10.2026");
const cardLine = derived.lines.find((item) => item.text.includes("иностранной карты"));
assert.equal(cardLine.dateField, "date_verified");
assert.equal(lineCheckLabel(cardLine, "2026-12-15"), "срок сверки истёк · последняя сверка 13.10.2026");
const cashLine = derived.lines.find((item) => item.text.includes("Наличные обязаны"));
assert.equal(cashLine.sourceKind, "media");
assert.equal(cashLine.dateField, "date_verified");
assert.equal(cashLine.source_date, "2024-04-11");
assert.equal(lineCheckLabel(cashLine, "2026-12-15"), "срок сверки истёк · последняя сверка 13.10.2026");
// UnionPay limit rewritten on 2026-12-03: new text, zone=yellow, sourceKind=media.
const limitLine = derived.lines.find((item) => item.text.includes("потолок снятия"));
assert.equal(limitLine.sourceKind, "media");
assert.equal(limitLine.sourceUrl, "");
assert.equal(limitLine.sourceHeld, true);
assert.equal(limitLine.zone, "yellow");
assert.match(limitLine.text, /50 000 ¥ в день/);
assert.equal(lineCheckLabel(limitLine), "03.12.2026");
assert.equal(lineCheckLabel({ sourceKind: "media", checked: "2026-12-03", sourceUrl: "" }), "");
assert.match(JSON.stringify(chinaSections["5_atms"]), /https:\/\/www\.rshb\.ru\/business\/business-cards\/debit-unionpay/);
assert.equal(derived.lines.some((item) => item.text.includes("Мир")), false);
assert.equal(derived.lines.some((item) => item.text.includes("UnionPay АТБ/РСХБ в терминалах")), false);
assert.equal(derived.lines.some((item) => /открытие 6 000|4 500 ₽/.test(item.text)), false);
const vtbQr = derived.lines.find((item) => item.text.includes("ВТБ Онлайн"));
assert.equal(vtbQr.sourceUrl.startsWith("https://www.tks.ru/"), true);
assert.equal(vtbQr.checked, "2026-12-23");
const tbankQr = derived.lines.find((item) => item.text.includes("T-Bank Pay"));
assert.equal(tbankQr.sourceUrl, "https://www.rbc.ru/rbcfreenews/6b215d1a4df61c0a705d9bdf");
const mtsQr = derived.lines.find((item) => item.text.includes("оплата по QR-коду в Китае"));
assert.equal(mtsQr.sourceKind, "official");
assert.equal(mtsQr.sourceUrl.startsWith("https://support.mts.ru/"), true);
const rshbQr = derived.lines.find((item) => item.text.includes("Nihao China"));
assert.equal(rshbQr.sourceHeld, true);
assert.equal(rshbQr.sourceUrl, "");
assert.equal(lineCheckLabel({ sourceKind: "official", checked: "2026-10-13", sourceUrl: "" }), "");
assert.equal(lineCheckLabel({ sourceKind: "official", checked: "", sourceUrl: "https://english.shanghai.gov.cn/a" }), "");
assert.equal(lineCheckLabel({ sourceKind: "user_screenshot", checked: "2026-10-31", sourceUrl: "" }), "наш замер 31.10.2026");
assert.equal(lineCheckLabel({ sourceKind: "owner", checked: "2026-08-01" }), "наш замер 01.08.2026");
assert.equal(lineCheckLabel({ sourceKind: "map_estimate", checked: "2026-10-18", sourceUrl: "https://www.google.com/maps" }), "наш замер 18.10.2026");
assert.equal(lineCheckLabel({ sourceKind: "traveler", checked: "2026-01-02" }), "");
assert.equal(lineCheckLabel({
  sourceKind: "forum",
  checked: "2026-03-04",
  sourceUrl: "https://example.com/forum",
}), "По опыту путешественников · 04.03.2026");
assert.equal(new Set(derived.lines.map((item) => item.checked)).size > 1, true);
assert.equal(JSON.stringify(PAYMENT_CATALOG).includes("atb.su"), false);
assert.equal(JSON.stringify(PAYMENT_CATALOG.china).includes("rshb.ru"), false);
assert.equal(JSON.stringify(PAYMENT_CATALOG).includes("https://www.rshb.ru/natural/"), false);
assert.equal(JSON.stringify(PAYMENT_CATALOG).includes("-lp-"), false);
assert.equal(JSON.stringify(PAYMENT_CATALOG).includes("/debetcards/"), false);
assert.equal(JSON.stringify(PAYMENT_CATALOG).includes("debit-unionpay"), false);
assert.equal(CHINA_RULES.some((rule) => rule.system === "mir"), false);
assert.match(JSON.stringify(chinaSections), /ВТБ/);
assert.match(JSON.stringify(chinaSections), /РСХБ/);
assert.match(JSON.stringify(chinaSections), /«Мир»/);
assert.match(JSON.stringify(chinaSections), /Alipay/);
assert.match(JSON.stringify(chinaSections), /WeChat Pay/);
assert.match(JSON.stringify(chinaSections["4_cash_exchange"]), /не собрано/);
assert.match(CHINA_GUIDE.payChips.join(" "), /Alipay/);
assert.match(CHINA_GUIDE.payChips.join(" "), /WeChat Pay/);
assert.match(CHINA_GUIDE.cashGap, /не собрано/);
const bankTokens = ["ВТБ", "РСХБ", "АТБ", "Сбербанк", "Сбер", "Тинькофф", "Т-Банк", "Альфа", "МТС", "ICBC"];
function bankTokensIn(value) {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return bankTokens.filter((token) => text.includes(token));
}
assert.equal(bankTokensIn(PAYMENT_CATALOG).includes("ВТБ"), true);
assert.equal(bankTokensIn(PAYMENT_CATALOG).includes("Т-Банк"), true);
assert.equal(bankTokensIn(PAYMENT_CATALOG).includes("МТС"), true);
assert.deepEqual(bankTokensIn(CHINA_GUIDE), []);
const catalogSource = readFileSync(new URL("../miniapp/js/payment_catalog.js", import.meta.url), "utf8");
assert.equal(catalogSource.includes("BANK_TOKENS"), false);
assert.equal(catalogSource.includes("BANK_HOSTS"), false);
assert.equal(catalogSource.includes("EXTRA_BANK_NAMES"), false);

function loadJsonl(name) {
  return readFileSync(new URL(name, import.meta.url), "utf8").trim().split("\n").filter(Boolean).map((line) => JSON.parse(line));
}
const transportTariffs = loadJsonl("../database/data/taxi_tariff_rules.jsonl");
const transportRides = loadJsonl("../database/data/ride_services_research.jsonl");
const transportAirports = JSON.parse(readFileSync(new URL("../database/data/airport_facts_2026-10-27.json", import.meta.url), "utf8"));
const transportMeasurements = JSON.parse(readFileSync(new URL("../database/data/route_model/measurements.json", import.meta.url), "utf8"));
const transportRules = JSON.parse(readFileSync(new URL("../database/data/route_model/rules.json", import.meta.url), "utf8"));
const transportDerived = deriveTransportCatalog({
  sections: chinaSections,
  tariffs: transportTariffs,
  rides: transportRides,
  airports: transportAirports,
  measurements: transportMeasurements,
  units: transportRules.units,
});
assert.deepEqual(transportDerived, TRANSPORT_CATALOG.china);
assert.equal(transportDerived.metro[0].text, chinaSections["6_transport"].facts[0].text);
assert.equal(transportDerived.metro[0].checked, "2026-10-13");
assert.equal(transportDerived.metro[0].zone, "yellow");
assert.equal(transportDerived.metro[0].sourceLabel, TRANSPORT_UNKNOWN);
assert.equal(transportDerived.tariffs[0].lines[0].minFare, transportTariffs[0].tariffs.Standard.min_fare);
assert.equal(transportDerived.tariffs[0].zone, "yellow");
assert.equal(transportDerived.tariffs[0].sourceLabel, "свой замер");
assert.equal(transportDerived.transfers.facts.find((item) => item.id === "pvg_sha_link_minutes").text.includes(String(transportMeasurements.pvg_sha_link_minutes.value)), true);
assert.equal(transportDerived.transfers.facts.find((item) => item.id === "pvg_sha_driving").samples, 3);
assert.equal(transportDerived.transfers.facts.find((item) => item.id === "pvg_sha_driving").zone, "yellow");
assert.equal(transportDerived.rides.some((item) => String(item.pricing).includes("похоже")), false);
assert.match(JSON.stringify(transportRides), /похоже/);
assert.equal(transportDerived.airports.some((item) => item.topic === "visa"), true);
assert.deepEqual(bankTokensIn(TRANSPORT_CATALOG), []);
assert.deepEqual(bankTokensIn(readFileSync(new URL("../miniapp/js/transport_catalog.js", import.meta.url), "utf8")), []);
assert.deepEqual(bankTokensIn(readFileSync(new URL("../miniapp/js/transport_screens.js", import.meta.url), "utf8")), []);
assert.equal(samplesLabel(1), "по 1 замеру");
assert.equal(samplesLabel(3), "по 3 замерам");
assert.equal(samplesLabel(0), "");

assert.equal(parseShellRoute("#/trip/transport/taxi").name, "trip-transport-section");
assert.equal(parseShellRoute("#/trip/transport/taxi").section, "taxi");
assert.equal(parseShellRoute("#/trip/transport/transfers/pair").name, "trip-transport-transfer");
assert.equal(parseShellRoute("#/trip/transport/transfers/pair").ref, "pair");
assert.equal(backTarget(parseShellRoute("#/trip/transport/metro")), "/trip/transport");
assert.equal(backTarget(parseShellRoute("#/trip/transport/transfers/center")), "/trip/transport");
assert.equal(parseShellRoute("#/guide/china/transport").name, "country-transport");
assert.equal(parseShellRoute("#/guide/china/transport").slug, "china");
assert.equal(parseShellRoute("#/guide/china/transport").tab, "guide");
assert.equal(backTarget(parseShellRoute("#/guide/china/transport")), "/guide/china");
assert.equal(backTarget(parseShellRoute("#/guide/china/transport/rental")), "/guide/china/transport");
assert.equal(parseShellRoute("#/guide/china").name, "country");

const transport = renderShell(shellState({
  route: parseShellRoute("#/trip/transport"),
  trips: [DEMO_TRIP],
}));
assert.match(transport, /data-slot="trip-transport"/);
assert.match(transport, /Из аэропорта/);
assert.match(transport, /Метро и такси/);
assert.match(transport, /Карты и авто/);
assert.match(transport, /Пудун → Народная площадь/);
assert.match(transport, /Выберите разделы и поездку/);
assert.match(transport, /Сохранить/);
const tripBoard = renderShell(shellState({
  route: parseShellRoute("#/trip"),
  trips: [DEMO_TRIP],
}));
assert.match(tripBoard, /часть фактов ждёт перепроверки · свежие от 14\.12\.2026/);
assert.equal(tripBoard.includes("сверено 08.12.2026"), false);
assert.match(tripBoard, /ut-svc-grid/);
assert.equal(tripBoard.includes("ссылки партнёров"), false);
assert.match(tripBoard, /eSIM на даты поездки, из справочника/);
assert.equal(tripBoard.includes("01.11.2026"), false);
assert.equal(tripBoard.includes("сведения сверены"), false);
assert.equal(tripBoard.includes("часть сведений не сверена"), false);
assert.equal(tripBoard.includes("Шаги в порядке подготовки · пример"), false);
assert.equal(transport.includes("как сэкономить"), false);
const transportCards = renderShell(shellState({
  route: parseShellRoute("#/trip/transport/card"),
  trips: [DEMO_TRIP],
}));
assert.match(transportCards, /Карты и авто/);
assert.match(transportCards, /上海交通卡/);
assert.equal(transport.includes("Безвиз"), false);
assert.equal(transport.includes("похоже"), false);
for (const word of ["Сбер", "Тинькофф", "Т-Банк", "Альфа", "ВТБ", "OAG", "CAAC"]) {
  assert.equal(transport.includes(word), false, word);
}

const taxiScreen = renderShell(shellState({
  route: parseShellRoute("#/trip/transport/taxi"),
  trips: [DEMO_TRIP],
  factPop: TRANSPORT_CATALOG.china.tariffs[0].id,
}));
assert.match(taxiScreen, /Коротко о такси/);
assert.match(taxiScreen, /от 35 CNY/);
assert.match(taxiScreen, /наш замер 31\.10\.2026/);
assert.equal(taxiScreen.includes("свой замер"), false);
assert.equal(taxiScreen.includes("по отзывам, 31.10.2026"), false);
assert.equal(taxiScreen.includes("проверено 31.10.2026"), false);
assert.match(taxiScreen, /Китая нет в списке стран Uber/);
assert.equal(taxiScreen.includes("flat fare"), false);
assert.equal(taxiScreen.includes("похоже"), false);
assert.equal(taxiScreen.includes("Собираем данные по этому городу — добавим, как только сверим"), false);
assert.equal(taxiScreen.includes("Заказ без местного номера"), false);
assert.equal(taxiScreen.includes("пример шаблона"), false);
assert.equal(taxiScreen.includes("Пример оформления"), false);
assert.equal(taxiScreen.includes("пока не проверено"), false);
assert.equal(taxiScreen.includes("тарифы и оплата не подтверждены целиком"), false);
assert.equal(taxiScreen.includes("Тариф по городу"), false);
assert.equal(taxiScreen.includes("Тариф из Пудуна"), false);
assert.equal(taxiScreen.includes("Тариф SHA вне зоны"), false);
assert.match(taxiScreen, /data-shell="save-open" data-section="transport"/);
assert.match(taxiScreen, /Выберите разделы и поездку/);
assert.match(taxiScreen, /Между аэропортами · в «Трансферах»/);
assert.match(taxiScreen, /Сверить с моими способами/);
assert.equal(taxiScreen.includes("Способы оплаты по стране"), false);
assert.match(taxiScreen, /DiDi · официальная страница недоступна; работает по нашим замерам · язык: EN, ZH \(RU нет\) · PEK, PKX, PVG, SHA/);
assert.match(taxiScreen, /Amap · агрегатор; работает по замерам владельца · дороги сверху · PEK, PKX, PVG, SHA/);
assert.equal(taxiScreen.includes("владельца 31.10"), false);
assert.equal(taxiScreen.includes("(замеры)"), false);
assert.match(taxiScreen, /<p class="ut-lead ut-tr-kicker">Шанхай<\/p>/);
assert.match(taxiScreen, /Коротко об автобусах и поездах/);
assert.equal((taxiScreen.match(/<details class="ut-tr-fold" open>/g) || []).length, 6);
const didiRide = transportDerived.rides.find((item) => item.service === "DiDi");
const amapRide = transportDerived.rides.find((item) => item.service === "Amap");
assert.equal(didiRide.sourceKind, "owner");
assert.equal(amapRide.sourceKind, "owner");
assert.equal(lineCheckLabel(didiRide), "наш замер 31.10.2026");
assert.equal(lineCheckLabel(amapRide), "наш замер 31.10.2026");
assert.equal(didiRide.zone, "yellow");
assert.equal(amapRide.zone, "yellow");

function taxiFacts() {
  return TRANSPORT_CATALOG.china.tariffs.concat(TRANSPORT_CATALOG.china.rides);
}
const taxiIds = (region, city) => factsFor(taxiFacts(), { country: "china", region, city }).map((fact) => fact.id);
assert.equal(taxiIds("mainland", "shanghai").includes("tariff:CN|DiDi|Shanghai Hongqiao Airport & Railway Station (pickup zone)"), true);
assert.equal(taxiIds("mainland", "shanghai").includes("ride:DiDi|CN|shanghai"), true);
assert.equal(taxiIds("mainland", "shanghai").includes("ride:DiDi|CN|beijing"), false);
assert.equal(taxiIds("mainland", "shanghai").includes("ride:Uber|CN|Beijing/Shanghai"), true);
assert.equal(taxiIds("mainland", "beijing").includes("ride:DiDi|CN|beijing"), true);
assert.equal(taxiIds("mainland", "beijing").includes("ride:Amap|CN|shanghai"), false);
assert.equal(taxiIds("mainland", "beijing").some((id) => id.startsWith("tariff:")), false);
assert.equal(taxiIds("mainland", "guangzhou").some((id) => id.startsWith("tariff:") || id.startsWith("ride:DiDi") || id.startsWith("ride:Amap|")), false);
assert.equal(taxiIds("mainland", "guangzhou").includes("ride:Uber|CN|Beijing/Shanghai"), true);
assert.equal(taxiIds("hongkong", "").length, 0);
assert.equal(taxiIds("macau", "macau").length, 0);
assert.equal(taxiFacts().every((fact) => fact.country === "china" && fact.scope && fact.key), true);

function taxiCityScreen(extra) {
  return renderShell(shellState({
    route: parseShellRoute("#/trip/transport/taxi"),
    trips: [DEMO_TRIP],
    ...extra,
  }));
}
const taxiBeijing = taxiCityScreen({ trips: [{ ...DEMO_TRIP, destination: "Пекин" }] });
assert.match(taxiBeijing, /<p class="ut-lead ut-tr-kicker">Пекин<\/p>/);
assert.equal(/<p class="ut-lead ut-tr-kicker">[^<]*Шанхай/.test(taxiBeijing), false);
assert.equal(taxiBeijing.includes("Хунцяо"), false);
assert.equal(taxiBeijing.includes("ХУНЦЯО"), false);
assert.equal(taxiBeijing.includes("от 35"), false);
assert.equal(taxiBeijing.includes("ЗОНА ПОСАДКИ"), false);
assert.match(taxiBeijing, /Китая нет в списке стран Uber/);
assert.match(taxiBeijing, /DiDi · официальная страница недоступна/);
assert.equal(taxiBeijing.includes("Собираем данные по этому городу — добавим, как только сверим"), false);
assert.equal((taxiBeijing.match(/<details class="ut-tr-fold"/g) || []).length, 6);
const taxiGuangzhou = renderShell(shellState({
  route: parseShellRoute("#/guide/china/transport/taxi"),
  trips: [],
  transportCardCity: "guangzhou",
  transportCardChosen: true,
}));
assert.match(taxiGuangzhou, /data-taxi-city="guangzhou"/);
assert.match(taxiGuangzhou, /<p class="ut-lead ut-tr-kicker">Гуанчжоу<\/p>/);
assert.equal(/<p class="ut-lead ut-tr-kicker">[^<]*Шанхай/.test(taxiGuangzhou), false);
assert.equal(taxiGuangzhou.includes("Хунцяо"), false);
assert.equal(taxiGuangzhou.includes("ХУНЦЯО"), false);
assert.equal(taxiGuangzhou.includes("от 35"), false);
assert.equal(taxiGuangzhou.includes("PEK"), false);
assert.equal(taxiGuangzhou.includes("PVG"), false);
assert.match(taxiGuangzhou, /Китая нет в списке стран Uber/);
assert.equal((taxiGuangzhou.match(/Собираем данные по этому городу — добавим, как только сверим/g) || []).length, 1);
assert.equal((taxiGuangzhou.match(/<details class="ut-tr-fold"/g) || []).length, 6);
assert.equal(taxiGuangzhou.includes("<details class=\"ut-tr-fold\"></details>"), false);
const taxiTripGuangzhou = taxiCityScreen({ trips: [{ ...DEMO_TRIP, destination: "Гуанчжоу" }] });
assert.match(taxiTripGuangzhou, /<p class="ut-lead ut-tr-kicker">Гуанчжоу<\/p>/);
assert.equal(taxiTripGuangzhou.includes("Хунцяо"), false);
assert.equal(taxiTripGuangzhou.includes("ХУНЦЯО"), false);
assert.equal((taxiTripGuangzhou.match(/Собираем данные по этому городу — добавим, как только сверим/g) || []).length, 1);
const taxiExample = renderShell(shellState({
  route: parseShellRoute("#/guide/china/transport/taxi"),
  trips: [],
}));
assert.match(taxiExample, /data-taxi-city="shanghai"/);
assert.match(taxiExample, /Шанхай для примера — данные настоящие и сверены/);
assert.match(taxiExample, /Выбрать свой город/);
assert.match(taxiExample, /data-shell="transport-card-pick"/);
assert.match(taxiExample, /от 35 CNY/);
assert.match(taxiExample, /ХУНЦЯО/);
assert.equal(taxiExample.includes("Собираем данные по этому городу — добавим, как только сверим"), false);
const taxiHongKong = taxiCityScreen({ trips: [{ ...DEMO_TRIP, destination: "Гонконг" }] });
assert.match(taxiHongKong, /data-taxi-region="hongkong"/);
assert.match(taxiHongKong, /<p class="ut-lead ut-tr-kicker">Гонконг<\/p>/);
assert.equal((taxiHongKong.match(/Собираем данные по этому городу — добавим, как только сверим/g) || []).length, 1);
assert.equal((taxiHongKong.match(/<details class="ut-tr-fold"/g) || []).length, 5);
assert.equal(taxiHongKong.includes("Хунцяо"), false);
assert.equal(taxiHongKong.includes("ХУНЦЯО"), false);
assert.equal(taxiHongKong.includes("Китая нет в списке стран Uber"), false);
assert.equal(taxiHongKong.includes("DiDi"), false);
const taxiMacau = taxiCityScreen({ trips: [{ ...DEMO_TRIP, destination: "Макао" }] });
assert.match(taxiMacau, /data-taxi-region="macau"/);
assert.equal((taxiMacau.match(/Собираем данные по этому городу — добавим, как только сверим/g) || []).length, 1);
assert.equal(taxiMacau.includes("от 35"), false);
assert.equal(taxiMacau.includes("Китая нет в списке стран Uber"), false);

const metroScreen = renderShell(shellState({
  route: parseShellRoute("#/trip/transport/metro"),
  trips: [DEMO_TRIP],
  factPop: "china-metro",
}));
assert.match(metroScreen, /Собираем данные по этому городу — добавим, как только сверим/);
assert.equal(metroScreen.includes("транспортный код"), false);
assert.equal(metroScreen.includes("пока не проверено"), false);
assert.equal(metroScreen.includes("ut-dot"), false);
assert.equal(metroScreen.includes("13.10.2026"), false);
assert.equal(metroScreen.includes("проверено "), false);
assert.equal(metroScreen.includes("сверено "), false);

const pairScreen = renderShell(shellState({
  route: parseShellRoute("#/trip/transport/transfers/pair"),
  trips: [DEMO_TRIP],
  factPop: "pvg_sha_driving",
}));
assert.match(pairScreen, /по 3 замерам/);
assert.match(pairScreen, /Google Maps/);
assert.match(pairScreen, /наш замер 14\.12\.2026/);
assert.match(pairScreen, /14\.12\.2026/);
assert.match(pairScreen, /срок сверки истёк · последняя сверка 28\.03\.2025/);
assert.equal(pairScreen.includes("сверено 28.03.2025"), false);
assert.equal(pairScreen.includes("сверено 18.10.2026"), false);
assert.equal(pairScreen.includes("проверено "), false);
assert.match(pairScreen, /около 55 минут/);
assert.equal(pairScreen.includes("короче: 55 минут"), false);
assert.equal(pairScreen.includes("не исследовано"), false);
assert.equal(pairScreen.includes("200 CNY"), false);
const pairTransit = renderShell(shellState({
  route: parseShellRoute("#/trip/transport/transfers/pair"),
  trips: [DEMO_TRIP],
  transportMode: "transit",
}));
assert.match(pairTransit, /40 минут/);
assert.match(pairTransit, /26 юаней/);
assert.match(pairTransit, /15 минут/);
assert.match(pairTransit, /срок сверки истёк · последняя сверка 04\.06\.2026/);
assert.match(pairTransit, /срок сверки истёк · последняя сверка 31\.03\.2026/);
assert.match(pairTransit, /срок сверки истёк · последняя сверка 28\.03\.2025/);
assert.match(pairTransit, /Общественный транспорт PVG → SHA по Amap, Airport Link: 59 минут/);
assert.match(pairTransit, /наш замер 14\.12\.2026/);
assert.equal(pairTransit.includes("Общественный транспорт в картах пока не проверено"), false);

const pairBack = renderShell(shellState({
  route: parseShellRoute("#/trip/transport/transfers/pair"),
  trips: [DEMO_TRIP],
  transportReverse: true,
  transportMode: "transit",
}));
assert.equal(pairBack.includes("короче: 55"), false);
assert.match(pairBack, /40 минут/);
assert.match(pairBack, /наш замер 14\.12\.2026/);
assert.equal(pairBack.includes("пока не проверено"), false);

const centerScreen = renderShell(shellState({
  route: parseShellRoute("#/guide/china/transport/transfers/center"),
  trips: [DEMO_TRIP],
}));
assert.match(centerScreen, /data-slot="transport-transfer"/);
assert.match(centerScreen, /терминал 2/);
assert.match(centerScreen, /Народная площадь/);
assert.match(centerScreen, /Собираем данные по этому городу — добавим, как только сверим/);
assert.equal(centerScreen.includes("пока не проверено"), false);
assert.equal(centerScreen.includes("Стоимость и время"), false);
for (const absent of ["200 CNY", "60 минут", "ВЫМЫШЛЕННЫЙ ПРИМЕР", "Числа не из замеров"]) {
  assert.equal(centerScreen.includes(absent), false, absent);
}
const centerBack = renderShell(shellState({
  route: parseShellRoute("#/trip/transport/transfers/center"),
  trips: [DEMO_TRIP],
  transportReverse: true,
}));
assert.equal(centerBack.includes("200 CNY"), false);
assert.equal(centerBack.includes("60 минут"), false);
assert.match(centerBack, /Собираем данные по этому городу — добавим, как только сверим/);
assert.equal(centerBack.includes("пока не проверено"), false);
const busesScreen = renderShell(shellState({
  route: parseShellRoute("#/trip/transport/buses"),
  trips: [DEMO_TRIP],
}));
assert.match(busesScreen, /Коротко об автобусах и поездах/);
assert.match(busesScreen, /Набор сведений зависит от выбранного города\./);
assert.equal(busesScreen.includes("Пример оформления"), false);
assert.match(busesScreen, /Из аэропорта и между аэропортами/);
assert.match(busesScreen, /в «Трансферах»/);
assert.match(busesScreen, /Метро/);
assert.match(busesScreen, /схема, оплата и правила/);
assert.equal((busesScreen.match(/\/transfers\/pair/g) || []).length, 1);
assert.equal(busesScreen.includes("пример шаблона"), false);
assert.equal(busesScreen.includes("Как оплатить проезд"), false);
assert.equal(busesScreen.includes("Стоимость проезда"), false);
assert.equal(busesScreen.includes("пока не проверено"), false);
assert.match(busesScreen, /Собираем данные по этому городу — добавим, как только сверим/);
assert.match(busesScreen, /Транспортная карта ›/);
assert.match(busesScreen, /Линия Airport Link между PVG и SHA: 40 минут, полный проезд 26 юаней, поезда каждые 15 минут/);
assert.equal(busesScreen.split("полный проезд").length - 1, 1);
assert.match(busesScreen, /Общественный транспорт PVG → SHA по Amap, Airport Link: 59 минут/);
assert.equal(busesScreen.split("Airport Link: 59 минут").length - 1, 1);
assert.match(busesScreen, /наш замер 14\.12\.2026/);
assert.equal(busesScreen.includes("свой замер"), false);
assert.match(busesScreen, /ut-dot-yellow/);
assert.match(busesScreen, /english\.shanghai\.gov\.cn · время Airport Link Line/);
assert.match(busesScreen, /срок сверки истёк · последняя сверка 04\.06\.2026/);
assert.match(busesScreen, /english\.shanghai\.gov\.cn · тариф и интервал Airport Link Line/);
assert.match(busesScreen, /срок сверки истёк · последняя сверка 31\.03\.2026/);
assert.match(busesScreen, /amap\.com · время Airport Link по Amap/);
assert.equal(busesScreen.includes("ut-dot-green"), false);
assert.match(busesScreen, /Сравнение по стране не гарантирует оплату на конкретном маршруте\./);
assert.match(busesScreen, /data-shell="save-open" data-section="transport"/);
assert.match(busesScreen, /Выберите разделы и поездку/);
assert.equal((busesScreen.match(/<details class="ut-tr-fold" open>/g) || []).length, 4);
assert.match(busesScreen, /<details class="ut-tr-fold"><summary><span><span class="ut-tr-bi">🛤<\/span>Между городами/);
assert.equal(busesScreen.includes("≈ 2"), false);
assert.equal(busesScreen.includes("2 ¥"), false);
const googleTransit = transportDerived.transfers.facts.find((item) => item.id === "pvg_sha_google_transit");
assert.equal(googleTransit.sourceKind, "own_measurement");
assert.equal(googleTransit.zone, "yellow");
assert.equal(googleTransit.checked, "2026-12-14");
assert.equal(lineCheckLabel(googleTransit), "наш замер 14.12.2026");
assert.equal(transportDerived.transfers.unknown.some((item) => item.id === "pvg_sha_google_transit"), false);
const busesBeijing = renderShell(shellState({
  route: parseShellRoute("#/trip/transport/buses"),
  trips: [{ ...DEMO_TRIP, destination: "Пекин" }],
}));
assert.match(busesBeijing, /<p class="ut-lead ut-tr-kicker">Пекин<\/p>/);
assert.match(busesBeijing, /Коротко об автобусах и поездах/);
assert.match(busesBeijing, /Собираем данные по этому городу — добавим, как только сверим/);
assert.equal(busesBeijing.includes("пока не проверено"), false);
assert.equal(busesBeijing.includes("Airport Link"), false);
assert.equal(busesBeijing.includes("40 минут"), false);
assert.equal(busesBeijing.includes("26 юаней"), false);
assert.equal(busesBeijing.includes("наш замер 14.12.2026"), false);
const busesGuide = renderShell(shellState({
  route: parseShellRoute("#/guide/china/transport/buses"),
  trips: [{ ...DEMO_TRIP, destination: "Пекин" }],
}));
assert.match(busesGuide, /Линия Airport Link между PVG и SHA: 40 минут, полный проезд 26 юаней, поезда каждые 15 минут/);
const rentalFacts = TRANSPORT_CATALOG.china.rental;
assert.equal(transportDerived.rental, rentalFacts);
assert.equal(rentalFacts.every((fact) => fact.country === "china" && fact.sourceKind === "official" && fact.sourceUrl.startsWith("https://") && fact.checked === "2026-12-01" && fact.zone === "green"), true);
assert.equal(rentalFacts.some((fact) => /sha_permit_fee|macau_visitor|rental_company_prices|guangzhou_offices/.test(fact.id)), false);
for (const fact of rentalFacts) assert.equal(lineCheckLabel(fact), "сверено 01.12.2026", fact.id);
const rentalIds = (city) => factsFor(rentalFacts, { country: "china", region: "mainland", city }).map((fact) => fact.id);
assert.equal(rentalIds("shanghai").includes("cn_idp_not_valid"), true);
assert.equal(rentalIds("shanghai").includes("sha_where"), true);
assert.equal(rentalIds("shanghai").includes("sha_age"), true);
assert.equal(rentalIds("shanghai").includes("cn_min_age"), false);
assert.equal(rentalIds("shanghai").includes("bj_fee_time"), false);
assert.equal(rentalIds("beijing").includes("bj_fee_time"), true);
assert.equal(rentalIds("beijing").includes("cn_min_age"), true);
assert.equal(rentalIds("beijing").includes("sha_where"), false);
assert.equal(rentalIds("beijing").includes("sha_age"), false);
assert.equal(rentalIds("guangzhou").includes("cn_need_temporary_permit"), true);
assert.equal(rentalIds("guangzhou").includes("sha_rental_vehicle_class"), true);
assert.equal(rentalIds("guangzhou").includes("sha_carry_documents"), true);
assert.equal(rentalIds("guangzhou").includes("sha_where"), false);
assert.equal(rentalIds("guangzhou").includes("sha_documents_process"), false);
assert.equal(rentalIds("guangzhou").includes("bj_fee_time"), false);
assert.equal(factsFor(rentalFacts, { country: "china", region: "hongkong", city: "hongkong" }).length, 0);
assert.equal(factsFor(rentalFacts, { country: "china", region: "macau", city: "macau" }).length, 0);
const layered = factsFor([
  { id: "country-fee", country: "china", scope: "country", key: "fee", text: "страна", checked: "2026-12-01", sourceUrl: "https://example.com/a", sourceKind: "official", zone: "green" },
  { id: "region-rule", country: "china", scope: "region", region: "mainland", key: "rule", text: "регион", checked: "2026-12-01", sourceUrl: "https://example.com/b", sourceKind: "official", zone: "green" },
  { id: "city-fee", country: "china", scope: "city", city: "shanghai", overrides: "fee", text: "город", checked: "2026-12-01", sourceUrl: "https://example.com/c", sourceKind: "official", zone: "green" },
  { id: "blank", country: "china", scope: "country", text: "  ", checked: "2026-12-01", sourceUrl: "https://example.com/d", sourceKind: "official", zone: "green" },
  { id: "unstamped", country: "china", scope: "country", text: "без штампа", zone: "yellow" },
  { id: "beijing-only", country: "china", scope: "city", city: "beijing", text: "пекин", checked: "2026-12-01", sourceUrl: "https://example.com/e", sourceKind: "official", zone: "green" },
], { country: "china", region: "mainland", city: "shanghai" });
assert.deepEqual(layered.map((fact) => fact.id), ["region-rule", "city-fee"]);

function rentalScreen(extra) {
  return renderShell(shellState({
    route: parseShellRoute("#/trip/transport/rental"),
    trips: [DEMO_TRIP],
    ...extra,
  }));
}
const rentalShanghai = rentalScreen();
assert.match(rentalShanghai, /data-slot="transport-rental"/);
assert.match(rentalShanghai, /data-rental-city="shanghai"/);
assert.match(rentalShanghai, /Коротко об аренде авто/);
assert.match(rentalShanghai, /как его получить в Шанхае/);
assert.match(rentalShanghai, /临时机动车驾驶许可/);
assert.match(rentalShanghai, /Хунцяо/);
assert.match(rentalShanghai, /Online learning/);
assert.match(rentalShanghai, /не моложе 18 лет/);
assert.match(rentalShanghai, /сверено 01\.12\.2026/);
assert.match(rentalShanghai, /ut-dot-green/);
assert.match(rentalShanghai, /Нужна машина с водителем — в разделе «Такси»/);
assert.match(rentalShanghai, /data-path="\/trip\/transport\/taxi"/);
assert.match(rentalShanghai, /data-shell="save-open" data-section="transport"/);
assert.match(rentalShanghai, /Выберите разделы и поездку/);
assert.equal(rentalShanghai.includes("10 юаней"), false);
assert.equal(rentalShanghai.includes("Собираем данные по этому городу — добавим, как только сверим"), false);
assert.equal(rentalShanghai.includes("Выбрать свой город"), false);
assert.equal(rentalShanghai.includes("для примера"), false);
const rentalBeijing = rentalScreen({ transportCardCity: "beijing" });
assert.match(rentalBeijing, /data-rental-city="beijing"/);
assert.match(rentalBeijing, /как его получить в Пекине/);
assert.match(rentalBeijing, /10 юаней за бланк/);
assert.match(rentalBeijing, /трёх рабочих дней/);
assert.match(rentalBeijing, /аэропорта Шоуду/);
assert.match(rentalBeijing, /не моложе 18 лет/);
assert.match(rentalBeijing, /главном отделении/);
assert.equal(rentalBeijing.includes("Хунцяо"), false);
assert.equal(rentalBeijing.includes("Online learning"), false);
assert.equal(rentalBeijing.includes("Собираем данные по этому городу — добавим, как только сверим"), false);
const rentalGuangzhou = renderShell(shellState({
  route: parseShellRoute("#/guide/china/transport/rental"),
  trips: [],
  transportCardCity: "guangzhou",
  transportCardChosen: true,
}));
assert.match(rentalGuangzhou, /data-rental-city="guangzhou"/);
assert.match(rentalGuangzhou, /Как получить его в этом городе — ещё собираем/);
assert.match(rentalGuangzhou, /временное китайское разрешение/);
assert.match(rentalGuangzhou, /C1/);
assert.match(rentalGuangzhou, /C2/);
assert.match(rentalGuangzhou, /В Гонконге у посетителя другие правила/);
assert.match(rentalGuangzhou, /Это не правила материкового Китая/);
assert.match(rentalGuangzhou, /По этому городу ещё нет местных сведений/);
assert.match(rentalGuangzhou, /Собираем данные по этому городу — добавим, как только сверим/);
assert.match(rentalGuangzhou, /норма про аренду в Китае/);
assert.match(rentalGuangzhou, /data-shell="save-open" data-section="transport"/);
assert.match(rentalGuangzhou, /Нужна машина с водителем — в разделе «Такси»/);
assert.equal(rentalGuangzhou.includes("10 юаней"), false);
assert.equal(rentalGuangzhou.includes("Хунцяо"), false);
assert.equal(rentalGuangzhou.includes("Online learning"), false);
assert.equal(rentalGuangzhou.includes("18 лет"), false);
assert.equal(rentalGuangzhou.includes("Как арендовать"), false);
assert.equal(rentalGuangzhou.includes("Стоимость"), false);
assert.equal((rentalGuangzhou.match(/Собираем данные по этому городу — добавим, как только сверим/g) || []).length, 1);
const rentalExample = renderShell(shellState({
  route: parseShellRoute("#/guide/china/transport/rental"),
  trips: [],
}));
assert.match(rentalExample, /data-rental-city="shanghai"/);
assert.match(rentalExample, /Шанхай для примера — данные настоящие и сверены/);
assert.match(rentalExample, /Выбрать свой город/);
assert.match(rentalExample, /data-shell="transport-card-pick"/);
assert.match(rentalExample, /Хунцяо/);
assert.equal(rentalExample.includes("Собираем данные по этому городу — добавим, как только сверим"), false);
assert.equal(rentalShanghai.includes("Сутки, залог"), false);
assert.equal(rentalShanghai.includes("пока не проверено"), false);
for (const absent of ["80–300", "2 000", "50–150", "8–9", "92-й"]) {
  assert.equal(rentalShanghai.includes(absent), false, absent);
}

const guideTransport = renderShell(shellState({
  route: parseShellRoute("#/guide/china/transport"),
}));
assert.match(guideTransport, /data-slot="guide-transport"/);
assert.match(guideTransport, /Метро/);
const unknownCountry = renderShell(shellState({
  route: parseShellRoute("#/guide/turkey/transport"),
}));
assert.match(unknownCountry, /data-slot="guide-transport"/);
assert.match(unknownCountry, /Метро/);
assert.match(unknownCountry, /Стамбул/);
assert.equal(unknownCountry.includes("Пудун"), false);
assert.equal(unknownCountry.includes(GATHERING_COUNTRY_TEXT), false);
assert.equal(unknownCountry.includes("Собираем данные по этому городу — добавим, как только сверим"), false);
assert.equal(unknownCountry.includes("пока не проверено"), false);
assert.equal(unknownCountry.includes("ещё не собран"), false);

const cardFacts = TRANSPORT_CATALOG.china.cards;
assert.equal(transportDerived.cards.length, cardFacts.length);
for (const fact of cardFacts) {
  assert.equal(fact.sourceKind, "official", fact.id);
  assert.equal(fact.source_type, "official", fact.id);
  assert.equal(fact.checked, "2026-12-01", fact.id);
  assert.equal(fact.zone, "green", fact.id);
  assert.equal(fact.sourceUrl.startsWith("https://"), true, fact.id);
  assert.equal(lineCheckLabel(fact), "сверено 01.12.2026", fact.id);
  assert.equal(fact.text.includes("без китайского номера"), false, fact.id);
}
assert.equal(cardFacts.some((fact) => fact.city === "shanghai" && fact.id === "sha_tap_to_ride"), true);
assert.equal(cardFacts.some((fact) => fact.city === "beijing" && fact.id === "bj_tap_to_ride"), true);
const passFact = cardFacts.find((fact) => fact.id === "sha_shanghai_pass_exists");
assert.equal(passFact.block, "catalog");
assert.match(passFact.text, /не указывает/);
assert.equal(/\d+\s*юан/.test(passFact.text), false);
assert.equal(/Airport|аэропорт/i.test(cardFacts.find((fact) => fact.id === "bj_beijing_pass_modes").text), false);
assert.equal(/Airport|аэропорт/i.test(cardFacts.find((fact) => fact.id === "bj_yikatong_modes").text), false);
assert.equal(cardFacts.some((fact) => /BEIJING PASS/.test(fact.text) && /скидк/i.test(fact.text)), false);

function cardScreen(extra, catalog) {
  const state = shellState({
    route: parseShellRoute("#/trip/transport/card"),
    trips: [DEMO_TRIP],
    ...extra,
  });
  return catalog ? renderTransportCard(state, catalog) : renderShell(state);
}
const cardShanghai = cardScreen();
assert.match(cardShanghai, /data-slot="transport-card"/);
assert.match(cardShanghai, /data-card-city="shanghai"/);
assert.equal(cardShanghai.includes("для примера"), false);
assert.equal(cardShanghai.includes("Выбрать свой город"), false);
assert.match(cardShanghai, /Коротко о транспортной карте/);
assert.match(cardShanghai, /Карта с балансом, QR в приложениях или своя бесконтактная карта на турникете/);
assert.match(cardShanghai, /Shanghai Public Transportation Card/);
assert.match(cardShanghai, /data-id="shanghai" aria-pressed="true"/);
assert.match(cardShanghai, /data-id="beijing" aria-pressed="false"/);
assert.match(cardShanghai, /e-CNY \(Tap to Ride\)/);
assert.match(cardShanghai, /«上海交通卡»/);
assert.match(cardShanghai, /привязанный к WeChat номер телефона/);
assert.match(cardShanghai, /залог за карту 20 юаней, залог возвращаемый/);
assert.match(cardShanghai, /Памятная карта: залог не возвращается/);
assert.match(cardShanghai, /автоматах CVM/);
assert.match(cardShanghai, /Хунцяо T2/);
assert.match(cardShanghai, /Код Suishenma \(через 12306\)/);
assert.match(cardShanghai, /скидку 1 юань/);
assert.match(cardShanghai, /скидка 10%/);
assert.match(cardShanghai, /сверено 01\.12\.2026/);
assert.match(cardShanghai, /ut-dot-green/);
assert.match(cardShanghai, /Цзюцзян лу, 609/);
assert.match(cardShanghai, /Луцзябан лу, 1298/);
assert.match(cardShanghai, /30 дней после открытия/);
assert.match(cardShanghai, /комиссию 5%/);
assert.match(cardShanghai, /data-shell="save-open" data-section="transport"/);
assert.match(cardShanghai, /Выберите разделы и поездку/);
assert.equal((cardShanghai.match(/<details class="ut-tr-fold"/g) || []).length, 12);
assert.equal((cardShanghai.match(/<details class="ut-tr-fold" open>/g) || []).length, 2);
assert.match(cardShanghai, /Коротко об аренде авто/);
assert.match(cardShanghai, /<details class="ut-tr-fold" open><summary><span><span class="ut-tr-bi">💳<\/span>Как оплатить/);
assert.match(cardShanghai, /<details class="ut-tr-fold"><summary><span><span class="ut-tr-bi">🔗<\/span>Источники/);
assert.equal(cardShanghai.includes("ut-gather"), false);
assert.equal(cardShanghai.includes("пока не проверено"), false);
assert.equal(cardShanghai.includes("как сэкономить"), false);
assert.equal(cardShanghai.includes("без китайского номера"), false);
assert.equal(cardShanghai.includes("Shanghai Pass"), false);
assert.equal(cardShanghai.includes("BEIJING PASS"), false);
assert.equal(cardShanghai.includes("Yikatong"), false);
assert.deepEqual((cardShanghai.match(/\d{2}\.\d{2}(?:\.\d+)?/g) || []).filter((item) => !/^\d{2}\.\d{2}\.\d{4}$/.test(item)), []);
const shanghaiSources = cardShanghai.indexOf("Источники");
assert.equal(cardShanghai.slice(0, shanghaiSources).includes("30 дней"), false);
assert.equal(cardShanghai.slice(0, shanghaiSources).includes("Цзюцзян"), false);
assert.equal(cardShanghai.slice(0, shanghaiSources).includes("5%"), false);
assert.equal(cardShanghai.slice(shanghaiSources).includes("30 дней"), true);
assert.equal(cardShanghai.slice(shanghaiSources).includes("Цзюцзян"), true);

const cardBeijing = cardScreen({ trips: [{ ...DEMO_TRIP, destination: "Пекин" }] });
assert.match(cardBeijing, /data-card-city="beijing"/);
assert.match(cardBeijing, /data-id="beijing" aria-pressed="true"/);
assert.match(cardBeijing, /BEIJING PASS для иностранцев/);
assert.match(cardBeijing, /стоимость самой карты не возвращают/);
assert.match(cardBeijing, /SilkPass/);
assert.match(cardBeijing, /NFC-виртуальные карты для иностранных посетителей сейчас недоступны/);
assert.match(cardBeijing, /две аэропортные/);
assert.match(cardBeijing, /一卡通/);
assert.match(cardBeijing, /после 100 юаней скидка 20%/);
assert.match(cardBeijing, /после 400 юаней скидка не действует/);
assert.match(cardBeijing, /сверено 01\.12\.2026/);
assert.match(cardBeijing, /beijing\.gov\.cn · тарифы муниципальной карты/);
assert.equal((cardBeijing.match(/<details class="ut-tr-fold"/g) || []).length, 12);
assert.equal((cardBeijing.match(/ut-gather/g) || []).length, 0);
assert.equal(cardBeijing.includes("上海交通卡"), false);
assert.equal(cardBeijing.includes("Suishenma"), false);
assert.equal(cardBeijing.includes("без китайского номера"), false);
assert.equal(cardBeijing.includes("WeChat"), false);
assert.equal(cardBeijing.includes("не к BEIJING PASS"), false);
assert.deepEqual((cardBeijing.match(/\d{2}\.\d{2}(?:\.\d+)?/g) || []).filter((item) => !/^\d{2}\.\d{2}\.\d{4}$/.test(item)), []);
const coverAt = cardBeijing.indexOf("Где действует");
const discountAt = cardBeijing.indexOf("Скидки");
const coverText = cardBeijing.slice(coverAt, discountAt);
assert.equal(/Airport|аэропорт/i.test(coverText), false);
const discountText = cardBeijing.slice(discountAt, cardBeijing.indexOf("Источники"));
assert.equal(discountText.includes("BEIJING PASS"), false);
assert.match(discountText, /50%/);

const cardOther = cardScreen({ trips: [{ ...DEMO_TRIP, destination: "Гуанчжоу" }] });
assert.match(cardOther, /data-card-city="trip"/);
assert.match(cardOther, /<p class="ut-lead ut-tr-kicker">Гуанчжоу<\/p>/);
assert.match(cardOther, /Собираем данные по этому городу — добавим, как только сверим/);
assert.equal((cardOther.match(/ut-gather/g) || []).length, 1);
assert.equal((cardOther.match(/ut-tr-fold/g) || []).length, 3);
assert.match(cardOther, /data-id="trip" aria-pressed="true">Гуанчжоу<\/button><button type="button" class="ut-chip" data-shell="transport-card-city" data-id="shanghai" aria-pressed="false">Шанхай<\/button><button type="button" class="ut-chip" data-shell="transport-card-city" data-id="beijing" aria-pressed="false">Пекин<\/button>/);
assert.match(cardOther, /data-shell="save-open" data-section="transport"/);
assert.equal(cardOther.includes("BEIJING PASS"), false);
assert.equal(cardOther.includes("上海交通卡"), false);
assert.equal(cardOther.includes("Коротко о транспортной карте"), false);
assert.equal(cardOther.includes("для примера"), false);
assert.equal(cardOther.includes("Выбрать свой город"), false);
const cardOtherShanghai = cardScreen({
  trips: [{ ...DEMO_TRIP, destination: "Гуанчжоу" }],
  transportCardCity: "shanghai",
});
assert.match(cardOtherShanghai, /data-card-city="shanghai"/);
assert.match(cardOtherShanghai, /上海交通卡/);
assert.equal(cardOtherShanghai.includes("Собираем данные по этому городу — добавим, как только сверим"), false);
assert.match(cardOtherShanghai, /data-id="trip" aria-pressed="false">Гуанчжоу/);
const cardOtherBack = cardScreen({
  trips: [{ ...DEMO_TRIP, destination: "Гуанчжоу" }],
  transportCardCity: "trip",
});
assert.match(cardOtherBack, /data-card-city="trip"/);
assert.match(cardOtherBack, /<p class="ut-lead ut-tr-kicker">Гуанчжоу<\/p>/);
const cardForced = cardScreen({
  trips: [{ ...DEMO_TRIP, destination: "Пекин" }],
  transportCardCity: "shanghai",
});
assert.match(cardForced, /data-card-city="shanghai"/);
assert.equal(cardForced.includes("BEIJING PASS"), false);
const cardGuide = renderShell(shellState({
  route: parseShellRoute("#/guide/china/transport/card"),
  trips: [{ ...DEMO_TRIP, destination: "Пекин" }],
}));
assert.match(cardGuide, /data-card-city="beijing"/);
const cardGuideEmpty = renderShell(shellState({
  route: parseShellRoute("#/guide/china/transport/card"),
  trips: [],
}));
assert.match(cardGuideEmpty, /data-card-city="shanghai"/);
assert.match(cardGuideEmpty, /上海交通卡/);
assert.match(cardGuideEmpty, /Шанхай для примера — данные настоящие и сверены/);
assert.match(cardGuideEmpty, /Выбрать свой город/);
assert.match(cardGuideEmpty, /data-id="shanghai" aria-pressed="true"/);
assert.match(cardGuideEmpty, /data-id="beijing" aria-pressed="false"/);
assert.equal(cardGuideEmpty.includes('data-id="trip"'), false);
assert.equal(cardGuideEmpty.includes("Собираем данные по этому городу — добавим, как только сверим"), false);
const cardSlot = cardGuideEmpty.slice(cardGuideEmpty.indexOf('data-slot="transport-card"'), cardGuideEmpty.indexOf("Выберите разделы и поездку"));
assert.equal(cardSlot.includes('data-path="/trip"'), false);
assert.match(cardSlot, /data-shell="transport-card-pick"/);
function bareCard(extra) {
  return renderShell(shellState({
    route: parseShellRoute("#/guide/china/transport/card"),
    trips: [],
    ...extra,
  }));
}
const cardExampleBeijing = bareCard({ transportCardCity: "beijing" });
assert.match(cardExampleBeijing, /Пекин для примера — данные настоящие и сверены/);
assert.equal(cardExampleBeijing.includes("Шанхай для примера"), false);
assert.match(cardExampleBeijing, /BEIJING PASS/);
const cardList = bareCard({ transportCardCityOpen: true });
assert.match(cardList, /data-shell="transport-card-choose" data-id="beijing">Пекин<\/button><button type="button" data-shell="transport-card-choose" data-id="shanghai">Шанхай<\/button><button type="button" data-shell="transport-card-choose" data-id="guangzhou">Гуанчжоу<\/button>/);
const cardChosenSha = bareCard({ transportCardChosen: true, transportCardCity: "shanghai" });
assert.equal(cardChosenSha.includes("для примера"), false);
assert.match(cardChosenSha, /上海交通卡/);
assert.match(cardChosenSha, /Выбрать свой город/);
const cardChosenBj = bareCard({ transportCardChosen: true, transportCardCity: "beijing" });
assert.equal(cardChosenBj.includes("для примера"), false);
assert.match(cardChosenBj, /BEIJING PASS/);
const cardChosenGz = bareCard({ transportCardChosen: true, transportCardCity: "guangzhou" });
assert.equal(cardChosenGz.includes("для примера"), false);
assert.match(cardChosenGz, /<p class="ut-lead ut-tr-kicker">Гуанчжоу<\/p>/);
assert.match(cardChosenGz, /Собираем данные по этому городу — добавим, как только сверим/);
assert.equal((cardChosenGz.match(/ut-gather/g) || []).length, 1);
assert.equal((cardChosenGz.match(/ut-tr-fold/g) || []).length, 3);
assert.equal(cardChosenGz.includes("上海交通卡"), false);
assert.equal(cardChosenGz.includes("BEIJING PASS"), false);
assert.match(cardChosenGz, /data-shell="save-open" data-section="transport"/);
assert.match(cardChosenGz, /Выбрать свой город/);
const cardBlank = cardScreen({ trips: [{ ...DEMO_TRIP, destination: "  " }] });
assert.match(cardBlank, /data-card-city="shanghai"/);
assert.match(cardBlank, /上海交通卡/);
assert.match(cardBlank, /Шанхай для примера — данные настоящие и сверены/);
assert.equal(cardBlank.includes('data-id="trip"'), false);
assert.equal(cardBlank.includes("Собираем данные по этому городу — добавим, как только сверим"), false);

const cardEmpty = renderTransportCard(shellState({
  route: parseShellRoute("#/trip/transport/card"),
  trips: [DEMO_TRIP],
}), { cards: [] });
assert.match(cardEmpty, /Собираем данные по этому городу — добавим, как только сверим/);
assert.equal((cardEmpty.match(/ut-gather/g) || []).length, 1);
assert.equal((cardEmpty.match(/ut-tr-fold/g) || []).length, 0);
assert.match(cardEmpty, /data-shell="save-open" data-section="transport"/);
const cardOne = renderTransportCard(shellState({
  route: parseShellRoute("#/trip/transport/card"),
  trips: [DEMO_TRIP],
}), {
  cards: [cardFacts.find((fact) => fact.id === "sha_tap_to_ride")],
});
assert.equal((cardOne.match(/ut-tr-fold/g) || []).length, 2);
assert.equal((cardOne.match(/ut-gather/g) || []).length, 0);
assert.match(cardOne, /Как оплатить/);
assert.match(cardOne, /Источники/);
assert.equal(cardOne.includes("Залог и возврат"), false);

assert.equal(parseShellRoute("#/promo").name, "home");
assert.equal(retiredAdsPath("#/promo"), true);
assert.equal(retiredAdsPath("#/offers"), true);
assert.equal(parseShellRoute("#/save/transport/trip").name, "save");
assert.equal(parseShellRoute("#/save/transport/trip").section, "transport");
assert.equal(backTarget(parseShellRoute("#/save/transport/guide/china")), "/guide/china/transport");
assert.equal(backTarget(parseShellRoute("#/save/pay/trip")), "/trip/pay");

const saveScreen = renderShell(shellState({
  route: parseShellRoute("#/save/transport/trip"),
  trips: [DEMO_TRIP],
  saveSections: ["transport"],
  saveTripId: DEMO_TRIP.id,
}));
assert.match(saveScreen, /Выберите разделы и поездку/);
assert.match(saveScreen, /Подтвердить сохранение/);
assert.match(saveScreen, /data-id="transport"[^>]*aria-pressed="true"/);
assert.match(saveScreen, /Москва → Шанхай/);
assert.equal(saveScreen.includes("8/8"), false);

const promoScreen = renderShell(shellState({
  route: parseShellRoute("#/promo"),
  trips: [DEMO_TRIP],
}));
assert.match(promoScreen, /Популярные страны/);
assert.equal(promoScreen.includes("Промокоды"), false);
assert.equal(promoScreen.includes("Яндекс Путешествия"), false);
assert.equal(promoScreen.includes("Показать промокод"), false);

const storyOpen = renderStories({ stories: 0, storyConsent: false });
assert.match(storyOpen, /Пропустить/);
assert.match(storyOpen, /Помощник в поездках за границу/);
const storyFinal = renderStories({ stories: 7, storyConsent: false });
assert.equal(storyFinal.includes("Пропустить"), false);
assert.equal(storyFinal.includes("8/8"), false);
assert.match(storyFinal, /linear-gradient/);
assert.match(storyFinal, /Продолжить с согласием/);
assert.match(storyFinal, /Открыть без согласия/);
assert.match(storyFinal, /16\.10\.2026|Текст согласия/);
assert.match(renderShell(shellState({ route: parseShellRoute("#/profile") })), /stories-open/);

const memo = buildMemo({
  trip: {
    ...DEMO_TRIP,
    passport: "4510123456",
    number: "9988777390",
    bank: "Сбер",
  },
  sections: ["entry", "pay", "link", "insurance", "transport"],
  created: "2026-11-29",
});
const memoText = JSON.stringify(memo);
assert.match(memo.title, /Москва → Шанхай/);
assert.match(memo.subtitle, /2026/);
assert.equal(memoText.includes("пока не проверено"), false);
assert.match(memoText, /Собираем данные по этой стране — добавим, как только сверим/);
assert.match(memoText, /сверено 27\.10\.2026/);
assert.equal(memoText.includes("свой замер"), false);
assert.match(memoText, /50 000 ¥/);
assert.match(memoText, /03\.12\.2026/);
assert.equal(memoText.includes("rshb.ru"), false);
assert.equal(memo.links.some((item) => String(item.url || "").includes("rshb.ru")), false);
assert.match(memoText, /Т-Банк/);
assert.match(memoText, /ВТБ/);
assert.match(memoText, /Мой МТС/);
assert.equal(memo.blocks.every((block) => (block.facts || []).length <= 4), true);
assert.match(memoText, /Ещё \d+ подробност/);
assert.equal(memoText.includes("открытие 6 000"), false);
assert.equal(memoText.includes("источник от 11.04.2024"), false);
assert.equal(memoText.includes("$50 000 в год"), false);
assert.equal(memoText.includes("по отзывам, 31.10.2026"), false);
assert.equal(memoText.includes("сверено 11.04.2024"), false);
assert.equal(memoText.includes("Дата справочника"), false);
assert.equal(memoText.includes("проверено "), false);
assert.match(memoText, /english\.shanghai\.gov\.cn|mfa\.gov\.cn/);
assert.match(memoText, /Транспортная карта: Карта с балансом/);
assert.equal(memoText.includes("4510123456"), false);
assert.equal(memoText.includes("9988777390"), false);
for (const word of ["Сбер", "OAG", "CAAC"]) {
  assert.equal(memoText.includes(word), false, word);
}
const qr = qrMatrix(memo.links[0].url, { mask: 0 });
assert.equal(qr.modules.length, qr.size);
assert.equal(qr.modules[0][0], 1);

const fontBytes = {
  regular: readFileSync(new URL("../miniapp/fonts/DejaVuSans.ttf", import.meta.url)),
  bold: readFileSync(new URL("../miniapp/fonts/DejaVuSans-Bold.ttf", import.meta.url)),
};
const pdf = buildMemoPdf(memo, fontBytes);
const pdfRaw = Buffer.from(pdf).toString("latin1");
assert.equal(pdfRaw.includes("DejaVuSans-Bold"), true);
assert.equal(pdfRaw.includes("/F2"), true);
const read = readMemoPdf(pdf);
assert.equal(read.pages, 2);
assert.equal(read.text.includes("Подробности не поместились"), false);
assert.equal(read.links.includes("https://t.me/TravelPaymentsGuideBot"), true);
assert.equal(read.links.some((url) => url.includes("gov.cn")), true);
assert.equal(read.text.includes("пока не проверено"), false);
assert.match(read.text.replace(/\s+/g, " "), /Собираем данные/);
assert.match(read.text, /сверено/);
assert.equal(read.text.includes("свой замер"), false);
assert.equal(read.text.includes("источник от 11.04.2024"), false);
assert.match(read.text, /Ещё \d+ подробност/);
assert.match(read.text, /Москва/);
assert.match(read.text, /Шанхай/);
assert.match(read.text, /Официальные ссылки/);
assert.match(read.text, /Источники и свежесть/);
assert.match(read.text, /2026/);
assert.match(read.text, /Умный туризм/);
assert.equal(read.text.includes("4510123456"), false);
for (const word of ["Сбер", "OAG", "CAAC"]) {
  assert.equal(read.text.includes(word), false, word);
}
assert.match(read.text, /Т-Банк/);
assert.match(read.text, /ВТБ/);
const sendSource = readFileSync(new URL("../miniapp/js/memo_send.js", import.meta.url), "utf8");
assert.match(sendSource, /\/api\/miniapp\/memo/);
assert.match(sendSource, /\/api\/miniapp\/memo-feedback/);
assert.equal(sendSource.includes("passport"), false);
assert.equal(sendSource.includes("supabase"), false);
const memoShellSource = readFileSync(new URL("../miniapp/js/shell.js", import.meta.url), "utf8");
assert.equal(memoShellSource.includes("memo-feedback"), true);
assert.equal(memoShellSource.includes("Спасибо, отзыв отправлен"), true);
const saveFn = memoShellSource.slice(memoShellSource.indexOf("async function confirmSave"), memoShellSource.indexOf("async function handle"));
assert.equal(saveFn.includes("memo-feedback"), false);
assert.equal(saveFn.includes("Отзыв о памятке"), false);

const homeBanner = renderShell(shellState({ route: parseShellRoute("#/home"), trips: [DEMO_TRIP] }));
assert.equal(homeBanner.includes("data-path=\"/promo\""), false);
assert.equal(homeBanner.includes("data-path=\"/offers\""), false);
assert.equal(homeBanner.includes("Партнёр"), false);
assert.equal(homeBanner.includes("Яндекс Путешествия"), false);
assert.equal(homeBanner.includes("Показать промокод"), false);
assert.equal(homeBanner.includes("home-offer"), false);
const offersLive = renderShell(shellState({
  route: parseShellRoute("#/offers"),
  today: "2026-12-13",
}));
assert.match(offersLive, /Популярные страны/);
assert.equal(offersLive.includes("Показать промокод"), false);
assert.equal(offersLive.includes("Акции"), false);
assert.equal(shellSource.includes("offer-copy"), false);
assert.match(shellSource, /clipboard\.writeText/);

const chinaHub = renderShell(shellState({ route: parseShellRoute("#/guide/china") }));
assert.match(chinaHub, /Материковый Китай\. Гонконг — отдельная страница\./);
assert.match(chinaHub, /Восточная Азия · часть разделов не сверена/);
assert.equal(chinaHub.includes("пример"), false);
assert.equal(chinaHub.includes("Здесь появятся"), false);
assert.equal(chinaHub.includes("data-shell-field=\"search\""), false);
assert.match(chinaHub, /Подойдут ли ваши способы оплаты\?/);
assert.match(chinaHub, /Сопоставьте сохранённые способы с выбранной страной\./);
assert.match(chinaHub, /Сверить с моими способами/);
assert.match(chinaHub, /data-path="\/guide\/china\/pay"/);
assert.match(chinaHub, /data-shell="legend-open"/);
assert.equal(chinaHub.includes("официальный источник"), false);
assert.match(chinaHub, /Условия въезда и проверка паспорта/);
assert.equal(chinaHub.includes("паспорт от 6 мес"), false);
assert.equal(chinaHub.includes("сверено 08.12.2026"), false);
assert.equal(chinaHub.includes("часть фактов ждёт перепроверки · свежие от 23.12.2026"), false);
assert.equal(chinaHub.includes("часть фактов ждёт перепроверки · свежие от 14.12.2026"), false);
assert.equal(chinaHub.includes("срок сверки истёк · последняя сверка 23.12.2026"), false);
assert.equal(chinaHub.includes("срок сверки истёк · последняя сверка 14.12.2026"), false);
assert.equal(chinaHub.includes("Мы перепроверим сведения. Это не значит, что правило уже изменилось."), false);
assert.match(chinaHub, /ut-svc-stale/);
assert.match(chinaHub, /Нужна перепроверка/);
assert.equal(chinaHub.includes("официальные источники и наши замеры"), false);
assert.equal(chinaHub.includes("нужна проверка"), false);
assert.match(chinaHub, /Сервисы/);
assert.match(chinaHub, /ut-svc-list/);
assert.match(chinaHub, /data-path="\/guide\/china\/entry"/);
assert.equal(chinaHub.includes('data-path="/guide/china/link"'), false);
assert.equal(chinaHub.includes('data-path="/guide/china/insurance"'), false);
assert.equal(chinaHub.includes('data-path="/guide/china/tax-free"'), false);
assert.match(chinaHub, /data-path="\/guide\/airlines"/);
assert.match(chinaHub, /Скоро добавим: Связь, Страховка, Tax free/);
assert.match(chinaHub, /Скачать PDF-памятку/);
assert.match(chinaHub, /data-shell="memo-quick" data-slug="china"/);
assert.match(chinaHub, /Настроить разделы/);
assert.match(chinaHub, /data-shell="save-open" data-section="hub"/);
assert.equal(chinaHub.includes("Сообщить, если изменилось"), false);
assert.equal(chinaHub.includes("обновлённую памятку пришлём в чат"), false);
assert.equal((chinaHub.match(/class="ut-svc-row ut-tile(?: ut-tile-stale)?"/g) || []).length, 4);
assert.equal((chinaHub.match(/ut-tile-stale/g) || []).length, 2);
const chinaTiles = hubTiles("china");
assert.equal(chinaTiles.find((tile) => tile.id === "entry").zone, "green");
assert.equal(chinaTiles.find((tile) => tile.id === "entry").label, "сверено 08.12.2026");
assert.equal(chinaTiles.find((tile) => tile.id === "pay").zone, "yellow");
assert.equal(chinaTiles.find((tile) => tile.id === "pay").stale, true);
assert.equal(chinaTiles.find((tile) => tile.id === "pay").label, "часть фактов ждёт перепроверки · свежие от 23.12.2026");
assert.equal(chinaTiles.find((tile) => tile.id === "link").label, "нужна проверка");
assert.equal(chinaTiles.find((tile) => tile.id === "transport").stale, true);
assert.equal(chinaTiles.find((tile) => tile.id === "transport").label, "часть фактов ждёт перепроверки · свежие от 14.12.2026");
assert.equal(sectionStamp([]).label, "нужна проверка");
assert.equal(sectionStamp([{
  text: "Риск",
  zone: "red",
  sourceKind: "media",
  checked: "2026-10-13",
}]).label, "нужна проверка");
assert.equal(sectionStamp([{
  text: "Риск",
  zone: "red",
  sourceKind: "media",
  sourceUrl: "https://example.com/risk",
  checked: "2026-12-01",
}]).zone, "red");
const stale = sectionStamp([{
  text: "Правило",
  zone: "green",
  sourceKind: "official",
  sourceUrl: "https://example.com/rule",
  checked: "2026-01-02",
  stale: true,
}]);
assert.equal(stale.stale, true);
assert.match(stale.label, /срок сверки истёк · последняя сверка 02\.01\.2026/);
const mixedStamp = sectionStamp([
  {
    text: "Старое правило",
    zone: "green",
    sourceKind: "official",
    sourceUrl: "https://example.com/old",
    checked: "2026-01-02",
    stale: true,
  },
  {
    text: "Свежее правило",
    zone: "green",
    sourceKind: "official",
    sourceUrl: "https://example.com/new",
    checked: "2026-12-10",
  },
], "2026-12-15");
assert.equal(mixedStamp.stale, true);
assert.equal(mixedStamp.label, "часть фактов ждёт перепроверки · свежие от 10.12.2026");
const allStale = sectionStamp([
  {
    text: "Старое правило",
    zone: "green",
    sourceKind: "official",
    sourceUrl: "https://example.com/old",
    checked: "2026-01-02",
    stale: true,
  },
  {
    text: "Ещё старше",
    zone: "green",
    sourceKind: "official",
    sourceUrl: "https://example.com/older",
    checked: "2025-12-01",
    stale: true,
  },
], "2026-12-15");
assert.equal(allStale.label, "срок сверки истёк · последняя сверка 01.12.2025");

const entryScreen = renderShell(shellState({ route: parseShellRoute("#/guide/china/entry") }));
assert.match(entryScreen, /Безвиз для паспорта РФ до 30 дней/);
assert.match(entryScreen, /сверено 08\.12\.2026/);
assert.equal(entryScreen.includes(GATHERING_COUNTRY_TEXT), false);
assert.equal(backTarget(parseShellRoute("#/guide/china/entry")), "/guide/china");
assert.equal(parseShellRoute("#/guide/china/tax-free").section, "tax-free");
assert.equal(parseShellRoute("#/guide/china/pay").name, "country-pay");
const linkScreen = renderShell(shellState({ route: parseShellRoute("#/guide/thailand/link") }));
assert.match(linkScreen, new RegExp(GATHERING_COUNTRY_TEXT.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
assert.equal(linkScreen.includes("по этому городу"), false);

assert.equal(countryHasFacts("hong_kong"), true);
assert.equal(countryCover("hong_kong"), "Гонконг — отдельный регион. Правила материкового Китая здесь не действуют.");
const hongKong = renderShell(shellState({ route: parseShellRoute("#/guide/hong_kong") }));
assert.equal(hongKong.includes(GATHERING_COUNTRY_TEXT), false);
assert.equal(hongKong.includes("Материковый Китай"), false);
assert.match(hongKong, /Гонконг — отдельный регион/);
assert.equal(hongKong.includes("Безвиз"), false);
assert.match(hongKong, /class="ut-svc-row ut-tile/);
assert.equal(hongKong.includes("по этому городу"), false);
const georgia = renderShell(shellState({ route: parseShellRoute("#/guide/georgia") }));
assert.match(georgia, /data-path="\/guide\/georgia\/entry"/);
assert.equal(georgia.includes(GATHERING_COUNTRY_TEXT), false);
const georgiaTiles = hubTiles("georgia");
assert.equal(georgiaTiles.find((tile) => tile.id === "entry").zone, "green");
assert.equal(georgiaTiles.find((tile) => tile.id === "entry").stale, false);
assert.equal(georgiaTiles.find((tile) => tile.id === "entry").label, "сверено 14.12.2026");
const georgiaEntry = renderShell(shellState({ route: parseShellRoute("#/guide/georgia/entry") }));
assert.match(georgiaEntry, /С 01\.01\.2026 на весь срок пребывания нужна медицинская страховка/);
assert.match(georgiaEntry, /30 000 лари/);
assert.match(georgiaEntry, /26\.12\.2025/);
assert.match(georgiaEntry, /сверено 14\.12\.2026/);
assert.match(georgiaEntry, /ut-dot-green/);
assert.equal(georgiaEntry.includes(GATHERING_COUNTRY_TEXT), false);
assert.equal(georgiaEntry.includes("банк"), false);
assert.equal(georgiaEntry.includes("решение по продукту"), false);
assert.equal(backTarget(parseShellRoute("#/guide/georgia/entry")), "/guide/georgia");
assert.equal(backTarget(parseShellRoute("#/save/hub/guide/china")), "/guide/china");

const egypt = renderShell(shellState({ route: parseShellRoute("#/guide/egypt") }));
assert.match(egypt, /Египет/);
assert.equal(egypt.includes(">Страна<"), false);
assert.match(egypt, /data-slug="egypt"/);
const egyptTransport = renderShell(shellState({ route: parseShellRoute("#/guide/egypt/transport") }));
assert.match(egyptTransport, /Египет|Транспорт/);
assert.match(egyptTransport, /Собираем данные по этой стране/);
assert.equal(egyptTransport.includes("Собираем данные по этому городу"), false);
const uzbekistan = renderShell(shellState({ route: parseShellRoute("#/guide/uzbekistan") }));
assert.match(uzbekistan, /Узбекистан/);
const vietnam = renderShell(shellState({ route: parseShellRoute("#/guide/vietnam") }));
assert.match(vietnam, /Вьетнам/);
const indonesia = renderShell(shellState({ route: parseShellRoute("#/guide/indonesia") }));
assert.match(indonesia, /Индонезия/);
const india = renderShell(shellState({ route: parseShellRoute("#/guide/india") }));
assert.match(india, /Индия/);

const emptyProfile = renderShell(shellState({ route: parseShellRoute("#/profile"), trips: [] }));
assert.match(emptyProfile, /Часть наград пока недоступна без данных профиля/);
assert.match(emptyProfile, /Пока нет поездок/);
assert.equal(emptyProfile.includes("Отправлено в чат"), false);
assert.equal(emptyProfile.includes("Памятки поездки появятся здесь"), false);
const payOnly = renderShell(shellState({
  route: parseShellRoute("#/profile"),
  payments: [{ title: "Alipay", kind: "app", system: "alipay" }],
}));
assert.equal(payOnly.includes("Часть наград пока недоступна"), false);
assert.match(payOnly, /Отзывы и находки — когда захотите/);
const tripNoMemo = renderShell(shellState({
  route: parseShellRoute("#/profile"),
  trips: [DEMO_TRIP],
}));
assert.equal(tripNoMemo.includes("Оставить отзыв о памятке"), false);
assert.equal(tripNoMemo.includes("Пока нет поездок"), false);
assert.match(tripNoMemo, /Памятка ещё не собрана/);
const tripsNoMemo = renderShell(shellState({
  route: parseShellRoute("#/trips"),
  trips: [DEMO_TRIP],
}));
assert.equal(tripsNoMemo.includes("Оставить отзыв о памятке"), false);
const memoTrip = { ...DEMO_TRIP, memos: [{ title: "Китай", created: "2026-11-01", sections: ["entry"] }] };
const memoProfile = renderShell(shellState({
  route: parseShellRoute("#/profile"),
  trips: [memoTrip],
}));
assert.equal(memoProfile.includes("Отправлено в чат"), false);
assert.equal(memoProfile.includes("прислать свежую версию"), false);
assert.match(memoProfile, /Оставить отзыв о памятке/);
assert.match(memoProfile, /data-path="\/trips"/);
const memoTrips = renderShell(shellState({
  route: parseShellRoute("#/trips"),
  trips: [memoTrip],
}));
assert.match(memoTrips, /Оставить отзыв о памятке/);
assert.match(memoTrips, /data-shell="memo-feedback"/);
assert.match(memoTrips, /Памятка · Въезд · 2026-11-01/);
assert.equal(memoTrips.includes("Памятка · entry"), false);
const memoFeedback = renderShell(shellState({
  route: parseShellRoute("#/trips/feedback"),
  trips: [memoTrip],
  sheet: "memo-feedback",
}));
assert.match(memoFeedback, /Отзыв о памятке/);
assert.match(memoFeedback, /Что было полезно, а чего не хватило\? Мы рассматриваем каждый отзыв, чтобы сделать памятку ещё удобнее\./);
assert.match(memoFeedback, /Не вводите персональные данные, реквизиты карт и номера документов\./);
assert.match(memoFeedback, /Отправить/);
assert.match(memoFeedback, /Отмена/);
assert.match(memoFeedback, /<textarea /);
assert.equal(memoFeedback.includes("перк"), false);
assert.equal(memoFeedback.includes("плюшк"), false);
const memoSettings = renderShell(shellState({
  route: parseShellRoute("#/settings"),
  trips: [{ ...DEMO_TRIP, memos: [{ title: "Китай", created: "01.11.2026", sections: ["entry"] }] }],
}));
assert.match(memoSettings, /Китай · 01\.11\.2026 · прислать свежую версию/);

const walletWarn = renderShell(shellState({
  route: parseShellRoute("#/loyalty"),
  loyalty: [{ id: "c1", programId: "turkish-airlines", program: "Miles&Smiles", number: "12", allianceId: "star", title: "Card" }],
  loyaltyOpenId: "c1",
}));
assert.match(walletWarn, /Проверьте номер: обычно в нём от 8 до 16 цифр/);
assert.match(walletWarn, /Изменить/);
assert.equal(walletWarn.includes("Номер не похож"), false);
const walletPrefixed = renderShell(shellState({
  route: parseShellRoute("#/loyalty"),
  loyalty: [{ id: "c2", programId: "turkish-airlines", program: "Miles&Smiles", number: "TK508586321", allianceId: "star", title: "Card" }],
  loyaltyOpenId: "c2",
}));
assert.equal(walletPrefixed.includes("Проверьте номер: обычно в нём от 8 до 16 цифр"), false);
assert.match(walletPrefixed, /TK508586321/);
assert.match(walletPrefixed, /data-airline-logo="TK"/);
const loyaltyNamed = renderShell(shellState({
  route: parseShellRoute("#/loyalty/add"),
  passport: { given: "IVAN", surname: "IVANOV" },
}));
assert.match(loyaltyNamed, /Подставлено из паспорта/);
const loyaltyBlank = renderShell(shellState({ route: parseShellRoute("#/loyalty/add") }));
assert.equal(loyaltyBlank.includes("Подставлено из паспорта"), false);

for (const index of [0, 1, 2, 3, 5]) {
  const story = renderStories({ stories: index, storyConsent: false });
  assert.equal(story.includes("проверено"), false, `story ${index}`);
  assert.equal(story.includes("дата проверки"), false, `story ${index}`);
}
assert.match(renderStories({ stories: 0, storyConsent: false }), /Сверенные сведения для поездки/);
assert.match(renderStories({ stories: 1, storyConsent: false }), /Пример карточки/);
assert.equal(renderStories({ stories: 1, storyConsent: false }).includes("не сверено"), false);
assert.match(renderStories({ stories: 2, storyConsent: false }), /Пример сравнения/);
assert.equal(renderStories({ stories: 2, storyConsent: false }).includes("не сверено"), false);
assert.match(renderStories({ stories: 3, storyConsent: false }), /Дата сверки в примере: 02\.11\.2026/);
assert.match(renderStories({ stories: 3, storyConsent: false }), /Видно, когда проверяли данные/);
assert.match(renderStories({ stories: 5, storyConsent: false }), /Источники и даты сверки/);

assert.equal(cleanSubId("tg_blog"), "tg_blog");
assert.equal(cleanSubId("bad label"), "");
assert.equal(pickSubId({ startParam: "ig_bio", search: "", stored: "" }), "ig_bio");
assert.equal(pickSubId({ startParam: "guide_china", search: "?sub_id=landing_china", stored: "" }), "landing_china");
assert.equal(pickSubId({ startParam: "", search: "?utm_source=ig", stored: "" }), "");
assert.equal(pickSubId({ startParam: "", search: "?start=tg_post1", stored: "old" }), "tg_post1");
assert.equal(partnerSubId("ig-bio"), "ig_bio");
const taggedTrip = ticketVariants(DEMO_TRIP);
assert.equal(taggedTrip.length > 0, true);
assert.equal(taggedTrip[0].url, "");
const landing = readFileSync(new URL("../landing/index.html", import.meta.url), "utf8");
assert.match(landing, /\?start=\$\{encodeURIComponent\(start\)\}/);
assert.match(landing, /utm_source/);
assert.match(landing, /cleanLandingSubId/);
assert.equal(landing.includes("?text="), false);

const localFast = createMemoryBackend({
  "ut.personal.trips": JSON.stringify([{ id: "trip-local", destination: "Казань" }]),
  "ut.personal.settings": JSON.stringify({ language: "Русский", currency: "Рубли" }),
  "ut.personal.passport": JSON.stringify({ given: "IVAN" }),
  "ut.personal.loyalty": JSON.stringify([{ id: "card-1" }]),
  "ut.personal.payments": JSON.stringify([{ id: "pay-1" }]),
});
const hangingCloud = {
  getItem() {},
  setItem(_key, _value, cb) { cb(null); },
  removeItem(_key, cb) { cb(null); },
};
const fastStore = createPersonalStore({ local: localFast, cloud: hangingCloud });
const localStarted = Date.now();
assert.equal(fastStore.readLocal("trips")[0].destination, "Казань");
assert.equal(fastStore.readAllLocal().passport.given, "IVAN");
assert.equal(fastStore.readLocal("loyalty")[0].id, "card-1");
assert.equal(fastStore.readLocal("payments")[0].id, "pay-1");
assert.equal(Date.now() - localStarted < 50, true);

let batchCalls = 0;
const batchCloud = {
  data: {
    "ut.personal.trips": JSON.stringify([{ id: "trip-cloud", destination: "Пекин" }]),
    "ut.personal.settings": JSON.stringify({ language: "Русский", currency: "Доллары США" }),
  },
  getItem(key, cb) {
    cb(null, Object.prototype.hasOwnProperty.call(this.data, key) ? this.data[key] : null);
  },
  getItems(keys, cb) {
    batchCalls += 1;
    const values = {};
    for (const key of keys) values[key] = Object.prototype.hasOwnProperty.call(this.data, key) ? this.data[key] : "";
    cb(null, values);
  },
  setItem(key, value, cb) {
    this.data[key] = value;
    cb(null);
  },
  removeItem(key, cb) {
    delete this.data[key];
    cb(null);
  },
};
const batchLocal = createMemoryBackend({
  "ut.personal.trips": JSON.stringify([{ id: "trip-local", destination: "Казань" }]),
});
const batchStore = createPersonalStore({ local: batchLocal, cloud: batchCloud });
const synced = await batchStore.syncFromCloud();
assert.equal(batchCalls, 1);
assert.equal(synced.changed, true);
assert.equal(synced.sections.trips[0].destination, "Пекин");
assert.equal(batchStore.readLocal("trips")[0].destination, "Пекин");
assert.equal(batchStore.readLocal("settings").currency, "Доллары США");

const mergeLocal = createMemoryBackend({
  "ut.personal.trips": JSON.stringify([{ id: "trip-local", destination: "Казань" }]),
});
let releaseItems;
const delayedCloud = {
  data: {
    "ut.personal.trips": JSON.stringify([{ id: "trip-cloud", destination: "Пекин" }]),
  },
  getItem(key, cb) {
    cb(null, Object.prototype.hasOwnProperty.call(this.data, key) ? this.data[key] : null);
  },
  getItems(keys, cb) {
    releaseItems = () => {
      const values = {};
      for (const key of keys) values[key] = Object.prototype.hasOwnProperty.call(this.data, key) ? this.data[key] : "";
      cb(null, values);
    };
  },
  setItem(key, value, cb) {
    this.data[key] = value;
    cb(null);
  },
  removeItem(key, cb) {
    delete this.data[key];
    cb(null);
  },
};
const mergeStore = createPersonalStore({ local: mergeLocal, cloud: delayedCloud });
const pendingSync = mergeStore.syncFromCloud();
await mergeStore.write("trips", [{ id: "trip-edit", destination: "Сочи" }]);
releaseItems();
const merged = await pendingSync;
assert.equal(merged.sections.trips, undefined);
assert.equal(mergeStore.readLocal("trips")[0].destination, "Сочи");

const fallbackLocal = createMemoryBackend();
const fallbackCloud = {
  data: { "ut.personal.loyalty": JSON.stringify([{ id: "cloud-card" }]) },
  getItem(key, cb) {
    cb(null, Object.prototype.hasOwnProperty.call(this.data, key) ? this.data[key] : null);
  },
  setItem(key, value, cb) {
    this.data[key] = value;
    cb(null);
  },
  removeItem(key, cb) {
    delete this.data[key];
    cb(null);
  },
};
const fallbackStore = createPersonalStore({ local: fallbackLocal, cloud: fallbackCloud });
const fallbackSync = await fallbackStore.syncFromCloud({ timeoutMs: 200 });
assert.equal(fallbackSync.sections.loyalty[0].id, "cloud-card");

const mainSource = readFileSync(new URL("../miniapp/js/main.js", import.meta.url), "utf8");
assert.equal(mainSource.includes('from "./screens.js"'), false);
assert.equal(mainSource.includes('from "./ui.js"'), false);
assert.match(mainSource, /import\("\.\/screens\.js"\)/);
assert.match(mainSource, /void postJSON\("\/api\/miniapp\/session"/);
assert.equal(/await postJSON\("\/api\/miniapp\/session"/.test(mainSource.split("await loadLegacyUi()")[0]), false);
assert.match(mainSource, /const shellReady = import\("\.\/shell\.js"\)/);

const shellBoot = readFileSync(new URL("../miniapp/js/shell.js", import.meta.url), "utf8");
assert.equal(shellBoot.includes('from "./memo_pdf.js"'), false);
assert.equal(shellBoot.includes('from "./qr_code.js"'), false);
assert.equal(shellBoot.includes('from "./memo_content.js"'), false);
assert.equal(shellBoot.includes('from "./memo_send.js"'), false);
assert.equal(shellBoot.includes('from "./support_send.js"'), false);
assert.match(shellBoot, /import\("\.\/memo_pdf\.js"\)/);
assert.match(shellBoot, /import\("\.\/support_send\.js"\)/);
assert.match(shellBoot, /prepareTelegram\(\);\n  syncSupportViewport\(\);\n  const outside = outsideTelegram\(\);/);
assert.match(shellBoot, /demoPreviewAllowed/);
assert.match(shellBoot, /host === "localhost" \|\| host === "127\.0\.0\.1"/);
assert.match(shellBoot, /demo=1/);
assert.match(shellBoot, /const seedDemo = demoPreview && trips == null;/);
assert.equal(shellBoot.includes('from "./memo_content.js"'), false);
assert.match(shellBoot, /store\.readLocal\("trips"\)/);
assert.match(shellBoot, /store\.syncFromCloud\(\)/);
assert.match(shellBoot, /theme === "Тёмная"\) return \{ id: "dark"/);
assert.match(shellBoot, /theme === "Хвойный Алтай" \|\| theme === "Новогодняя"\) return \{ id: "new_year"/);
assert.match(shellBoot, /requestFullscreen/);
assert.match(shellBoot, /scrollSupportToLatest/);
assert.match(shellBoot, /markSupportTicketSeen/);
assert.match(shellBoot, /dataset\.utTheme = chrome\.id/);
assert.match(shellBoot, /setHeaderColor\(chrome\.header\)/);
assert.match(shellBoot, /setBackgroundColor\(chrome\.background\)/);
assert.match(shellBoot, /applyThemeChrome\(state\.settings\.theme\)/);

const htmlSource = readFileSync(new URL("../miniapp/index.html", import.meta.url), "utf8");
assert.match(htmlSource, /<style>[\s\S]*\.boot/);
assert.match(htmlSource, /media="print" onload="this.media='all'"/);
assert.match(htmlSource, /telegram-web-app\.js" defer/);
assert.equal(htmlSource.includes('<script src="https://telegram.org/js/telegram-web-app.js"></script>'), false);
assert.match(htmlSource, /styles\.css\?v=20261226h/);
assert.match(htmlSource, /shell\.css\?v=20261226h/);
assert.match(htmlSource, /js\/main\.js\?v=20261226h/);
assert.match(htmlSource, /maximum-scale=1, user-scalable=no, viewport-fit=cover/);
assert.match(htmlSource, /theme === "new_year"/);
assert.match(htmlSource, /dataset\.utTheme = "new_year"/);
assert.equal(htmlSource.includes('theme === "dark"'), true);

const shellCss = readFileSync(new URL("../miniapp/shell.css", import.meta.url), "utf8");
assert.match(shellCss, /font-size: 16px/);
assert.match(shellCss, /caret-color: var\(--ut-ink, #111827\)/);
assert.match(shellCss, /input\[type="date"\] \{[\s\S]*-webkit-appearance: none;[\s\S]*appearance: none;[\s\S]*display: block;[\s\S]*width: 100%;[\s\S]*max-width: 100%;[\s\S]*min-width: 0;[\s\S]*box-sizing: border-box;[\s\S]*text-align: left;/);
assert.match(shellCss, /\.ut-copy-btn/);
assert.match(shellCss, /\.ut-wcard \.ut-inline-link/);
assert.match(shellCss, /ut-support-bar/);
assert.match(shellCss, /--tg-viewport-stable-height, 100dvh/);
assert.match(shellCss, /--ut-safe-bottom:/);
assert.match(shellCss, /\.ut-support-feed \{[\s\S]*min-height: 0;[\s\S]*overflow-y: auto;/);
assert.match(shellCss, /\.ut-app\[data-shell-screen="support-new"\][\s\S]*height: var\(--ut-chat-height\);/);
assert.equal(shellCss.includes("min-height: calc(100dvh - 72px)"), false);
assert.match(shellCss, /\.ut-support-input/);
assert.match(shellCss, /--tg-safe-area-inset-top/);
assert.match(shellCss, /--tg-content-safe-area-inset-top/);
assert.match(shellCss, /\.ut-safe-top \{/);
assert.match(shellCss, /pointer-events: none/);
assert.match(shellCss, /\.ut-support-reopen \{/);
assert.match(shellCss, /\.ut-hub-tiles \.ut-tile,/);
assert.match(shellCss, /overscroll-behavior: none/);
assert.match(shellCss, /ut-support-album/);
assert.match(shellCss, /:root\[data-ut-theme="dark"\]/);
assert.match(shellCss, /:root\[data-ut-theme="new_year"\]/);
assert.match(shellBoot, /action === "save-trip"/);
assert.match(shellBoot, /action === "memo-quick"/);
assert.match(shellBoot, /action === "legend-open"/);
assert.match(shellBoot, /go\("\/save"\)/);
assert.match(shellBoot, /action === "theme-open"/);
assert.match(shellBoot, /action === "theme-set"/);
assert.match(shellCss, /--ut-zone-green:/);
assert.match(shellCss, /--ut-zone-yellow:/);
assert.match(shellCss, /--ut-zone-red:/);
assert.match(shellCss, /:root\[data-ut-theme="new_year"\][\s\S]*--ut-ny-pine:/);
assert.match(shellCss, /:root\[data-ut-theme="new_year"\] \.ut-support-mark \{ color: var\(--ut-ny-pine\); \}/);
assert.match(shellCss, /:root\[data-ut-theme="new_year"\] \.ut-dot-green \{ background: var\(--ut-zone-green\); \}/);
assert.match(shellCss, /:root\[data-ut-theme="new_year"\] \.ut-dot-yellow \{ background: var\(--ut-zone-yellow\); \}/);
assert.match(shellCss, /:root\[data-ut-theme="new_year"\] \.ut-dot-red \{ background: var\(--ut-zone-red\); \}/);
assert.match(shellCss, /\.ut-support-badge \{[\s\S]*white-space: nowrap;[\s\S]*flex-shrink: 0;/);
assert.match(shellCss, /\.ut-support-item-copy \{[\s\S]*min-width: 0;[\s\S]*flex: 1;/);
assert.match(shellCss, /\.ut-h1-text \{[\s\S]*min-width: 0;[\s\S]*overflow: hidden;[\s\S]*text-overflow: ellipsis;[\s\S]*white-space: nowrap;/);
assert.match(shellCss, /\.ut-support-msg-shot \{[\s\S]*width: 120px;[\s\S]*height: 120px;[\s\S]*object-fit: cover;/);
assert.match(shellCss, /\.ut-support-lightbox \{/);
const supportSend = readFileSync(new URL("../miniapp/js/support_send.js", import.meta.url), "utf8");
assert.match(supportSend, /supportMediaCache/);
assert.match(supportSend, /cachedSupportMediaUrl/);
assert.match(shellBoot, /applyCachedSupportMedia/);
assert.match(shellBoot, /support-lightbox-open/);

const vercel = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
assert.equal(Array.isArray(vercel.headers), true);
const headerMap = Object.fromEntries(vercel.headers.map((row) => [row.source, row.headers[0].value]));
assert.equal(headerMap["/miniapp/js/(.*)"], "public, max-age=300, stale-while-revalidate=86400");
assert.equal(headerMap["/miniapp/(.*\\.css)"], "public, max-age=300, stale-while-revalidate=86400");
assert.equal(headerMap["/miniapp/"], "public, max-age=0, must-revalidate");
assert.equal(headerMap["/miniapp/index.html"], "public, max-age=0, must-revalidate");
assert.equal(vercel.redirects[0].source, "/miniapp");
assert.equal(vercel.rewrites.some((row) => row.source === "/api/:path*"), true);
assert.equal(vercel.rewrites.at(-1).source, "/((?!api/|miniapp/).*)");

const beijingTransport = renderShell(shellState({
  route: parseShellRoute("#/trip/transport"),
  trips: [{ ...DEMO_TRIP, destination: "Пекин" }],
}));
assert.match(beijingTransport, /<p class="ut-lead ut-tr-kicker">Пекин<\/p>/);
assert.equal(beijingTransport.includes("Пудун"), false);
assert.equal(beijingTransport.includes("Хунцяо"), false);
assert.match(beijingTransport, /PEK/);
const pickedBeijing = renderShell(shellState({
  route: parseShellRoute("#/trip/transport"),
  trips: [DEMO_TRIP],
  transportCardCity: "beijing",
}));
assert.match(pickedBeijing, /<p class="ut-lead ut-tr-kicker">Пекин<\/p>/);
assert.equal(pickedBeijing.includes("Пудун"), false);
const phuketTransport = renderShell(shellState({
  route: parseShellRoute("#/trip/transport"),
  trips: [{ ...DEMO_TRIP, destination: "Пхукет", country: "Таиланд" }],
}));
assert.match(phuketTransport, /Пхукет/);
assert.equal(phuketTransport.includes("Суварнабхуми"), false);
assert.equal(phuketTransport.includes("Донмыанг"), false);
const antalyaTransport = renderShell(shellState({
  route: parseShellRoute("#/trip/transport"),
  trips: [{ ...DEMO_TRIP, destination: "Анталья", country: "Турция" }],
}));
assert.match(antalyaTransport, /Анталья/);
assert.equal(antalyaTransport.includes("Сабиха"), false);
assert.match(antalyaTransport, /Собираем данные по этому городу/);
const batumiTransport = renderShell(shellState({
  route: parseShellRoute("#/trip/transport"),
  trips: [{ ...DEMO_TRIP, destination: "Батуми", country: "Грузия" }],
}));
assert.match(batumiTransport, /Батуми/);
assert.equal(batumiTransport.includes("Тбилиси"), false);
assert.match(batumiTransport, /Собираем данные по этому городу/);
const abuDhabiTransport = renderShell(shellState({
  route: parseShellRoute("#/trip/transport"),
  trips: [{ ...DEMO_TRIP, destination: "Абу-Даби", country: "ОАЭ" }],
}));
assert.match(abuDhabiTransport, /Заид/);
assert.equal(abuDhabiTransport.includes("Аль-Мактум"), false);

const georgiaPair = renderShell(shellState({
  route: parseShellRoute("#/guide/georgia/transport/transfers/pair"),
}));
assert.match(georgiaPair, /В этом городе нет переезда между двумя аэропортами/);
assert.equal(georgiaPair.includes("ut-tr-down"), false);
assert.equal(georgiaPair.includes("Автобус 337"), false);
const hongKongPair = renderShell(shellState({
  route: parseShellRoute("#/guide/hong_kong/transport/transfers/pair"),
}));
assert.match(hongKongPair, /В этом городе нет переезда между двумя аэропортами/);
assert.equal(hongKongPair.includes("Airport Express"), false);
const georgiaBuses = renderShell(shellState({
  route: parseShellRoute("#/guide/georgia/transport/buses"),
}));
assert.equal(georgiaBuses.includes("/transfers/pair"), false);
assert.match(georgiaBuses, /\/transfers\/center/);
const georgiaTaxi = renderShell(shellState({
  route: parseShellRoute("#/guide/georgia/transport/taxi"),
}));
assert.equal(georgiaTaxi.includes("Между аэропортами"), false);

const thaiOverview = renderShell(shellState({
  route: parseShellRoute("#/guide/thailand/transport"),
}));
assert.equal(thaiOverview.includes("/transfers/pair"), false);
assert.equal(thaiOverview.includes("Между аэропортами"), false);
const turkeyOverview = renderShell(shellState({
  route: parseShellRoute("#/guide/turkey/transport"),
}));
assert.equal(turkeyOverview.includes("/transfers/pair"), false);
const uaeOverview = renderShell(shellState({
  route: parseShellRoute("#/guide/uae/transport"),
}));
assert.equal(uaeOverview.includes("/transfers/pair"), false);
const chinaOverview = renderShell(shellState({
  route: parseShellRoute("#/guide/china/transport"),
}));
assert.match(chinaOverview, /Пудун → Хунцяо/);
assert.match(chinaOverview, /около 55 минут/);

const thaiPair = renderShell(shellState({
  route: parseShellRoute("#/guide/thailand/transport/transfers/pair"),
}));
assert.match(thaiPair, /Суварнабхуми/);
assert.match(thaiPair, /Донмыанг/);
assert.equal(thaiPair.includes("Airport Rail Link"), false);
assert.match(thaiPair, /Собираем данные по этому городу/);
const turkeyPair = renderShell(shellState({
  route: parseShellRoute("#/guide/turkey/transport/transfers/pair"),
}));
assert.equal(turkeyPair.includes("Havaist"), false);
assert.match(turkeyPair, /Собираем данные по этому городу/);
const uaePair = renderShell(shellState({
  route: parseShellRoute("#/guide/uae/transport/transfers/pair"),
}));
assert.equal(uaePair.includes("Red Line"), false);
assert.match(uaePair, /Собираем данные по этому городу/);

assert.equal(JSON.stringify(TRANSPORT_CATALOG).includes("в репо ссылка"), false);
assert.equal(JSON.stringify(TRANSPORT_CATALOG).includes("официальная страница не открылась"), false);
assert.equal(JSON.stringify(TRANSPORT_CATALOG).includes("Moovit, жёлтое"), false);
assert.equal(JSON.stringify(TRANSPORT_CATALOG).includes("по метаданным App Store"), false);
assert.equal(readFileSync(new URL("../miniapp/js/transport_screens.js", import.meta.url), "utf8").includes("Обратные цифры не копируем"), false);

const homeCopy = renderShell(shellState({ route: parseShellRoute("#/home") }));
assert.equal(homeCopy.includes("5 советов"), false);
assert.match(homeCopy, /Справочник по странам/);
const tripForm = renderShell(shellState({ route: parseShellRoute("#/trip") }));
assert.match(tripForm, /placeholder="Например, Таиланд"/);
assert.equal(tripForm.includes('placeholder="Китай"'), false);

const saveWithTrip = renderShell(shellState({
  route: parseShellRoute("#/save"),
  trips: [DEMO_TRIP],
}));
assert.equal(saveWithTrip.includes("Если поездки ещё нет"), false);
const saveWithoutTrip = renderShell(shellState({
  route: parseShellRoute("#/save"),
  trips: [],
}));
assert.match(saveWithoutTrip, /Если поездки ещё нет — сначала выберите или создайте поездку/);

const prodHome = renderShell(shellState({
  route: parseShellRoute("#/home"),
  trips: [],
  outside: true,
  demoPreview: false,
}));
assert.equal(prodHome.includes("Локальный просмотр"), false);
assert.equal(prodHome.includes("demo-shanghai-2026"), false);
assert.match(prodHome, /Пока нет поездки/);

const turkeyTaxiShanghaiTrip = renderShell(shellState({
  route: parseShellRoute("#/guide/turkey/transport/taxi"),
  trips: [DEMO_TRIP],
}));
assert.match(turkeyTaxiShanghaiTrip, /<p class="ut-lead ut-tr-kicker">Стамбул<\/p>/);
assert.equal(turkeyTaxiShanghaiTrip.includes("Шанхай"), false);
assert.match(turkeyTaxiShanghaiTrip, /Стамбул/);
assert.match(turkeyTaxiShanghaiTrip, /Анталья/);

const chinaGuideDubaiTrip = renderShell(shellState({
  route: parseShellRoute("#/guide/china/transport"),
  trips: [{ ...DEMO_TRIP, destination: "Дубай", country: "ОАЭ" }],
}));
assert.match(chinaGuideDubaiTrip, /<p class="ut-lead ut-tr-kicker">Шанхай<\/p>/);
assert.equal(chinaGuideDubaiTrip.includes("Дубай"), false);
assert.match(chinaGuideDubaiTrip, /Пудун/);

const turkeyGuideAntalyaTrip = renderShell(shellState({
  route: parseShellRoute("#/guide/turkey/transport"),
  trips: [{ ...DEMO_TRIP, destination: "Анталья", country: "Турция" }],
}));
assert.match(turkeyGuideAntalyaTrip, /<p class="ut-lead ut-tr-kicker">Анталья<\/p>/);
assert.equal(turkeyGuideAntalyaTrip.includes("Сабиха"), false);
assert.match(turkeyGuideAntalyaTrip, /Собираем данные по этому городу/);

const saveThailandFromDubai = renderShell(shellState({
  route: parseShellRoute("#/save/hub/guide/thailand"),
  trips: [{ ...DEMO_TRIP, id: "trip-dubai", destination: "Дубай", country: "ОАЭ" }],
  saveSections: ["entry"],
  saveTripId: "trip-dubai",
}));
assert.match(saveThailandFromDubai, /Москва → Таиланд/);
assert.equal(saveThailandFromDubai.includes("Дубай"), false);

assert.match(shellCss, /\.ut-support \{[\s\S]*background: rgba\(255, 255, 255, 0\.78\)/);
assert.match(shellCss, /:root\[data-ut-theme="dark"\] \.ut-support \{[\s\S]*background: rgba\(36, 49, 64, 0\.78\)/);
assert.match(shellCss, /:root\[data-ut-theme="new_year"\] \.ut-support \{[\s\S]*background: rgba\(255, 255, 255, 0\.78\)/);
assert.match(shellCss, /:root\[data-ut-theme="dark"\] \.ut-support \{[\s\S]*backdrop-filter: blur\(16px\)/);
assert.match(shellCss, /:root\[data-ut-theme="new_year"\] \.ut-support \{[\s\S]*backdrop-filter: blur\(16px\)/);
assert.match(shellCss, /\.ut-sos \{[\s\S]*white-space: nowrap/);
assert.match(shellCss, /--ut-faint: #4f5868/);
assert.match(shellCss, /@media \(max-width: 390px\)/);

const unreadProfile = renderShell(shellState({
  route: parseShellRoute("#/profile"),
  supportUnread: 2,
}));
assert.match(unreadProfile, /ut-unread/);
assert.match(unreadProfile, />2</);
assert.match(unreadProfile, /Мои обращения/);

const seenStore = {
  data: {},
  getItem(key) { return Object.prototype.hasOwnProperty.call(this.data, key) ? this.data[key] : null; },
  setItem(key, value) { this.data[key] = String(value); },
};
const unreadTicket = {
  id: "ticket-1",
  status: "waiting_user",
  last_admin_message_at: "2026-12-26T10:00:00+00:00",
  last_admin_message_id: 8,
};
assert.equal(supportTicketUnread(unreadTicket, {}), true);
markSupportTicketSeen("ticket-1", { at: "2026-12-26T10:00:00+00:00", id: 8 }, seenStore);
assert.equal(supportTicketUnread(unreadTicket, readSupportSeen(seenStore)), false);
assert.equal(unreadSupportCount([unreadTicket], readSupportSeen(seenStore)), 0);
assert.equal(unreadSupportCount([{
  ...unreadTicket,
  last_admin_message_at: "2026-12-26T11:00:00+00:00",
  last_admin_message_id: 9,
}], readSupportSeen(seenStore)), 1);

console.log("shell modules ok");
