/** Boots the Mini App shell: tabs, inner screens, support toast, on-device personal data. */

import { programById } from "./loyalty_catalog.js";
import { systemsForKind } from "./payment_catalog.js";
import {
  FILTER_MODES,
  SORT_MODES,
  keptPaymentKeys,
  nextMode,
  readExperience,
  readPaymentMethod,
} from "./payment_flow.js";
import { PERSONAL_SECTIONS, createPersonalStore } from "./personal_store.js";
import {
  bookingName,
  cycleSetting,
  filterLatinInput,
  normalizeSettings,
  readLoyaltyCard,
  readPassport,
  revokedPersonal,
  todayIso,
  toggleNameOrder,
  toggleNotificationMaster,
  toggleNotificationType,
} from "./profile_flow.js";
import { applyChecks, assessFlightRows, guideSlugFor, tripChecks } from "./trip_flow.js";
import { backTarget, parseShellRoute, readTripEdit, readTripForm, retiredAdsPath } from "./shell_router.js";
import { DEMO_TRIP, defaultSettings, formatStay, renderShell } from "./shell_screens.js";
import { ONBOARDING_KEY } from "./onboarding_stories.js";
import { pickSubId, rememberSubId, storedSubId } from "./flow.js";

const SUPPORT_DRAFT_KEY = "ut.support.draft";
const SUPPORT_SEEN_KEY = "ut.support.seen";

function normalizeNavHash(hash) {
  const value = String(hash || "");
  if (!value || value === "#") return "#/home";
  return value.startsWith("#/") ? value : `#/${value.replace(/^#/, "")}`;
}

function navPath(hash) {
  return normalizeNavHash(hash).replace(/^#/, "") || "/home";
}

function isCountryHub(route) {
  return Boolean(route && route.name === "country");
}

function sameCountryInner(route, slug) {
  return Boolean(route && route.slug === slug && route.name !== "country" && route.tab === "guide");
}

/** Session stack of hash routes. Country «Назад» uses the screen that opened the hub. */
export function createNavHistory(startHash = "") {
  return { stack: [], last: normalizeNavHash(startHash), countryReturn: "" };
}

export function noteNavHash(history, hash) {
  const next = normalizeNavHash(hash);
  if (!history) return next;
  if (history.last && history.last !== next) {
    history.stack.push(history.last);
    const from = parseShellRoute(history.last);
    const to = parseShellRoute(next);
    if (isCountryHub(to) && !sameCountryInner(from, to.slug)) {
      history.countryReturn = navPath(history.last);
    }
  }
  history.last = next;
  return next;
}

export function takeNavBack(history, route, fallback) {
  if (history && isCountryHub(route) && history.countryReturn) {
    const target = history.countryReturn;
    history.countryReturn = "";
    if (history.stack.length) history.stack.pop();
    return target;
  }
  return fallback || "";
}

let memoModules = null;
let supportModules = null;

function peekSupportDraft() {
  try {
    const value = globalThis.localStorage && globalThis.localStorage.getItem(SUPPORT_DRAFT_KEY);
    return typeof value === "string" ? value.slice(0, 2000) : "";
  } catch {
    return "";
  }
}

function peekSupportSeen() {
  try {
    const raw = globalThis.localStorage && globalThis.localStorage.getItem(SUPPORT_SEEN_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

async function loadMemoModules() {
  if (!memoModules) {
    const [content, pdf, send] = await Promise.all([
      import("./memo_content.js"),
      import("./memo_pdf.js"),
      import("./memo_send.js"),
    ]);
    memoModules = {
      buildMemo: content.buildMemo,
      tripForGuideSave: content.tripForGuideSave,
      saveSections: content.SAVE_SECTIONS,
      buildMemoPdf: pdf.buildMemoPdf,
      loadMemoFont: pdf.loadMemoFont,
      downloadPdf: send.downloadPdf,
      sendMemoFeedback: send.sendMemoFeedback,
      sendMemoPdf: send.sendMemoPdf,
    };
  }
  return memoModules;
}

async function loadSupportModules() {
  if (!supportModules) supportModules = await import("./support_send.js");
  return supportModules;
}

function memoTrip(trips) {
  for (const trip of trips || []) {
    if (trip.memos && trip.memos[0]) return trip;
  }
  return null;
}

function cloneDemo() {
  return {
    ...DEMO_TRIP,
    checks: Array.isArray(DEMO_TRIP.checks) ? [...DEMO_TRIP.checks] : [],
    flights: [],
  };
}

function outsideTelegram() {
  const tg = globalThis.Telegram && globalThis.Telegram.WebApp;
  const init = tg && typeof tg.initData === "string" ? tg.initData : "";
  return !init;
}

function demoPreviewAllowed() {
  const loc = globalThis.location || {};
  const host = String(loc.hostname || "").toLowerCase();
  const search = String(loc.search || "");
  if (host === "localhost" || host === "127.0.0.1") return true;
  return /(?:^|[?&])demo=1(?:&|$)/.test(search);
}

function telegram() {
  return (globalThis.Telegram && globalThis.Telegram.WebApp) || null;
}

function captureSubId() {
  const tg = telegram();
  const startParam = (tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param) || "";
  let stored = "";
  try {
    stored = storedSubId(globalThis.localStorage);
  } catch {
    stored = "";
  }
  const subId = pickSubId({
    startParam,
    search: globalThis.location && globalThis.location.search,
    stored,
  });
  if (subId) {
    try {
      rememberSubId(globalThis.localStorage, subId);
    } catch {
      /* the label is optional in private mode */
    }
  }
  return subId;
}

function themeChrome(theme) {
  if (theme === "Тёмная") return { id: "dark", header: "#17212b", background: "#17212b" };
  if (theme === "Хвойный Алтай" || theme === "Новогодняя") return { id: "new_year", header: "#dceaf0", background: "#e7f1f5" };
  return { id: "light", header: "#eef2ff", background: "#eef2ff" };
}

function applyThemeChrome(theme) {
  const chrome = themeChrome(theme);
  if (document.documentElement) document.documentElement.dataset.utTheme = chrome.id;
  const tg = telegram();
  if (!tg) return;
  try { if (tg.setHeaderColor) tg.setHeaderColor(chrome.header); } catch { /* desktop preview */ }
  try { if (tg.setBackgroundColor) tg.setBackgroundColor(chrome.background); } catch { /* desktop preview */ }
}

function prepareTelegram() {
  const tg = telegram();
  if (!tg) return;
  try { if (tg.ready) tg.ready(); } catch { /* desktop preview */ }
  try { if (tg.expand) tg.expand(); } catch { /* desktop preview */ }
  try { if (tg.disableVerticalSwipes) tg.disableVerticalSwipes(); } catch { /* desktop preview */ }
  try {
    if (!tg.isVersionAtLeast || tg.isVersionAtLeast("8.0")) tg?.requestFullscreen?.();
  } catch { /* older Telegram clients skip fullscreen */ }
}

function isSupportChatRoute(route) {
  return Boolean(route && (route.name === "support-thread" || route.name === "support-new"));
}

function supportChatViewport() {
  const vv = window.visualViewport;
  const tg = telegram();
  const inner = Number(window.innerHeight) || 0;
  const visual = vv ? Number(vv.height) : NaN;
  const tgHeight = tg && tg.initData ? Number(tg.viewportHeight) : NaN;
  const candidates = [inner, visual, tgHeight].filter((value) => Number.isFinite(value) && value > 0);
  const height = candidates.length ? Math.min(...candidates) : inner;
  const offset = vv && Number.isFinite(vv.offsetTop) ? Math.max(0, vv.offsetTop) : 0;
  return { height: Math.round(height), offset: Math.round(offset) };
}

function syncSupportViewport() {
  const view = supportChatViewport();
  const rootEl = document.documentElement;
  if (!rootEl || !view.height) return;
  rootEl.style.setProperty("--ut-chat-height", `${view.height}px`);
  rootEl.style.setProperty("--ut-chat-offset", `${view.offset}px`);
}

function applyPersonalRows(state, rows) {
  if (!rows) return false;
  let changed = false;
  if (Object.prototype.hasOwnProperty.call(rows, "trips") && Array.isArray(rows.trips)) {
    state.trips = rows.trips;
    changed = true;
  }
  if (Object.prototype.hasOwnProperty.call(rows, "settings") && rows.settings && typeof rows.settings === "object") {
    state.settings = normalizeSettings({
      language: "Русский",
      currency: "Рубли",
      theme: "Светлая",
      consentAt: "",
      nameOrder: "given",
      ...rows.settings,
    });
    changed = true;
  }
  if (Object.prototype.hasOwnProperty.call(rows, "passport")) {
    state.passport = rows.passport && typeof rows.passport === "object" ? rows.passport : null;
    changed = true;
  }
  if (Object.prototype.hasOwnProperty.call(rows, "loyalty") && Array.isArray(rows.loyalty)) {
    state.loyalty = rows.loyalty;
    changed = true;
  }
  if (Object.prototype.hasOwnProperty.call(rows, "payments") && Array.isArray(rows.payments)) {
    state.payments = rows.payments;
    changed = true;
  }
  return changed;
}

export async function startShell(root) {
  prepareTelegram();
  syncSupportViewport();
  const outside = outsideTelegram();
  const demoPreview = outside && demoPreviewAllowed();
  captureSubId();
  const store = createPersonalStore();
  const tripsRaw = store.readLocal("trips");
  let trips = Array.isArray(tripsRaw) ? tripsRaw : null;
  const seedDemo = demoPreview && trips == null;
  if (seedDemo) trips = [cloneDemo()];
  const stripDemo = outside && !demoPreview && Array.isArray(trips) && trips.length === 1 && trips[0] && trips[0].id === DEMO_TRIP.id;
  if (stripDemo) trips = [];
  if (!Array.isArray(trips)) trips = [];
  const settingsRaw = store.readLocal("settings");
  const passport = store.readLocal("passport");
  const loyaltyRaw = store.readLocal("loyalty");
  const paymentsRaw = store.readLocal("payments");
  const settings = normalizeSettings({
    language: "Русский",
    currency: "Рубли",
    theme: "Светлая",
    consentAt: "",
    nameOrder: "given",
    ...(settingsRaw && typeof settingsRaw === "object" ? settingsRaw : {}),
  });
  const settingsNeedWrite = Boolean(
    settingsRaw && typeof settingsRaw === "object" && JSON.stringify(settingsRaw) !== JSON.stringify(settings),
  );
  const state = {
    route: parseShellRoute(location.hash),
    trips,
    settings,
    passport: passport && typeof passport === "object" ? passport : null,
    loyalty: Array.isArray(loyaltyRaw) ? loyaltyRaw : [],
    payments: Array.isArray(paymentsRaw) ? paymentsRaw : [],
    query: "",
    outside,
    demoPreview,
    supportOpen: false,
    supportFrom: "",
    supportDraft: peekSupportDraft(),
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
    supportSeen: peekSupportSeen(),
    supportUnread: 0,
    sheet: "",
    memoFeedbackDraft: "",
    openPromos: {},
    openOfferCodes: {},
    copiedOfferId: "",
    offerOpen: "",
    offersCountriesOpen: false,
    payGroup: "system",
    payFilter: "all",
    paySort: "added",
    payOpenId: "",
    payDraft: null,
    payReturn: "",
    saveReturn: "",
    payExperienceId: "",
    payExperienceDraft: null,
    experienceOpen: false,
    notice: "",
    focusSearch: false,
    flightDraft: null,
    flightFocus: null,
    factPop: "",
    transportAirport: "PVG",
    transportAirportOpen: false,
    transportReverse: false,
    transportMode: "taxi",
    transportPeriod: "weekend",
    transportPassengers: 2,
    transportCardCity: "",
    transportCardChosen: false,
    transportCardCityOpen: false,
    addonBaggage: "without",
  };
  let keepNotice = false;
  let keepDraft = false;
  const navHistory = createNavHistory(location.hash);
  if (document.body) document.body.classList.add("ut-shell");
  wireTelegramBack();

  function onboardingSeen() {
    try {
      return localStorage.getItem(ONBOARDING_KEY) === "1";
    } catch {
      return true;
    }
  }

  function markOnboarding() {
    try {
      localStorage.setItem(ONBOARDING_KEY, "1");
    } catch {
      /* the flag is optional in private mode */
    }
  }

  if (!onboardingSeen()) state.stories = 0;

  function draw(scroll) {
    state.route = parseShellRoute(location.hash);
    if (state.route.name === "save" && !Array.isArray(state.saveSections)) {
      state.saveSections = state.route.section ? [state.route.section] : [];
      state.saveTripId = (state.trips[0] && state.trips[0].id) || "";
      state.saveSlug = state.route.tab === "guide" ? (state.route.slug || "") : "";
    }
    if (state.route.feedback && memoTrip(state.trips) && state.sheet !== "memo-feedback") {
      state.sheet = "memo-feedback";
    }
    applyThemeChrome(state.settings.theme);
    if (isSupportChatRoute(state.route)) syncSupportViewport();
    root.innerHTML = renderShell(state);
    applyCachedSupportMedia();
    syncBack();
    if (isSupportChatRoute(state.route)) scrollSupportToLatest();
    else if (scroll) window.scrollTo(0, 0);
    if (state.focusSearch) {
      const field = root.querySelector("[data-shell-field='search']");
      if (field) {
        field.focus();
        const pos = field.value.length;
        if (field.setSelectionRange) field.setSelectionRange(pos, pos);
      }
      state.focusSearch = false;
    }
    if (state.flightFocus) {
      const focus = state.flightFocus;
      const field = root.querySelector(`[data-shell-field="${focus.field}"][data-index="${focus.index}"]`);
      if (field) {
        field.focus();
        if (field.setSelectionRange && focus.start != null && focus.end != null) {
          field.setSelectionRange(focus.start, focus.end);
        }
      }
      state.flightFocus = null;
    }
    if (state.route.name === "support" || state.route.name === "support-thread") {
      void refreshSupportScreen();
    }
    if (state.route.name === "support-new") {
      void loadSupportModules().then((mod) => {
        if (!state.supportDraft) {
          const draft = mod.readSupportDraft();
          if (draft) {
            state.supportDraft = draft;
            draw(false);
          }
        }
      }).catch(() => {});
    }
    if (state.payFocus) {
      const focus = state.payFocus;
      const field = root.querySelector(`[data-shell-field="${focus.field}"]`);
      if (field) {
        field.focus();
        if (field.setSelectionRange && focus.start != null && focus.end != null) {
          field.setSelectionRange(focus.start, focus.end);
        }
      }
      state.payFocus = null;
    }
  }

  function go(path, notice) {
    if (notice) {
      state.notice = notice;
      keepNotice = true;
    }
    const clean = path.startsWith("/") ? path : `/${path}`;
    const next = `#${clean}`;
    if (location.hash === next) {
      keepNotice = false;
      keepDraft = false;
      draw(false);
      return;
    }
    location.hash = next;
  }

  function leaveSave() {
    if (state.route.name === "save" && state.saveReturn) {
      const target = state.saveReturn;
      state.saveReturn = "";
      return target;
    }
    if (state.route.name === "support-new" && state.supportFrom) {
      const target = state.supportFrom;
      state.supportFrom = "";
      return target;
    }
    return takeNavBack(navHistory, state.route, backTarget(state.route));
  }

  function syncBack() {
    const back = telegram() && telegram().BackButton;
    if (!back) return;
    if (state.sheet || state.supportLightbox || Number.isInteger(state.stories) || backTarget(state.route)) {
      if (back.show) back.show();
    } else if (back.hide) back.hide();
  }

  function wireTelegramBack() {
    const tg = telegram();
    if (!tg) return;
    const back = tg.BackButton;
    if (back && back.onClick) {
      back.onClick(() => {
        if (Number.isInteger(state.stories)) {
          if (state.stories > 0) state.stories -= 1;
          else {
            markOnboarding();
            state.stories = null;
          }
          draw(false);
          return;
        }
        if (state.sheet) {
          state.sheet = "";
          draw(false);
          return;
        }
        if (state.supportLightbox) {
          state.supportLightbox = "";
          draw(false);
          return;
        }
        const target = leaveSave();
        if (target) go(target);
      });
    }
  }

  async function clearSections(sections) {
    await Promise.all(sections.map((section) => store.remove(section)));
  }

  root.addEventListener("click", (event) => {
    const el = event.target.closest("[data-shell]");
    if (!el || !root.contains(el)) return;
    if (el.dataset.shellField) return;
    event.preventDefault();
    handle(el).catch(() => {
      state.notice = "Не удалось сохранить данные на этом устройстве. Обновите страницу.";
      draw(false);
    });
  });

  root.addEventListener("focusin", (event) => {
    const field = event.target;
    if (!field || field.tagName !== "TEXTAREA") return;
    try {
      if (isSupportChatRoute(state.route)) {
        syncSupportViewport();
        field.scrollIntoView({ block: "nearest" });
        scrollSupportToLatest();
        return;
      }
      field.scrollIntoView({ block: "nearest" });
    } catch {
      /* older webviews skip scrolling */
    }
  });

  root.addEventListener("input", (event) => {
    const field = event.target;
    if (!field || !field.dataset) return;
    if (field.dataset.shellField === "search") {
      state.query = field.value;
      state.focusSearch = true;
      draw(false);
      return;
    }
    if (field.dataset.shellField === "memo-feedback") {
      state.memoFeedbackDraft = field.value;
      return;
    }
    if (field.dataset.shellField === "support-text") {
      state.supportDraft = field.value;
      void loadSupportModules().then((mod) => {
        state.supportDraft = mod.writeSupportDraft(field.value);
      });
      return;
    }
    if (field.dataset.shellField === "support-reply") {
      state.supportReplyDraft = field.value;
      return;
    }
    if (field.dataset.shellField === "latin") {
      const next = filterLatinInput(field.value);
      if (next !== field.value) {
        const end = field.selectionEnd;
        field.value = next;
        if (field.setSelectionRange && end != null) field.setSelectionRange(Math.min(next.length, end), Math.min(next.length, end));
      }
      return;
    }
    if (field.dataset.shellField === "pay-country" || field.dataset.shellField === "pay-title" || field.dataset.shellField === "pay-exp-country") {
      syncDrafts();
      if (state.payDraft && field.name === "title" && state.payDraft.errors) {
        const errors = { ...state.payDraft.errors };
        delete errors.title;
        state.payDraft.errors = errors;
      }
      state.payFocus = {
        field: field.dataset.shellField,
        start: field.selectionStart,
        end: field.selectionEnd,
      };
      draw(false);
      return;
    }
    if (field.dataset.shellField !== "flight-number" && field.dataset.shellField !== "flight-date") return;
    const index = Number(field.dataset.index);
    if (!state.flightDraft || !state.flightDraft[index]) return;
    const key = field.dataset.shellField === "flight-number" ? "number" : "date";
    state.flightDraft[index] = { ...state.flightDraft[index], [key]: field.value, legId: "" };
    state.flightFocus = {
      index,
      field: field.dataset.shellField,
      start: field.selectionStart,
      end: field.selectionEnd,
    };
    draw(false);
  });

  root.addEventListener("change", (event) => {
    const field = event.target;
    if (field && field.dataset && field.dataset.shellField === "support-shot") {
      attachSupportShot(field).catch(() => {
        state.notice = "Не удалось прочитать файл. Попробуйте другой файл.";
        draw(false);
      });
      return;
    }
    if (field && field.dataset && field.dataset.shellField === "support-reply-shot") {
      attachSupportReplyShot(field).catch(() => {
        state.notice = "Не удалось прочитать файл. Попробуйте другой файл.";
        draw(false);
      });
      return;
    }
    if (!field || (field.name !== "citizenship" && field.name !== "programId")) return;
    syncDrafts();
    draw(false);
  });

  root.addEventListener("submit", (event) => {
    const form = event.target;
    if (!form || !form.dataset) return;
    if (form.dataset.shellForm === "passport") {
      event.preventDefault();
      savePassport(form);
      return;
    }
    if (form.dataset.shellForm === "loyalty-add") {
      event.preventDefault();
      saveLoyalty(form);
      return;
    }
    if (form.dataset.shellForm === "pay-add") {
      event.preventDefault();
      savePayment(form);
      return;
    }
    if (form.dataset.shellForm === "pay-experience") {
      event.preventDefault();
      saveExperience(form);
      return;
    }
    if (form.dataset.shellForm === "trip") {
      event.preventDefault();
      const parsed = readTripForm({
        origin: form.origin && form.origin.value,
        destination: form.destination && form.destination.value,
        country: form.country && form.country.value,
        depart: form.depart && form.depart.value,
        ret: form.ret && form.ret.value,
      });
      if (parsed.error) {
        state.notice = parsed.error;
        draw(false);
        return;
      }
      state.trips = [parsed.trip];
      store.write("trips", state.trips).then(() => {
        go("/home", "Поездка сохранена на этом устройстве.");
      }).catch(() => {
        state.notice = "Не удалось сохранить данные на этом устройстве. Обновите страницу.";
        draw(false);
      });
      return;
    }
    if (form.dataset.shellForm !== "trip-edit") return;
    event.preventDefault();
    const current = state.trips[0];
    if (!current) return;
    const parsed = readTripEdit({
      origin: form.origin && form.origin.value,
      destination: form.destination && form.destination.value,
      country: form.country && form.country.value,
      depart: form.depart && form.depart.value,
      ret: form.ret && form.ret.value,
    }, current);
    if (parsed.error) {
      state.notice = parsed.error;
      draw(false);
      return;
    }
    state.trips = [parsed.trip, ...state.trips.slice(1)];
    store.write("trips", state.trips).then(() => {
      go("/trip", "Поездка сохранена на этом устройстве.");
    }).catch(() => {
      state.notice = "Не удалось сохранить данные на этом устройстве. Обновите страницу.";
      draw(false);
    });
  });

  bindSupportViewport();
  window.addEventListener("hashchange", () => {
    noteNavHash(navHistory, location.hash);
    state.query = "";
    state.supportOpen = false;
    state.supportLightbox = "";
    supportLoadKey = "";
    state.sheet = "";
    state.memoFeedbackDraft = "";
    state.flightDraft = null;
    state.flightFocus = null;
    state.factPop = "";
    state.transportAirportOpen = false;
    state.transportCardCityOpen = false;
    state.transportReverse = false;
    state.transportMode = "taxi";
    state.transportPeriod = "weekend";
    state.transportPassengers = 2;
    state.loyaltyOpenId = "";
    state.alliance = "";
    if (!keepDraft) {
      state.passportDraft = null;
      state.loyaltyDraft = null;
      state.editingId = "";
      state.payDraft = null;
      state.payExperienceDraft = null;
      state.experienceOpen = false;
    }
    keepDraft = false;
    if (!keepNotice) state.notice = "";
    keepNotice = false;
    if (retiredAdsPath(location.hash)) {
      location.hash = "#/";
      return;
    }
    const arrived = parseShellRoute(location.hash);
    if (arrived.name === "support-new") {
      const prev = navHistory.stack.length ? String(navHistory.stack[navHistory.stack.length - 1] || "") : "";
      const prevPath = prev.replace(/^#/, "");
      if (prevPath && prevPath !== "/support/new") {
        state.supportFrom = prevPath.startsWith("/") ? prevPath : `/${prevPath}`;
      } else if (!state.supportFrom) {
        state.supportFrom = "/profile";
      }
    }
    if (arrived.name === "save") {
      state.saveSections = arrived.section ? [arrived.section] : [];
      state.saveTripId = (state.trips[0] && state.trips[0].id) || "";
      state.saveSlug = arrived.tab === "guide" ? (arrived.slug || "") : "";
      state.saveSent = null;
      state.savePdf = null;
    }
    if (arrived.feedback && memoTrip(state.trips)) {
      state.sheet = "memo-feedback";
    }
    draw(true);
    if (arrived.name === "profile" || arrived.tab === "profile") void refreshSupportInbox();
  });

  window.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (state.sheet) {
      const feedbackRoute = Boolean(state.route && state.route.feedback);
      state.sheet = "";
      state.memoFeedbackDraft = "";
      if (feedbackRoute) {
        go("/trips");
        return;
      }
      draw(false);
      return;
    }
    if (state.supportLightbox) {
      state.supportLightbox = "";
      draw(false);
      return;
    }
  });

  function namedValues(form) {
    const values = {};
    for (const field of form.elements) {
      if (!field.name) continue;
      values[field.name] = field.type === "checkbox" ? Boolean(field.checked) : field.value;
    }
    return values;
  }

  function syncDrafts() {
    const passport = root.querySelector("[data-shell-form='passport']");
    if (passport) {
      const errors = (state.passportDraft && state.passportDraft.errors) || {};
      state.passportDraft = { ...namedValues(passport), errors };
    }
    const loyalty = root.querySelector("[data-shell-form='loyalty-add']");
    if (loyalty) {
      const errors = (state.loyaltyDraft && state.loyaltyDraft.errors) || {};
      state.loyaltyDraft = { ...namedValues(loyalty), errors };
    }
    const pay = root.querySelector("[data-shell-form='pay-add']");
    if (pay) {
      const prev = state.payDraft || {};
      state.payDraft = { ...prev, ...namedValues(pay), errors: prev.errors || {} };
    }
    const experience = root.querySelector("[data-shell-form='pay-experience']");
    if (experience) {
      const prev = state.payExperienceDraft || {};
      state.payExperienceDraft = {
        ...prev,
        comment: experience.comment ? experience.comment.value : (prev.comment || ""),
        query: experience.countryQuery ? experience.countryQuery.value : "",
        countries: prev.countries || [],
        channels: prev.channels || [],
      };
    }
  }

  function rememberConsent() {
    if (state.settings.consentAt) return Promise.resolve();
    state.settings = { ...state.settings, consentAt: todayIso() };
    return store.write("settings", state.settings);
  }

  function hapticCopied() {
    try {
      const haptic = window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.HapticFeedback;
      if (haptic && typeof haptic.notificationOccurred === "function") haptic.notificationOccurred("success");
      else if (haptic && typeof haptic.impactOccurred === "function") haptic.impactOccurred("light");
    } catch {
      /* preview without Telegram */
    }
  }

  function flashCopied(button) {
    if (!button) return;
    const original = button.innerHTML;
    button.classList.add("is-copied");
    button.innerHTML = "✓";
    window.setTimeout(() => {
      if (!button.isConnected) return;
      button.classList.remove("is-copied");
      button.innerHTML = original;
    }, 1500);
  }

  async function copyText(text, button) {
    const value = String(text || "");
    try {
      if (value && navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(value);
    } catch {
      /* the value stays on this device */
    }
    if (!value) {
      state.notice = "Нечего копировать.";
      draw(false);
      return;
    }
    hapticCopied();
    flashCopied(button);
  }

  function savePassport(form) {
    const values = namedValues(form);
    const parsed = readPassport(values, { today: todayIso(), needConsent: !state.settings.consentAt });
    if (parsed.errors) {
      state.passportDraft = { ...values, errors: parsed.errors };
      state.notice = "";
      draw(false);
      return;
    }
    state.passport = parsed.passport;
    state.passportDraft = null;
    store.write("passport", state.passport).then(() => rememberConsent()).then(() => {
      go("/profile", "Паспорт сохранён на этом устройстве.");
    }).catch(() => {
      state.notice = "Не удалось сохранить данные на этом устройстве. Обновите страницу.";
      draw(false);
    });
  }

  function saveLoyalty(form) {
    const values = namedValues(form);
    const program = values.programId && values.programId !== "custom" ? programById(values.programId) : null;
    const parsed = readLoyaltyCard(values, {
      program,
      existing: state.loyalty,
      editingId: state.editingId,
      needConsent: !state.settings.consentAt,
    });
    if (parsed.errors) {
      state.loyaltyDraft = { ...values, errors: parsed.errors };
      state.notice = "";
      draw(false);
      return;
    }
    const card = { ...parsed.card, id: state.editingId || `card-${Date.now().toString(36)}` };
    state.loyalty = state.editingId
      ? state.loyalty.map((item) => (item.id === card.id ? card : item))
      : state.loyalty.concat(card);
    state.loyaltyDraft = null;
    state.editingId = "";
    store.write("loyalty", state.loyalty).then(() => rememberConsent()).then(() => {
      go("/loyalty", "Карта сохранена на этом устройстве.");
    }).catch(() => {
      state.notice = "Не удалось сохранить данные на этом устройстве. Обновите страницу.";
      draw(false);
    });
  }

  function savePayment(form) {
    const values = { ...(state.payDraft || {}), ...namedValues(form) };
    const parsed = readPaymentMethod(values, { needConsent: !state.settings.consentAt });
    if (parsed.errors) {
      state.payDraft = { ...values, errors: parsed.errors };
      state.notice = "";
      draw(false);
      return;
    }
    const method = keptPaymentKeys({
      ...parsed.method,
      id: `pay-${Date.now().toString(36)}`,
      experience: null,
    });
    state.payments = state.payments.concat(method);
    state.payDraft = null;
    state.payExperienceId = method.id;
    state.experienceOpen = false;
    state.payExperienceDraft = null;
    store.write("payments", state.payments).then(() => rememberConsent()).then(() => {
      go("/pay/experience", "Способ сохранён на этом устройстве.");
    }).catch(() => {
      state.notice = "Не удалось сохранить данные на этом устройстве. Обновите страницу.";
      draw(false);
    });
  }

  function finishExperience(notice) {
    const back = state.payReturn || "/pay";
    state.payReturn = "";
    state.payExperienceId = "";
    state.payExperienceDraft = null;
    state.experienceOpen = false;
    go(back, notice);
  }

  function saveExperience(form) {
    const draft = state.payExperienceDraft || {};
    // TODO: отправка анонимного опыта — отдельная задача. Сейчас опыт остаётся только в personal_store, раздел payments.
    const parsed = readExperience({
      countries: draft.countries || [],
      channels: draft.channels || [],
      result: draft.result || "",
      when: draft.when || "",
      comment: form.comment ? form.comment.value : "",
    });
    const id = state.payExperienceId;
    if (id) {
      state.payments = state.payments.map((item) => (
        item.id === id ? { ...item, experience: parsed.experience } : item
      ));
    }
    const write = id ? store.write("payments", state.payments) : Promise.resolve();
    write.then(() => {
      finishExperience(id ? "Опыт сохранён на этом устройстве." : "");
    }).catch(() => {
      state.notice = "Не удалось сохранить данные на этом устройстве. Обновите страницу.";
      draw(false);
    });
  }

  async function confirmSave(options) {
    const trips = state.trips || [];
    const stored = trips.find((item) => item.id === state.saveTripId) || trips[0];
    const slug = (options && options.slug) || state.saveSlug || (state.route && state.route.tab === "guide" ? state.route.slug : "") || "";
    const sections = ((options && options.sections) || state.saveSections || []).slice();
    if (!stored || !sections.length) return;
    state.saveBusy = true;
    state.notice = "";
    draw(false);
    try {
      const memoMods = await loadMemoModules();
      const trip = memoMods.tripForGuideSave(stored, slug) || stored;
      const memo = memoMods.buildMemo({ trip, sections, slug, now: new Date() });
      const font = await memoMods.loadMemoFont();
      const pdf = memoMods.buildMemoPdf(memo, font);
      let delivered = false;
      try {
        delivered = Boolean((await memoMods.sendMemoPdf(pdf)).delivered);
      } catch {
        delivered = false;
      }
      if (!delivered) memoMods.downloadPdf(pdf, "pamyatka.pdf");
      const record = {
        id: `memo-${Date.now().toString(36)}`,
        sections,
        created: memo.formed,
        title: memo.title,
        stay: formatStay(trip.depart, trip.ret),
        delivered,
      };
      const next = {
        ...stored,
        memos: [record, ...(Array.isArray(stored.memos) ? stored.memos : [])].slice(0, 12),
      };
      state.trips = trips.map((item) => (item.id === stored.id ? next : item));
      await store.write("trips", state.trips);
      state.savePdf = pdf;
      state.saveSent = record;
      state.saveBusy = false;
      if (options && options.stay) {
        state.notice = delivered ? "Памятка отправлена в чат." : "PDF-памятка скачана.";
      }
      draw(false);
    } catch {
      state.saveBusy = false;
      state.notice = "Не удалось собрать памятку. Обновите страницу.";
      draw(false);
    }
  }

  async function downloadMemoQuick(slug) {
    const trips = state.trips || [];
    const stored = trips[0];
    if (!stored) {
      state.notice = "Сначала сохраните поездку — затем можно скачать памятку.";
      draw(false);
      return;
    }
    const memoMods = await loadMemoModules();
    const sections = (memoMods.saveSections || []).map((item) => item.id);
    state.saveTripId = stored.id;
    state.saveSlug = slug || "";
    state.saveSections = sections;
    await confirmSave({ slug: slug || "", sections, stay: true });
  }

  function currentSupportFiles(listKey, oneKey) {
    if (Array.isArray(state[listKey]) && state[listKey].length) return state[listKey].slice();
    if (state[oneKey] && state[oneKey].dataUrl) return [state[oneKey]];
    return [];
  }

  async function attachSupportFiles(field, listKey, oneKey) {
    const picked = Array.from((field && field.files) || []);
    if (field) field.value = "";
    if (!picked.length) return;
    const support = await loadSupportModules();
    const files = currentSupportFiles(listKey, oneKey);
    for (const file of picked) {
      if (files.length >= 4) {
        state.notice = "Можно прикрепить не больше 4 файлов.";
        break;
      }
      const prepared = await support.compressScreenshot(file);
      if (prepared.error) {
        state.notice = prepared.error;
        draw(false);
        return;
      }
      files.push({
        dataUrl: prepared.dataUrl,
        name: prepared.name || file.name || "file",
        type: prepared.type || file.type || "",
      });
    }
    state[listKey] = files;
    state[oneKey] = files[0] || null;
    if (!state.notice || state.notice === "Можно прикрепить не больше 4 файлов.") {
      if (files.length < 4) state.notice = "";
    }
    draw(false);
  }

  async function attachSupportShot(field) {
    await attachSupportFiles(field, "supportShots", "supportShot");
  }

  let supportLoadKey = "";

  function applyCachedSupportMedia() {
    if (!supportModules || typeof supportModules.cachedSupportMediaUrl !== "function") return;
    for (const node of root.querySelectorAll("[data-support-media]")) {
      const url = supportModules.cachedSupportMediaUrl(node.getAttribute("data-support-media"));
      if (url) node.src = url;
    }
    const lightbox = root.querySelector("[data-support-lightbox-img]");
    if (lightbox && state.supportLightbox) lightbox.src = state.supportLightbox;
  }

  async function hydrateSupportMedia() {
    const nodes = root.querySelectorAll("[data-support-media]");
    if (!nodes.length) return;
    const support = await loadSupportModules();
    applyCachedSupportMedia();
    for (const node of nodes) {
      const id = node.getAttribute("data-support-media");
      if (!id || node.getAttribute("src")) continue;
      try {
        const result = await support.fetchSupportMedia(id);
        const url = result.url || (result.ok && result.blob ? URL.createObjectURL(result.blob) : "");
        if (url) node.src = url;
      } catch {
        /* the placeholder stays empty if the screenshot cannot be loaded */
      }
    }
  }

  function applySupportUnread() {
    const tickets = Array.isArray(state.supportTickets) ? state.supportTickets : [];
    const seen = state.supportSeen && typeof state.supportSeen === "object" ? state.supportSeen : {};
    let count = 0;
    for (const ticket of tickets) {
      if (!ticket || !ticket.id) continue;
      const mark = seen[String(ticket.id)];
      const adminAt = ticket.last_admin_message_at || "";
      if (!adminAt) {
        if (ticket.status === "waiting_user" && !mark) count += 1;
        continue;
      }
      if (!mark) {
        count += 1;
        continue;
      }
      const adminMs = new Date(adminAt).getTime();
      const seenMs = new Date(mark.at || 0).getTime();
      if (Number.isFinite(adminMs) && (!Number.isFinite(seenMs) || adminMs > seenMs)) count += 1;
    }
    state.supportUnread = count;
  }

  function scrollSupportToLatest() {
    const feed = root.querySelector("[data-support-feed]") || root.querySelector(".ut-support-feed");
    if (!feed) return;
    try {
      feed.scrollTop = feed.scrollHeight;
    } catch {
      /* older webviews skip scrolling */
    }
  }

  function bindSupportViewport() {
    const sync = () => {
      syncSupportViewport();
      if (isSupportChatRoute(state.route)) scrollSupportToLatest();
    };
    syncSupportViewport();
    window.addEventListener("resize", sync);
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", sync);
      window.visualViewport.addEventListener("scroll", sync);
    }
    const tg = telegram();
    if (tg && typeof tg.onEvent === "function") {
      try { tg.onEvent("viewportChanged", sync); } catch { /* older clients skip viewport events */ }
      try { tg.onEvent("safeAreaChanged", sync); } catch { /* older clients skip safe-area events */ }
      try { tg.onEvent("contentSafeAreaChanged", sync); } catch { /* older clients skip content safe-area events */ }
    }
  }

  async function refreshSupportInbox() {
    try {
      const support = await loadSupportModules();
      const result = await support.fetchSupportList();
      if (!result.ok) return;
      state.supportTickets = (result.body && result.body.tickets) || [];
      state.supportSeen = support.readSupportSeen();
      const previous = state.supportUnread;
      state.supportUnread = support.unreadSupportCount(state.supportTickets, state.supportSeen);
      if (state.supportUnread !== previous) draw(false);
    } catch {
      /* the badge stays hidden if the list cannot be loaded */
    }
  }

  async function refreshSupportScreen() {
    const route = state.route || {};
    const key = `${route.name}:${route.slug || ""}`;
    if (supportLoadKey === key && (route.name !== "support-thread" || state.supportThread)) {
      await hydrateSupportMedia();
      if (route.name === "support-thread") scrollSupportToLatest();
      return;
    }
    supportLoadKey = key;
    const support = await loadSupportModules();
    if (route.name === "support") {
      const result = await support.fetchSupportList();
      if (!result.ok) {
        state.supportError = result.error || "Не удалось загрузить обращения.";
        state.supportTickets = [];
      } else {
        state.supportError = "";
        state.supportTickets = (result.body && result.body.tickets) || [];
      }
      state.supportSeen = support.readSupportSeen();
      applySupportUnread();
      draw(false);
      return;
    }
    if (route.name === "support-thread") {
      if (!route.slug) {
        state.supportThreadError = "Обращение не найдено.";
        state.supportThread = null;
        draw(false);
        return;
      }
      const result = await support.fetchSupportThread(route.slug);
      if (!result.ok) {
        state.supportThreadError = result.error || "Обращение не найдено.";
        state.supportThread = null;
      } else {
        state.supportThreadError = "";
        state.supportThread = result.body || null;
        const messages = state.supportThread && Array.isArray(state.supportThread.messages)
          ? state.supportThread.messages
          : [];
        const ticketId = (state.supportThread && state.supportThread.ticket && state.supportThread.ticket.id) || route.slug;
        state.supportSeen = support.markSupportTicketSeen(ticketId, support.latestSupportStamp(messages));
        applySupportUnread();
      }
      draw(false);
      await hydrateSupportMedia();
      scrollSupportToLatest();
    }
  }

  async function attachSupportReplyShot(field) {
    await attachSupportFiles(field, "supportReplyShots", "supportReplyShot");
  }

  async function submitSupportReply() {
    if (state.supportReplyBusy) return;
    const ticket = state.supportThread && state.supportThread.ticket;
    if (!ticket || !ticket.id) return;
    const support = await loadSupportModules();
    const field = root.querySelector("[data-shell-field='support-reply']");
    const text = field ? field.value : (state.supportReplyDraft || "");
    state.supportReplyDraft = text;
    const replyFiles = currentSupportFiles("supportReplyShots", "supportReplyShot");
    if (!String(text || "").trim() && !replyFiles.length) {
      state.notice = "Напишите ответ или прикрепите файл.";
      draw(false);
      return;
    }
    state.supportReplyBusy = true;
    draw(false);
    const payload = { id: ticket.id, text: String(text || "").trim(), ...support.supportAttachmentsPayload(replyFiles) };
    const result = await support.sendSupportReply(payload);
    state.supportReplyBusy = false;
    if (!result.ok) {
      state.notice = result.error || "Не удалось отправить ответ.";
      draw(false);
      return;
    }
    state.supportReplyDraft = "";
    state.supportReplyShot = null;
    state.supportReplyShots = [];
    supportLoadKey = "";
    await refreshSupportScreen();
  }

  async function resolveSupportTicket() {
    const ticket = state.supportThread && state.supportThread.ticket;
    if (!ticket || !ticket.id) return;
    const support = await loadSupportModules();
    const result = await support.closeSupportTicket(ticket.id);
    if (!result.ok) {
      state.notice = result.error || "Не удалось закрыть обращение.";
      draw(false);
      return;
    }
    supportLoadKey = "";
    await refreshSupportScreen();
  }

  async function submitSupport() {
    if (state.supportBusy) return;
    const support = await loadSupportModules();
    const field = root.querySelector("[data-shell-field='support-text']");
    const text = field ? field.value : (state.supportDraft || "");
    state.supportDraft = support.writeSupportDraft(text);
    const problem = support.supportTextError(text);
    if (problem) {
      state.notice = problem;
      draw(false);
      return;
    }
    state.supportBusy = true;
    state.notice = "";
    draw(false);
    const from = String(state.supportFrom || "").trim();
    const payload = {
      text: String(text || "").trim(),
      screen: from || String((location.hash || "").replace(/^#/, "") || state.route.name || ""),
    };
    Object.assign(payload, support.supportAttachmentsPayload(currentSupportFiles("supportShots", "supportShot")));
    let result = { saved: false };
    try {
      result = await support.sendSupportRequest(payload);
      if (!result.saved) {
        state.supportBusy = false;
        state.notice = result.error || "Не удалось отправить обращение. Попробуйте ещё раз.";
        draw(false);
        return;
      }
    } catch {
      state.supportBusy = false;
      state.notice = "Не удалось отправить обращение. Попробуйте ещё раз.";
      draw(false);
      return;
    }
    support.clearSupportDraft();
    state.supportDraft = "";
    state.supportShot = null;
    state.supportShots = [];
    state.supportBusy = false;
    state.supportOpen = false;
    state.supportFrom = "";
    state.notice = "Обращение отправлено";
    const ticketId = result && result.support && result.support.id;
    if (ticketId) {
      supportLoadKey = "";
      go(`/support/${ticketId}`);
      return;
    }
    draw(false);
  }

  async function handle(el) {
    syncDrafts();
    const action = el.dataset.shell;
    if (action === "route") {
      go(el.dataset.path || "/home");
      return;
    }
    if (action === "back") {
      if ((state.route.name === "pay-add" || state.route.name === "pay-experience") && state.payReturn) {
        const target = state.payReturn;
        state.payReturn = "";
        state.payDraft = null;
        go(target);
        return;
      }
      const target = leaveSave();
      if (target) go(target);
      return;
    }
    if (action === "demo") {
      state.trips = el.dataset.mode === "empty" ? [] : [cloneDemo()];
      await store.write("trips", state.trips);
      state.notice = "";
      draw(false);
      return;
    }
    if (action === "support") {
      const support = await loadSupportModules();
      const here = String(location.hash || "").replace(/^#/, "") || "/home";
      const path = here.startsWith("/") ? here : `/${here}`;
      if (path !== "/support/new") state.supportFrom = path;
      state.supportDraft = state.supportDraft || support.readSupportDraft();
      state.sheet = "";
      state.notice = "";
      go("/support/new");
      return;
    }
    if (action === "support-shot-remove") {
      const files = currentSupportFiles("supportShots", "supportShot");
      const index = Number(el.dataset.index);
      if (Number.isInteger(index) && index >= 0) files.splice(index, 1);
      else files.length = 0;
      state.supportShots = files;
      state.supportShot = files[0] || null;
      draw(false);
      return;
    }
    if (action === "support-send") {
      await submitSupport();
      return;
    }
    if (action === "support-reply-shot-remove") {
      const files = currentSupportFiles("supportReplyShots", "supportReplyShot");
      const index = Number(el.dataset.index);
      if (Number.isInteger(index) && index >= 0) files.splice(index, 1);
      else files.length = 0;
      state.supportReplyShots = files;
      state.supportReplyShot = files[0] || null;
      draw(false);
      return;
    }
    if (action === "support-reopen") {
      const ticket = state.supportThread && state.supportThread.ticket;
      if (!ticket || !ticket.id) return;
      const support = await loadSupportModules();
      const result = await support.reopenSupportTicket(ticket.id);
      if (!result.ok) {
        state.notice = result.error || "Не удалось возобновить обращение.";
        draw(false);
        return;
      }
      if (state.supportThread && state.supportThread.ticket) {
        state.supportThread.ticket.status = "open";
      }
      supportLoadKey = "";
      await refreshSupportScreen();
      return;
    }
    if (action === "support-pdf-download") {
      const id = el.getAttribute("data-support-media") || "";
      const support = await loadSupportModules();
      const result = await support.downloadSupportPdf(id);
      if (!result.ok) {
        state.notice = result.error || "Не удалось скачать PDF.";
        draw(false);
      }
      return;
    }
    if (action === "support-reply-send") {
      await submitSupportReply();
      return;
    }
    if (action === "support-resolve") {
      await resolveSupportTicket();
      return;
    }
    if (action === "support-lightbox-open") {
      const id = el.getAttribute("data-support-media") || "";
      const support = await loadSupportModules();
      let url = support.cachedSupportMediaUrl(id) || el.getAttribute("src") || "";
      if (!url && id) {
        const result = await support.fetchSupportMedia(id);
        url = result.url || "";
      }
      if (url) {
        state.supportLightbox = url;
        draw(false);
      }
      return;
    }
    if (action === "support-lightbox-keep") {
      return;
    }
    if (action === "support-lightbox-close") {
      state.supportLightbox = "";
      draw(false);
      return;
    }
    if (action === "sos") {
      state.sheet = "sos";
      state.supportOpen = false;
      draw(false);
      return;
    }
    if (action === "sheet-close") {
      const feedbackRoute = Boolean(state.route && state.route.feedback);
      state.sheet = "";
      state.memoFeedbackDraft = "";
      if (feedbackRoute) {
        go("/trips");
        return;
      }
      draw(false);
      return;
    }
    if (action === "memo-feedback") {
      if (!memoTrip(state.trips)) return;
      go("/trips/feedback");
      return;
    }
    if (action === "memo-feedback-send") {
      const trip = memoTrip(state.trips);
      if (!trip) return;
      const field = root.querySelector("[data-shell-field='memo-feedback']");
      const text = field ? field.value : (state.memoFeedbackDraft || "");
      state.memoFeedbackDraft = text;
      try {
        const memoMods = await loadMemoModules();
        const result = await memoMods.sendMemoFeedback({
          text,
          trip_id: trip.id || "",
          country: guideSlugFor(trip),
        });
        if (!result.saved) {
          state.notice = result.error || "Не удалось отправить отзыв. Попробуйте ещё раз.";
          draw(false);
          return;
        }
      } catch {
        state.notice = "Не удалось отправить отзыв. Попробуйте ещё раз.";
        draw(false);
        return;
      }
      state.sheet = "";
      state.memoFeedbackDraft = "";
      go("/trips", "Спасибо, отзыв отправлен");
      return;
    }
    if (action === "revoke") {
      state.sheet = state.settings.consentAt ? "revoke" : "";
      state.notice = state.settings.consentAt ? "" : "Согласие ещё не дано. Мы спросим его, когда вы добавите паспорт или способы оплаты.";
      draw(false);
      return;
    }
    if (action === "delete") {
      state.sheet = "delete";
      draw(false);
      return;
    }
    if (action === "sheet-ok") {
      if (state.sheet === "delete") {
        await clearSections(PERSONAL_SECTIONS);
        state.trips = [];
        state.passport = null;
        state.loyalty = [];
        state.payments = [];
        state.settings = defaultSettings();
        state.sheet = "";
        go("/home", "Данные на этом устройстве удалены.");
        return;
      }
      if (state.sheet === "revoke") {
        const next = revokedPersonal(state);
        await clearSections(["passport", "payments", "loyalty"]);
        state.passport = next.passport;
        state.payments = next.payments;
        state.loyalty = next.loyalty;
        state.trips = next.trips;
        state.settings = next.settings;
        await store.write("settings", state.settings);
        state.sheet = "";
        state.passportDraft = null;
        state.loyaltyDraft = null;
        state.editingId = "";
        go("/profile", "Согласие отозвано. Поездки остаются на этом устройстве.");
        return;
      }
      state.sheet = "";
      draw(false);
      return;
    }
    if (action === "pay-group") {
      state.payGroup = el.dataset.group || "system";
      draw(false);
      return;
    }
    if (action === "pay-filter") {
      state.payFilter = nextMode(FILTER_MODES, state.payFilter);
      draw(false);
      return;
    }
    if (action === "pay-sort") {
      state.paySort = nextMode(SORT_MODES, state.paySort);
      draw(false);
      return;
    }
    if (action === "pay-add-return") {
      state.payReturn = el.dataset.return || "";
      state.payDraft = null;
      go("/pay/add");
      return;
    }
    if (action === "pay-kind" || action === "pay-system" || action === "pay-format") {
      const key = action === "pay-kind" ? "kind" : action === "pay-system" ? "system" : "format";
      const next = {
        ...(state.payDraft || {}),
        [key]: el.dataset.id || "",
        errors: { ...((state.payDraft && state.payDraft.errors) || {}) },
      };
      delete next.errors[key];
      if (key === "kind") {
        const allowed = systemsForKind(next.kind);
        if (!allowed.includes(next.system)) next.system = next.kind === "cash" ? "cash" : "";
        if (next.kind === "card" && !next.format) next.format = "physical";
        if (next.kind !== "card") next.format = "";
      }
      state.payDraft = next;
      draw(false);
      return;
    }
    if (action === "pay-country") {
      const errors = { ...((state.payDraft && state.payDraft.errors) || {}) };
      delete errors.country;
      state.payDraft = {
        ...(state.payDraft || {}),
        country: el.dataset.country || "",
        countryIso: (el.dataset.iso || "").toUpperCase(),
        countryQuery: el.dataset.country || "",
        errors,
      };
      draw(false);
      return;
    }
    if (action === "pay-open") {
      const id = el.dataset.id || "";
      state.payOpenId = state.payOpenId === id ? "" : id;
      draw(false);
      return;
    }
    if (action === "pay-delete") {
      const id = el.dataset.id || "";
      state.payments = state.payments.filter((item, index) => (item.id || `idx-${index}`) !== id);
      state.payOpenId = "";
      await store.write("payments", state.payments);
      state.notice = "Способ удалён с этого устройства.";
      draw(false);
      return;
    }
    if (action === "experience-open") {
      state.experienceOpen = true;
      draw(false);
      return;
    }
    if (action === "experience-skip") {
      finishExperience("");
      return;
    }
    if (action === "experience-country") {
      const name = el.dataset.country || "";
      const draft = { ...(state.payExperienceDraft || {}) };
      const countries = Array.isArray(draft.countries) ? draft.countries.slice() : [];
      if (name && !countries.includes(name)) countries.push(name);
      draft.countries = countries;
      draft.query = "";
      state.payExperienceDraft = draft;
      draw(false);
      return;
    }
    if (action === "experience-country-remove") {
      const name = el.dataset.country || "";
      const draft = { ...(state.payExperienceDraft || {}) };
      draft.countries = (draft.countries || []).filter((item) => item !== name);
      state.payExperienceDraft = draft;
      draw(false);
      return;
    }
    if (action === "experience-channel") {
      const id = el.dataset.id || "";
      const draft = { ...(state.payExperienceDraft || {}) };
      const channels = Array.isArray(draft.channels) ? draft.channels.slice() : [];
      draft.channels = channels.includes(id) ? channels.filter((item) => item !== id) : channels.concat(id);
      state.payExperienceDraft = draft;
      draw(false);
      return;
    }
    if (action === "experience-result" || action === "experience-when") {
      const key = action === "experience-result" ? "result" : "when";
      const draft = { ...(state.payExperienceDraft || {}) };
      const id = el.dataset.id || "";
      draft[key] = draft[key] === id ? "" : id;
      state.payExperienceDraft = draft;
      draw(false);
      return;
    }
    if (action === "save-trip") {
      await store.write("trips", state.trips);
      const here = String(location.hash || "").replace(/^#/, "");
      state.saveReturn = here.startsWith("/") ? here : "/trip";
      go("/save");
      return;
    }
    if (action === "memo-quick") {
      const slug = el.dataset.slug || (state.route && state.route.tab === "guide" ? state.route.slug : "") || "";
      await downloadMemoQuick(slug);
      return;
    }
    if (action === "legend-open") {
      state.sheet = "legend";
      draw(false);
      return;
    }
    if (action === "check") {
      const trip = state.trips[0];
      if (!trip) return;
      const id = el.dataset.id || "";
      const current = tripChecks(trip);
      const next = current.includes(id) ? current.filter((item) => item !== id) : current.concat(id);
      state.trips = [applyChecks(trip, next), ...state.trips.slice(1)];
      await store.write("trips", state.trips);
      draw(false);
      return;
    }
    if (action === "flight-add-row") {
      const draft = Array.isArray(state.flightDraft) ? state.flightDraft : [];
      state.flightDraft = draft.concat([{ number: "", date: "", legId: "" }]);
      draw(false);
      return;
    }
    if (action === "flight-drop") {
      const index = Number(el.dataset.index);
      if (Array.isArray(state.flightDraft) && index > 1) {
        state.flightDraft = state.flightDraft.filter((_, item) => item !== index);
        draw(false);
      }
      return;
    }
    if (action === "flight-leg") {
      const index = Number(el.dataset.index);
      if (state.flightDraft && state.flightDraft[index]) {
        state.flightDraft[index] = { ...state.flightDraft[index], legId: el.dataset.leg || "" };
        draw(false);
      }
      return;
    }
    if (action === "flight-delete") {
      const trip = state.trips[0];
      if (!trip) return;
      const flights = (Array.isArray(trip.flights) ? trip.flights : []).filter((item) => item.id !== el.dataset.id);
      state.trips = [{ ...trip, flights }, ...state.trips.slice(1)];
      await store.write("trips", state.trips);
      state.notice = "Рейс удалён на этом устройстве.";
      draw(false);
      return;
    }
    if (action === "flight-save") {
      const trip = state.trips[0];
      if (!trip) return;
      const assessed = assessFlightRows(state.flightDraft, trip, formatStay(trip.depart, trip.ret));
      if (!assessed.canSave) return;
      const stamp = Date.now().toString(36);
      const added = assessed.ready.map((item, index) => ({
        ...item,
        id: `flt-${item.number.replace(/\s+/g, "")}-${item.date}-${item.legId || "open"}-${stamp}-${index}`,
      }));
      const flights = (Array.isArray(trip.flights) ? trip.flights : []).concat(added);
      state.trips = [{ ...trip, flights }, ...state.trips.slice(1)];
      await store.write("trips", state.trips);
      state.flightDraft = null;
      go("/trip", added.length > 1 ? "Рейсы сохранены на этом устройстве." : "Рейс сохранён на этом устройстве.");
      return;
    }
    if (action === "addon-baggage") {
      state.addonBaggage = el.dataset.mode === "with" ? "with" : "without";
      draw(false);
      return;
    }
    if (action === "fact-pop") {
      const id = el.dataset.id || "";
      state.factPop = state.factPop === id ? "" : id;
      draw(false);
      return;
    }
    if (action === "transport-airport-toggle") {
      state.transportAirportOpen = !state.transportAirportOpen;
      draw(false);
      return;
    }
    if (action === "transport-airport") {
      state.transportAirport = el.dataset.id === "SHA" ? "SHA" : "PVG";
      state.transportAirportOpen = false;
      draw(false);
      return;
    }
    if (action === "transport-reverse") {
      state.transportReverse = !state.transportReverse;
      state.factPop = "";
      draw(false);
      return;
    }
    if (action === "transport-mode") {
      state.transportMode = el.dataset.id === "transit" ? "transit" : "taxi";
      state.factPop = "";
      draw(false);
      return;
    }
    if (action === "transport-period") {
      const allowed = { morning: 1, evening: 1, offpeak: 1, weekend: 1 };
      if (allowed[el.dataset.id || ""]) state.transportPeriod = el.dataset.id;
      draw(false);
      return;
    }
    if (action === "transport-card-city") {
      const id = el.dataset.id || "";
      if (id === "shanghai" || id === "beijing" || id === "trip" || id === "guangzhou") {
        state.transportCardCity = id;
        state.factPop = "";
        state.transportCardCityOpen = false;
        draw(false);
      }
      return;
    }
    if (action === "transport-card-pick") {
      state.transportCardCityOpen = !state.transportCardCityOpen;
      draw(false);
      return;
    }
    if (action === "transport-card-choose") {
      const id = el.dataset.id || "";
      if (id === "shanghai" || id === "beijing" || id === "guangzhou") {
        state.transportCardCity = id;
        state.transportCardChosen = true;
        state.transportCardCityOpen = false;
        state.factPop = "";
        draw(false);
      }
      return;
    }
    if (action === "transport-pax") {
      const delta = Number(el.dataset.delta) || 0;
      const current = Number(state.transportPassengers) || 2;
      state.transportPassengers = Math.min(6, Math.max(1, current + delta));
      draw(false);
      return;
    }
    if (action === "transport-static") {
      state.notice = el.dataset.text || "Маршрут на карте из приложения не открываем.";
      draw(false);
      return;
    }
    if (action === "stories-open") {
      state.stories = 0;
      state.storyConsent = Boolean(state.settings.consentAt);
      state.supportOpen = false;
      draw(false);
      return;
    }
    if (action === "story-next") {
      const index = Number.isInteger(state.stories) ? state.stories : 0;
      state.stories = Math.min(7, index + 1);
      draw(false);
      return;
    }
    if (action === "story-prev") {
      const index = Number.isInteger(state.stories) ? state.stories : 0;
      state.stories = Math.max(0, index - 1);
      draw(false);
      return;
    }
    if (action === "story-skip" || action === "story-decline") {
      markOnboarding();
      state.stories = null;
      state.sheet = "";
      draw(false);
      return;
    }
    if (action === "story-consent") {
      state.storyConsent = !state.storyConsent;
      draw(false);
      return;
    }
    if (action === "story-doc") {
      state.storyDoc = el.dataset.doc === "policy" ? "policy" : "consent";
      state.sheet = "story-doc";
      draw(false);
      return;
    }
    if (action === "story-accept") {
      if (!state.storyConsent) return;
      if (!state.settings.consentAt) {
        state.settings = { ...state.settings, consentAt: todayIso() };
        await store.write("settings", state.settings);
      }
      markOnboarding();
      state.stories = null;
      state.sheet = "";
      draw(false);
      return;
    }
    if (action === "source-link") {
      const url = String(el.dataset.url || "");
      if (!/^https:\/\//i.test(url)) return;
      const tg = telegram();
      if (tg && typeof tg.openLink === "function") tg.openLink(url);
      else window.open(url, "_blank", "noopener");
      return;
    }
    if (action === "save-open") {
      const section = el.dataset.section || "transport";
      const origin = state.route.tab === "guide" ? "guide" : "trip";
      const slug = state.route.slug || "";
      const here = String(location.hash || "").replace(/^#/, "");
      state.saveReturn = here.startsWith("/") ? here : "";
      go(`/save/${section}/${origin}${slug ? `/${slug}` : ""}`);
      return;
    }
    if (action === "save-section") {
      const id = el.dataset.id || "";
      const current = new Set(state.saveSections || []);
      if (current.has(id)) current.delete(id);
      else current.add(id);
      state.saveSections = [...current];
      state.saveSent = null;
      draw(false);
      return;
    }
    if (action === "save-next-trip") {
      const trips = state.trips || [];
      if (trips.length < 2) {
        state.notice = "Других поездок пока нет. Добавьте поездку в разделе «Поездка».";
        draw(false);
        return;
      }
      const index = Math.max(0, trips.findIndex((item) => item.id === state.saveTripId));
      const next = trips[(index + 1) % trips.length];
      state.saveTripId = next.id;
      state.saveSent = null;
      draw(false);
      return;
    }
    if (action === "save-download") {
      if (state.savePdf) {
        const memoMods = await loadMemoModules();
        memoMods.downloadPdf(state.savePdf, "pamyatka.pdf");
      }
      return;
    }
    if (action === "save-confirm") {
      if (el.getAttribute("aria-disabled") === "true") return;
      await confirmSave();
      return;
    }
    if (action === "soon") {
      state.notice = el.dataset.text || "Этот раздел подключим следующим шагом.";
      draw(false);
      return;
    }
    if (action === "theme-open") {
      state.sheet = "theme";
      draw(false);
      return;
    }
    if (action === "theme-set") {
      const theme = el.dataset.id || "";
      if (!["Светлая", "Тёмная", "Хвойный Алтай", "Обычная", "Новогодняя"].includes(theme)) return;
      state.settings = normalizeSettings({ ...state.settings, theme });
      await store.write("settings", state.settings);
      state.sheet = "";
      draw(false);
      return;
    }
    if (action === "setting") {
      const key = el.dataset.key || "";
      const next = cycleSetting(state.settings, key);
      if (key === "language" && next.language === state.settings.language) {
        state.notice = "Сейчас доступен русский язык.";
      }
      state.settings = normalizeSettings(next);
      await store.write("settings", state.settings);
      draw(false);
      return;
    }
    if (action === "notify-master") {
      state.settings = toggleNotificationMaster(state.settings);
      await store.write("settings", state.settings);
      draw(false);
      return;
    }
    if (action === "notify-type") {
      state.settings = toggleNotificationType(state.settings, el.dataset.id || "");
      await store.write("settings", state.settings);
      draw(false);
      return;
    }
    if (action === "alliance") {
      const id = el.dataset.id || "";
      state.alliance = state.alliance === id ? "" : id;
      draw(false);
      return;
    }
    if (action === "loyalty-open") {
      const id = el.dataset.id || "";
      const open = !state.loyaltyOpenId || state.loyaltyOpenId === "none" ? "" : state.loyaltyOpenId;
      state.loyaltyOpenId = open === id ? "none" : id;
      draw(false);
      return;
    }
    if (action === "loyalty-edit") {
      const card = state.loyalty.find((item) => item.id === el.dataset.id);
      if (!card) return;
      state.editingId = card.id;
      state.loyaltyDraft = {
        programId: card.programId || "",
        custom: card.programId === "custom" ? (card.program || "") : "",
        number: card.number || "",
        title: card.title && card.title !== card.program ? card.title : "",
        given: card.given || "",
        surname: card.surname || "",
        note: card.note || "",
        consent: true,
        errors: {},
      };
      keepDraft = true;
      go("/loyalty/add");
      return;
    }
    if (action === "loyalty-delete") {
      state.loyalty = state.loyalty.filter((item) => item.id !== el.dataset.id);
      state.loyaltyOpenId = "";
      await store.write("loyalty", state.loyalty);
      state.notice = "Карта удалена с этого устройства.";
      draw(false);
      return;
    }
    if (action === "passport-clear") {
      await store.remove("passport");
      state.passport = null;
      state.passportDraft = null;
      go("/profile", "Данные паспорта удалены с этого устройства.");
      return;
    }
    if (action === "name-order") {
      state.settings = toggleNameOrder(state.settings);
      await store.write("settings", state.settings);
      draw(false);
      return;
    }
    if (action === "copy-field") {
      const field = root.querySelector(`[name="${el.dataset.copyFrom || ""}"]`);
      await copyText(field ? field.value : "", el);
      return;
    }
    if (action === "copy-card" || action === "copy-name") {
      const card = state.loyalty.find((item) => item.id === el.dataset.id);
      if (!card) return;
      if (action === "copy-card") {
        await copyText(card.number || "", el);
        return;
      }
      const part = el.dataset.part || "full";
      const text = part === "given" ? card.given : part === "surname" ? card.surname : bookingName(card.given, card.surname, state.settings.nameOrder);
      await copyText(text, el);
    }
  }

  const next = retiredAdsPath(location.hash)
    ? "#/"
    : (location.hash.startsWith("#/") ? location.hash : "#/home");
  if (location.hash !== next) location.hash = next;
  else draw(false);
  void refreshSupportInbox();

  if (seedDemo || stripDemo) void store.write("trips", trips).catch(() => {});
  if (settingsNeedWrite) void store.write("settings", settings).catch(() => {});
  void store.syncFromCloud().then((result) => {
    if (!result || !result.changed) return;
    if (!applyPersonalRows(state, result.sections)) return;
    draw(false);
  }).catch(() => {});
}
