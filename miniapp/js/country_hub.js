/** Country hub tiles. One rule for every country: stamps come from visible facts. */

import { isFactStale, lastCheckIso } from "./fact_freshness.js";
import { lineCheckLabel, shouldShowFact, dotDate } from "./fact_stamp.js";
import { PAYMENT_CATALOG } from "./payment_catalog.js";
import { TRANSPORT_CATALOG } from "./transport_catalog.js";

/** Approved cover lines. A country without an entry shows no cover. */
export const COUNTRY_COVERS = {
  china: "Материковый Китай. Гонконг — отдельная страница.",
  hong_kong: "Гонконг — отдельный регион. Правила материкового Китая здесь не действуют.",
};

/** China mockup descriptions. Other countries get no description: do not copy these facts. */
const CHINA_TILE_TEXT = {
  entry: "Условия въезда и проверка паспорта",
  pay: "Alipay, WeChat Pay, какие карты работают",
  link: "eSIM или роуминг, что с VPN",
  insurance: "Обязательна ли, что покрывает",
  transport: "Метро, такси DiDi, поезда, трансферы",
  taxfree: "Где вернуть НДС и от какой суммы",
  airlines: "Кто летает, где копить мили",
};

/** One-line captions for hub rows. Country facts stay in the section screens. */
const HUB_SUBTITLES = {
  entry: "Условия въезда и документы",
  pay: "Карты, приложения и наличные",
  link: "eSIM, SIM и роуминг",
  insurance: "Полис на даты поездки",
  transport: "Аэропорт, метро и такси",
  taxfree: "Возврат налога с покупок",
  airlines: "Кто летает и где копить мили",
};

const MEASURED_KINDS = new Set([
  "user_screenshot",
  "owner",
  "own_measurement",
  "owner_measurement",
  "map_estimate",
]);

const ENTRY_TOPICS = new Set(["visa", "entry"]);
const LINK_TOPICS = new Set(["link", "esim", "sim", "vpn", "roaming", "connectivity"]);
const INSURANCE_TOPICS = new Set(["insurance"]);
const TAX_TOPICS = new Set(["tax", "tax_free", "taxfree", "vat", "duty_free"]);

export const HUB_TILES = [
  { id: "entry", title: "Въезд", icon: "🛂", path: (slug) => `/guide/${slug}/entry` },
  { id: "pay", title: "Оплата", icon: "💳", path: (slug) => `/guide/${slug}/pay` },
  { id: "link", title: "Связь", icon: "📶", path: (slug) => `/guide/${slug}/link` },
  { id: "insurance", title: "Страховка", icon: "🛡", path: (slug) => `/guide/${slug}/insurance` },
  { id: "transport", title: "Транспорт", icon: "🚕", path: (slug) => `/guide/${slug}/transport` },
  { id: "taxfree", title: "Tax free", icon: "🧾", path: (slug) => `/guide/${slug}/tax-free` },
  { id: "airlines", title: "Авиа и мили", icon: "✈️", path: () => "/guide/airlines" },
];

function norm(value) {
  return String(value || "").trim().toLowerCase();
}

function kindOf(fact) {
  return norm(fact && (fact.sourceKind || fact.source_kind));
}

function typeOf(fact) {
  return norm(fact && fact.source_type);
}

function isOfficial(fact) {
  return kindOf(fact) === "official" || typeOf(fact) === "official";
}

function isMeasured(fact) {
  const kind = kindOf(fact);
  const type = typeOf(fact);
  if (MEASURED_KINDS.has(kind) || MEASURED_KINDS.has(type)) return true;
  const blob = `${kind} ${type}`;
  return blob.includes("свой замер")
    || blob.includes("own measurement")
    || blob.includes("owner measurement")
    || blob.includes("map estimate");
}

function listOf(value) {
  return Array.isArray(value) ? value : [];
}

function transportFacts(catalog) {
  if (!catalog) return [];
  const transfers = catalog.transfers || {};
  return [
    ...listOf(catalog.metro),
    ...listOf(catalog.tariffs),
    ...listOf(catalog.rides),
    ...listOf(catalog.airports),
    ...listOf(transfers.facts),
    ...listOf(catalog.cards),
    ...listOf(catalog.rental),
  ];
}

function keepForSlug(fact, slug) {
  const region = norm(fact.region);
  if (region === "hongkong" && slug !== "hong_kong") return false;
  if (fact.catalog === slug) return true;
  return slug === "hong_kong" && region === "hongkong";
}

/** Facts that belong to this country. Hong Kong keeps only region "hongkong"; mainland facts stay on China. */
export function countryFacts(slug) {
  const key = String(slug || "");
  const rows = [];
  for (const [catalog, block] of Object.entries(PAYMENT_CATALOG)) {
    for (const line of listOf(block && block.lines)) {
      if (line) rows.push({ ...line, catalog, sectionHint: "pay" });
    }
  }
  for (const [catalog, block] of Object.entries(TRANSPORT_CATALOG)) {
    for (const fact of transportFacts(block)) {
      if (fact) rows.push({ ...fact, catalog });
    }
  }
  return rows.filter((fact) => keepForSlug(fact, key) && String(fact.text || "").trim());
}

export function countryHasFacts(slug) {
  return countryFacts(slug).length > 0;
}

export function countryCover(slug) {
  return COUNTRY_COVERS[slug] || "";
}

export function sectionKey(section) {
  return section === "tax-free" ? "taxfree" : String(section || "");
}

function topicOf(fact) {
  return norm(fact.topic);
}

/** Raw facts of one hub section, before the visibility filter. */
export function sectionFacts(slug, sectionId) {
  const id = sectionKey(sectionId);
  const all = countryFacts(slug);
  if (id === "pay") return all.filter((fact) => fact.sectionHint === "pay");
  if (id === "entry") return all.filter((fact) => ENTRY_TOPICS.has(topicOf(fact)));
  if (id === "link") return all.filter((fact) => LINK_TOPICS.has(topicOf(fact)));
  if (id === "insurance") return all.filter((fact) => INSURANCE_TOPICS.has(topicOf(fact)));
  if (id === "taxfree") return all.filter((fact) => TAX_TOPICS.has(topicOf(fact)));
  if (id === "airlines") return [];
  if (id === "transport") {
    return all.filter((fact) => fact.sectionHint !== "pay" && !ENTRY_TOPICS.has(topicOf(fact)));
  }
  return [];
}

export function visibleSectionFacts(slug, sectionId) {
  return sectionFacts(slug, sectionId).filter(shouldShowFact);
}

function verifiedLabel(fact, asOf) {
  const label = lineCheckLabel(fact, asOf);
  return label.startsWith("сверено ") ? label : "";
}

/**
 * Tile stamp from visible facts.
 * Green only when every fact is an official «сверено» line. The section date is the earliest check,
 * so the tile does not claim a later verification than the oldest fact still on screen.
 * Red when any visible fact is a risk and none of the checks have expired.
 * Yellow mix label when official sources and our measurements both appear.
 * Any fact whose own check is past its type threshold makes the section stamp stale.
 * Mixed sections keep the newest still-fresh date. All-stale sections use the oldest expired check.
 */
export function sectionStamp(facts, asOf) {
  const visible = (Array.isArray(facts) ? facts : []).filter((fact) => shouldShowFact(fact, asOf));
  const staleFacts = visible.filter((fact) => isFactStale(fact, asOf));
  if (staleFacts.length) {
    const freshFacts = visible.filter((fact) => !isFactStale(fact, asOf));
    if (freshFacts.length) {
      const dates = freshFacts.map(lastCheckIso).filter(Boolean).sort();
      const last = dates.length ? dotDate(dates[dates.length - 1]) : "";
      const label = last
        ? `часть фактов ждёт перепроверки · свежие от ${last}`
        : "часть фактов ждёт перепроверки";
      return { zone: "yellow", label, stale: true };
    }
    const dates = staleFacts.map(lastCheckIso).filter(Boolean).sort();
    const oldest = dates.length ? dotDate(dates[0]) : "";
    const label = oldest ? `срок сверки истёк · последняя сверка ${oldest}` : "срок сверки истёк";
    return { zone: "yellow", label, stale: true };
  }
  if (visible.some((fact) => fact.zone === "red")) {
    return { zone: "red", label: "риск", stale: false };
  }
  if (!visible.length) return { zone: "yellow", label: "нужна проверка", stale: false };
  const verified = visible.map((fact) => verifiedLabel(fact, asOf));
  if (verified.every(Boolean) && visible.every(isOfficial)) {
    const dates = visible.map(lastCheckIso).filter(Boolean).sort();
    const date = dates.length ? dotDate(dates[0]) : "";
    if (date) return { zone: "green", label: `сверено ${date}`, stale: false };
  }
  const official = visible.some(isOfficial);
  const measured = visible.some(isMeasured);
  if (official && measured) {
    return { zone: "yellow", label: "официальные источники и наши замеры", stale: false };
  }
  return { zone: "yellow", label: "нужна проверка", stale: false };
}

export function hubTiles(slug, asOf) {
  return HUB_TILES.map((tile) => {
    const stamp = sectionStamp(visibleSectionFacts(slug, tile.id), asOf);
    const description = slug === "china"
      ? (CHINA_TILE_TEXT[tile.id] || "")
      : (HUB_SUBTITLES[tile.id] || "");
    return {
      ...tile,
      ...stamp,
      description,
      href: tile.path(slug),
    };
  });
}

/** Airlines is a catalog page, not a country-fact section. Other tiles need visible facts. */
export function hubTileReady(slug, tileId) {
  if (tileId === "airlines") return true;
  return visibleSectionFacts(slug, tileId).length > 0;
}

export function hubServiceTiles(slug, asOf) {
  const tiles = hubTiles(slug, asOf);
  return {
    ready: tiles.filter((tile) => hubTileReady(slug, tile.id)),
    soon: tiles.filter((tile) => !hubTileReady(slug, tile.id)),
  };
}

/** «Восточная Азия · часть разделов не сверена», or just one of the parts when the other is missing. */
export function hubIntro(regionTitle, tiles) {
  const region = String(regionTitle || "").trim();
  const pending = (tiles || []).some((tile) => tile.zone !== "green");
  const status = pending ? "часть разделов не сверена" : "";
  if (region && status) return `${region} · ${status}`;
  return region || status;
}
