/** Hash routes for the Mini App shell. Tabs stay in the glass bar; the rest are inner screens. */

export function retiredAdsPath(hash) {
  let path = String(hash || "").replace(/^#/, "");
  const query = path.indexOf("?");
  if (query >= 0) path = path.slice(0, query);
  if (!path.startsWith("/")) path = `/${path}`;
  if (path === "/promo" || path.startsWith("/promo/")) return true;
  if (path === "/offers" || path.startsWith("/offers/")) return true;
  return /^\/guide\/[^/]+\/offers(\/|$)/.test(path);
}

const PROFILE_INNER = new Set([
  "pay",
  "settings",
  "passport",
  "chat",
  "trips",
  "loyalty",
  "achievements",
]);

const TRIP_INNER = {
  "flight-add": "flight-add",
  edit: "trip-edit",
  pay: "trip-pay",
  transport: "trip-transport",
  checklist: "trip-checklist",
};

export function parseShellRoute(hash) {
  let path = String(hash || "").replace(/^#/, "");
  const query = path.indexOf("?");
  if (query >= 0) path = path.slice(0, query);
  if (path.startsWith("/")) path = path.slice(1);
  const parts = path.split("/").filter(Boolean);
  const head = parts[0] || "home";
  if (retiredAdsPath(`#/${parts.join("/")}`)) {
    return { name: "home", tab: "home", inner: false, slug: "" };
  }
  if (head === "guide" && parts[1] === "airlines" && parts[2]) {
    const slug = /^[a-z0-9-]{1,48}$/.test(parts[2]) ? parts[2] : "";
    return { name: "airline", tab: "guide", inner: true, slug };
  }
  if (head === "guide" && parts[1] === "airlines") {
    return { name: "loyalty-ref", tab: "guide", inner: true, slug: "" };
  }
  if (head === "guide" && parts[1] && parts[2] === "pay") {
    return { name: "country-pay", tab: "guide", inner: true, slug: parts[1] };
  }
  if (head === "guide" && parts[1] && parts[2] === "transport") {
    return transportRoute("guide", parts[1], parts.slice(3));
  }
  if (head === "guide" && parts[1] && COUNTRY_SECTIONS.has(parts[2]) && !parts[3]) {
    return { name: "country-section", tab: "guide", inner: true, slug: parts[1], section: parts[2] };
  }
  if (head === "guide" && parts[1]) {
    return { name: "country", tab: "guide", inner: true, slug: parts[1] };
  }
  if (head === "guide") return { name: "guide", tab: "guide", inner: false, slug: "" };
  if (head === "loyalty" && parts[1] === "add") {
    return { name: "loyalty-add", tab: "profile", inner: true, slug: "" };
  }
  if (head === "pay" && parts[1] === "add") {
    return { name: "pay-add", tab: "profile", inner: true, slug: "" };
  }
  if (head === "pay" && parts[1] === "experience") {
    return { name: "pay-experience", tab: "profile", inner: true, slug: "" };
  }
  if (head === "trips" && parts[1] === "feedback") {
    return { name: "trips", tab: "profile", inner: true, slug: "", feedback: true };
  }
  if (head === "settings" && parts[1] === "notifications") {
    return { name: "settings-notifications", tab: "profile", inner: true, slug: "" };
  }
  if (PROFILE_INNER.has(head)) return { name: head, tab: "profile", inner: true, slug: "" };
  if (head === "trip") {
    const sub = parts[1] || "";
    if (sub === "transport") return transportRoute("trip", "", parts.slice(2));
    if (Object.prototype.hasOwnProperty.call(TRIP_INNER, sub)) {
      return { name: TRIP_INNER[sub], tab: "trip", inner: true, slug: "" };
    }
    return { name: "trip", tab: "trip", inner: false, slug: "" };
  }
  if (head === "support" && parts[1] === "new") {
    return { name: "support-new", tab: "profile", inner: true, slug: "" };
  }
  if (head === "support" && parts[1]) {
    const ticket = /^[0-9a-fA-F-]{8,64}$/.test(parts[1]) ? parts[1] : "";
    return { name: "support-thread", tab: "profile", inner: true, slug: ticket };
  }
  if (head === "support") return { name: "support", tab: "profile", inner: true, slug: "" };
  if (head === "profile") return { name: "profile", tab: "profile", inner: false, slug: "" };
  if (head === "save") {
    const known = new Set(["entry", "pay", "link", "insurance", "transport"]);
    const section = known.has(parts[1]) ? parts[1] : "";
    const guide = parts[2] === "guide";
    const slug = /^[a-z0-9_-]{1,40}$/i.test(parts[3] || "") ? parts[3] : "";
    return { name: "save", tab: guide ? "guide" : "trip", inner: true, slug, section };
  }
  return { name: "home", tab: "home", inner: false, slug: "" };
}

const COUNTRY_SECTIONS = new Set(["entry", "link", "insurance", "tax-free"]);
const TRANSPORT_SECTIONS = new Set(["taxi", "metro", "buses", "card", "rental", "transfers"]);

function transportRoute(tab, slug, rest) {
  const section = rest[0] || "";
  const ref = rest[1] || "";
  if (section === "transfers" && (ref === "center" || ref === "pair")) {
    const name = tab === "trip" ? "trip-transport-transfer" : "country-transport-transfer";
    return { name, tab, inner: true, slug, section: "transfers", ref };
  }
  if (TRANSPORT_SECTIONS.has(section)) {
    const name = tab === "trip" ? "trip-transport-section" : "country-transport-section";
    return { name, tab, inner: true, slug, section };
  }
  const name = tab === "trip" ? "trip-transport" : "country-transport";
  return { name, tab, inner: true, slug };
}

export function backTarget(route) {
  if (!route) return "";
  if (route.name === "country-transport") return `/guide/${route.slug || ""}`;
  if (route.name === "country-transport-section" || route.name === "country-transport-transfer") {
    return `/guide/${route.slug || ""}/transport`;
  }
  if (route.name === "trip-transport") return "/trip";
  if (route.name === "trip-transport-section" || route.name === "trip-transport-transfer") return "/trip/transport";
  if (route.name === "airline") return "/guide/airlines";
  if (route.name === "country" || route.name === "loyalty-ref") return "/guide";
  if (route.name === "country-pay" || route.name === "country-section") return `/guide/${route.slug || ""}`;
  if (route.name === "settings-notifications") return "/settings";
  if (route.name === "loyalty-add") return "/loyalty";
  if (route.name === "pay-add" || route.name === "pay-experience") return "/pay";
  if (route.name === "save") {
    if (route.section === "transport" && route.tab === "guide" && route.slug) return `/guide/${route.slug}/transport`;
    if (route.section === "transport") return "/trip/transport";
    if (route.section === "pay") return "/trip/pay";
    if (route.tab === "guide" && route.slug) return `/guide/${route.slug}`;
    return "/trip";
  }
  if (route.name === "support-thread") return "/support";
  if (route.name === "support-new") return "/support";
  if (route.name === "support") return "/profile";
  if (route.inner && route.tab === "profile") return "/profile";
  if (route.inner && route.tab === "trip") return "/trip";
  return "";
}

export function readTripForm(fields) {
  const origin = String((fields && fields.origin) || "").trim();
  const destination = String((fields && fields.destination) || "").trim();
  const country = String((fields && fields.country) || "").trim();
  const depart = String((fields && fields.depart) || "");
  const ret = String((fields && fields.ret) || "");
  if (!destination || !depart || !ret) return { error: "Укажите направление и обе даты." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(depart) || !/^\d{4}-\d{2}-\d{2}$/.test(ret)) {
    return { error: "Укажите даты в формате с годом." };
  }
  if (ret < depart) return { error: "Дата возвращения раньше даты вылета." };
  return {
    trip: {
      id: `local-${depart}-${ret}`,
      origin: (origin || "Москва").slice(0, 40),
      destination: destination.slice(0, 40),
      country: country.slice(0, 40),
      depart,
      ret,
      stepsDone: 0,
      stepsTotal: 6,
      checks: [],
      flights: [],
    },
  };
}

export function readTripEdit(fields, current) {
  const parsed = readTripForm(fields);
  if (parsed.error) return parsed;
  const base = current && typeof current === "object" ? current : {};
  return {
    trip: {
      ...base,
      id: base.id || parsed.trip.id,
      origin: parsed.trip.origin,
      destination: parsed.trip.destination,
      country: parsed.trip.country,
      depart: parsed.trip.depart,
      ret: parsed.trip.ret,
      stepsDone: Number(base.stepsDone) || 0,
      stepsTotal: Number(base.stepsTotal) || 6,
      checks: Array.isArray(base.checks) ? base.checks : [],
      flights: Array.isArray(base.flights) ? base.flights : [],
    },
  };
}
