/** Where to go on launch, after the intro, and how a missing date is labeled. */

export const SUB_ID_KEY = "ut.sub_id";
export const DEFAULT_PARTNER_SUB_ID = "miniapp_route";

const SCREEN_NAMES = new Set(["trip", "guide", "sos", "profile", "search", "review", "moderation"]);

export function cleanSubId(raw) {
  const value = String(raw || "").trim();
  return /^[a-zA-Z0-9_-]{1,64}$/.test(value) ? value : "";
}

export function isScreenParam(raw) {
  const value = String(raw || "").trim();
  if (!value) return false;
  if (SCREEN_NAMES.has(value)) return true;
  return value.startsWith("guide_") || value.startsWith("instruction_") || value.startsWith("section_");
}

export function partnerSubId(raw, fallback = DEFAULT_PARTNER_SUB_ID) {
  const cleaned = cleanSubId(raw);
  if (!cleaned) return fallback;
  const mapped = cleaned.toLowerCase().replace(/-/g, "_");
  return /^[a-z0-9_]+$/.test(mapped) ? mapped : fallback;
}

export function pickSubId({ startParam, search, stored } = {}) {
  const params = new URLSearchParams(typeof search === "string" ? search.replace(/^\?/, "") : "");
  const fromQuery = cleanSubId(params.get("sub_id"))
    || (!isScreenParam(params.get("start")) ? cleanSubId(params.get("start")) : "");
  const named = startParam || params.get("startapp") || params.get("tgWebAppStartParam") || "";
  const fromStart = !isScreenParam(named) ? cleanSubId(named) : "";
  return fromQuery || fromStart || cleanSubId(stored) || "";
}

export function rememberSubId(storage, value) {
  const cleaned = cleanSubId(value);
  if (!cleaned || !storage || typeof storage.setItem !== "function") return cleaned;
  try {
    storage.setItem(SUB_ID_KEY, cleaned);
  } catch {
    /* private mode can block storage */
  }
  return cleaned;
}

export function storedSubId(storage) {
  if (!storage || typeof storage.getItem !== "function") return "";
  try {
    return cleanSubId(storage.getItem(SUB_ID_KEY));
  } catch {
    return "";
  }
}

export function bootTarget({ introSeen, deepLink, hash }) {
  if (!introSeen) return "/intro";
  const path = typeof hash === "string" && hash.startsWith("#/") ? hash.slice(1) : "";
  if (path) return path;
  return deepLink || "/trip";
}

export function introExit({ action, deepLink }) {
  if (action === "pick") return "/pick";
  if (action === "skip") return deepLink || "/guide";
  return deepLink || "/trip";
}

export function afterPick({ deepLink }) {
  return deepLink || "/trip";
}

export function tripWhen(depart) {
  if (!depart) return "Дата не выбрана";
  return "";
}

export function tripCountdown(until) {
  if (until === 0) return "Вылет сегодня";
  if (typeof until === "number" && until > 0) return `До вылета ${until} дн.`;
  if (typeof until === "number" && until < 0) return "Дата вылета уже прошла";
  return "";
}

export function routeForTrip(routes, trip) {
  if (!trip || !trip.destination_slug) return null;
  const origin = trip.departure_city_id || "";
  return (routes || []).find((route) => (
    route.departure_city_id === origin && route.destination_slug === trip.destination_slug
  )) || null;
}

export function beginIntroReplay(state) {
  state.introStep = 0;
  return "/intro";
}

const TAB_ROOTS = new Set(["trip", "guide", "sos", "profile"]);

function queryFact(screen) {
  if (!screen || !screen.params || typeof screen.params.get !== "function") return "";
  return screen.params.get("fact") || "";
}

export function logicalParent(screen, extra = {}) {
  if (!screen) return "";
  if (screen.name === "search") return extra.returnTo || "/trip";
  if (screen.name === "trip-edit") return "/trip";
  if (screen.name === "country") return "/guide";
  if (screen.name === "section") {
    if (queryFact(screen)) return `/guide/${screen.slug}/${screen.sectionKey}`;
    return `/guide/${screen.slug}`;
  }
  if (screen.name === "instruction") {
    if (screen.instructionSection) return `/guide/${screen.slug}/${screen.instructionSection}`;
    return screen.slug ? `/guide/${screen.slug}` : "/guide";
  }
  if (screen.name === "review" || screen.name === "moderation") return extra.returnTo || "/profile";
  if (screen.name === "intro") return extra.introSeen ? "/profile" : "";
  if (screen.name === "pick") return "/trip";
  return "";
}

/** Back stays inside the Mini App. History is used only after an in-app open. */
export function backPlan(input) {
  const screen = input.screen || { name: "trip", params: new URLSearchParams() };
  const stackDepth = input.stackDepth == null ? 1 : input.stackDepth;
  if (input.sheet) return { type: "sheet" };
  if (screen.name === "intro" && (input.introStep || 0) > 0) return { type: "intro-step" };
  if (screen.name === "pick" && (input.pickStep || 0) > 0) return { type: "pick-step" };
  if (screen.name === "instruction" && (input.instructionIndex || 0) > 0) return { type: "instruction-step" };
  if (screen.name === "trip" && input.openRoute) return { type: "route" };
  if (TAB_ROOTS.has(screen.name)) return { type: "none" };
  if (stackDepth > 1) return { type: "history" };
  const path = logicalParent(screen, input);
  if (path) return { type: "parent", path };
  return { type: "none" };
}
