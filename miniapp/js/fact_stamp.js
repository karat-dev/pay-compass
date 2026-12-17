/** One display rule for every fact on every screen.
 *  A fact, figure, price, range or rule is shown only when the record has an
 *  https source and a check date, or it is our own measurement and the
 *  measurement date is in the data. Otherwise the label is "" and callers omit the line.
 *  «не сверено» is not a label and does not make a fact visible.
 *  A red zone without a source is not shown.
 *  A bank-site URL kept only as sourceHeld still counts: the public label is the
 *  date, and the link is not shown.
 *  A stale check stays visible: «срок сверки истёк · последняя сверка ДД.ММ.ГГГГ».
 *  Old field names are read here. There is no database migration.
 */

import { isFactStale, lastCheckIso } from "./fact_freshness.js";

const REVIEW_KINDS = new Set([
  "traveler",
  "forum",
  "telegram",
  "review",
  "user_report",
]);

const MEASURED_KINDS = new Set([
  "user_screenshot",
  "owner",
  "own_measurement",
  "owner_measurement",
  "map_estimate",
]);

export function dotDate(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
  if (!match) return "";
  return `${match[3]}.${match[2]}.${match[1]}`;
}

function isoDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ""));
  return match ? match[0] : "";
}

function kindOf(fact) {
  return String((fact && (fact.sourceKind || fact.source_kind)) || "").trim().toLowerCase();
}

function typeOf(fact) {
  return String((fact && fact.source_type) || "").trim().toLowerCase();
}

function isReview(value) {
  if (!value) return false;
  if (REVIEW_KINDS.has(value)) return true;
  return value.includes("отзыв") || value.includes("review");
}

function isMeasured(value) {
  if (!value) return false;
  if (MEASURED_KINDS.has(value)) return true;
  return value.includes("свой замер")
    || value.includes("own measurement")
    || value.includes("owner measurement")
    || value.includes("map estimate");
}

function httpsUrl(value) {
  const token = String(value || "").trim().split(/\s+/)[0] || "";
  return /^https:\/\//i.test(token) ? token : "";
}

/** Unified record: source (https), checkedAt, and whether this is our measurement.
 *  sourceHeld means the https URL is in the data but withheld (bank host).
 */
export function normalizeFactRecord(fact) {
  const source = fact || {};
  const kind = kindOf(source);
  const type = typeOf(source);
  const measured = isMeasured(kind) || isMeasured(type);
  const review = isReview(kind) || isReview(type);
  const official = kind === "official" || type === "official";
  const sourceUrl = httpsUrl(source.sourceUrl || source.source_url || source.source);
  const sourceHeld = source.sourceHeld === true;
  const checkedAt = isoDate(source.checked_at || source.checkedAt)
    || isoDate(source.date_verified || source.verified_at)
    || isoDate(source.checked);
  const hasHttps = Boolean(sourceUrl);
  const qualifies = Boolean(checkedAt) && (hasHttps || sourceHeld || measured);
  return {
    source: sourceUrl,
    checkedAt,
    measured,
    review,
    official,
    sourceHeld,
    hasHttps,
    qualifies,
  };
}

/**
 * https + check date → «сверено DD.MM.YYYY» for an official source, otherwise the date.
 * date_verified older than checked_at and equal to source_date → «источник от DD.MM.YYYY»
 * our measurement + date, with or without https → «наш замер DD.MM.YYYY»
 * community report + https + date → «По опыту путешественников · DD.MM.YYYY»
 * sourceHeld + date → the date only, no link
 * unverifiedStamp, a red zone, or a missing https/date → ""
 */
function baseLineCheckLabel(fact) {
  const record = normalizeFactRecord(fact);
  if (!record.qualifies) return "";
  const date = dotDate(record.checkedAt);
  if (!date) return "";
  if (record.measured) return `наш замер ${date}`;
  const source = fact || {};
  if (record.review) return `По опыту путешественников · ${date}`;
  if (record.sourceHeld && !record.hasHttps) return date;
  const verified = isoDate(source.date_verified || source.verified_at);
  const packageChecked = isoDate(source.checked_at || source.checkedAt);
  const sourceDate = isoDate(source.source_date || source.sourceDate || source.published || source.published_at);
  if (verified && sourceDate && packageChecked && verified === sourceDate && verified < packageChecked) {
    return `источник от ${dotDate(verified)}`;
  }
  if (record.official) return `сверено ${date}`;
  return date;
}

/** «срок сверки истёк · последняя сверка ДД.ММ.ГГГГ», or "" when the check has no date. */
export function staleCheckLabel(fact) {
  const date = dotDate(lastCheckIso(fact));
  return date ? `срок сверки истёк · последняя сверка ${date}` : "";
}

export function lineCheckLabel(fact, asOf) {
  const base = baseLineCheckLabel(fact);
  if (!base) return "";
  if (!isFactStale(fact, asOf)) return base;
  const stale = staleCheckLabel(fact);
  return stale || base;
}

/** Yellow while the check is stale. Otherwise the fact zone, with yellow as the fallback. */
export function factDot(fact, asOf) {
  if (isFactStale(fact, asOf)) return "yellow";
  const zone = fact && fact.zone;
  if (zone === "red" || zone === "green") return zone;
  return "yellow";
}

/** Shown only when lineCheckLabel has a source and a date. A red dot does not override that. */
export function shouldShowFact(fact, asOf) {
  if (!fact || fact.unknown) return false;
  return Boolean(lineCheckLabel(fact, asOf));
}
