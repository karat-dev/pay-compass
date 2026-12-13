/** Per-line check label. Dates come from the fact; this file does not invent one.
 *  A fact we cannot stamp (no date, or no public source) returns "". Callers omit that line.
 *  A red risk with no stamp is still shown: the red dot stays, without an unverified label.
 */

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

/**
 * official + public URL + our check date → «сверено DD.MM.YYYY»
 * date_verified older than checked_at and equal to source_date → «источник от DD.MM.YYYY»
 * owner/own measurement or map estimate + date → «Наш замер · DD.MM.YYYY»
 * community/traveller report + date → «По опыту путешественников · DD.MM.YYYY»
 * official with no public URL, or no date → "" (do not render the line)
 * another public source + date → the date only
 * http source kept internally but stripped only by the bank-host filter (sourceHeld) + date → the date only, no link
 */
export function lineCheckLabel(fact) {
  const source = fact || {};
  const kind = kindOf(source);
  const type = typeOf(source);
  const review = isReview(kind) || isReview(type);
  const measured = isMeasured(kind) || isMeasured(type);
  const official = kind === "official" || type === "official";
  const url = String(source.sourceUrl || source.source_url || "");
  const hasUrl = url.startsWith("http");
  const bankHeld = source.sourceHeld === true && !hasUrl;
  const hasSource = (official && hasUrl) || review || measured || (!official && hasUrl) || bankHeld;
  const verified = isoDate(source.date_verified || source.verified_at);
  const packageChecked = isoDate(source.checked_at || source.checkedAt);
  const sourceDate = isoDate(source.source_date || source.sourceDate || source.published || source.published_at);
  const shown = isoDate(source.checked) || verified || packageChecked || sourceDate;
  const date = dotDate(shown);
  if (!date || !hasSource) return "";
  if (measured) return `Наш замер · ${date}`;
  if (review) return `По опыту путешественников · ${date}`;
  if (bankHeld) return date;
  if (verified && sourceDate && packageChecked && verified === sourceDate && verified < packageChecked) {
    return `источник от ${dotDate(verified)}`;
  }
  if (official) return `сверено ${date}`;
  return date;
}

/** Red risk stays visible even when there is no stamp. Other unstamped lines are gaps. */
export function shouldShowFact(fact) {
  if (!fact || fact.unknown) return false;
  if (lineCheckLabel(fact)) return true;
  return String(fact.zone || "") === "red";
}
