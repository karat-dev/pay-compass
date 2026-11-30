/** Per-line check label. Dates come from the fact; this file does not invent one. */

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
  return value.includes("свой замер") || value.includes("own measurement") || value.includes("owner measurement");
}

/**
 * official + public URL + our check date → «сверено DD.MM.YYYY»
 * date_verified older than checked_at and equal to source_date → «источник от DD.MM.YYYY»
 * owner measurement + date → «свой замер, DD.MM.YYYY»
 * reviews + date → «по отзывам, DD.MM.YYYY»
 * official with no public URL, or no date → «пока не проверено»
 * another public source + date → the date only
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
  const hasSource = (official && hasUrl) || review || measured || (!official && hasUrl);
  const verified = isoDate(source.date_verified || source.verified_at);
  const packageChecked = isoDate(source.checked_at || source.checkedAt);
  const sourceDate = isoDate(source.source_date || source.sourceDate || source.published || source.published_at);
  const shown = isoDate(source.checked) || verified || packageChecked || sourceDate;
  const date = dotDate(shown);
  if (!date || !hasSource) return "пока не проверено";
  if (verified && sourceDate && packageChecked && verified === sourceDate && verified < packageChecked) {
    return `источник от ${dotDate(verified)}`;
  }
  if (official) return `сверено ${date}`;
  if (measured) return `свой замер, ${date}`;
  if (review) return `по отзывам, ${date}`;
  return date;
}
