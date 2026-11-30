/** Per-line check label. Dates come from the fact; this file does not invent one. */

const REVIEW_KINDS = new Set([
  "traveler",
  "user_screenshot",
  "forum",
  "telegram",
  "review",
  "user_report",
]);

export function dotDate(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
  if (!match) return "";
  return `${match[3]}.${match[2]}.${match[1]}`;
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

/**
 * official + date → «сверено DD.MM.YYYY»
 * reviews / user reports + date → «по отзывам, DD.MM.YYYY»
 * no citable source, or no date → «пока не проверено»
 * another citable source (media, map) + date → the date only.
 * «сверено» and «по отзывам» would misstate those sources.
 */
export function lineCheckLabel(fact) {
  const source = fact || {};
  const date = dotDate(source.checked || source.date_verified || source.verified_at || source.checked_at || "");
  const kind = kindOf(source);
  const type = typeOf(source);
  const review = isReview(kind) || isReview(type);
  const official = kind === "official" || type === "official";
  const url = String(source.sourceUrl || source.source_url || "");
  const hasSource = official || review || url.startsWith("http");
  if (!date || !hasSource) return "пока не проверено";
  if (official) return `сверено ${date}`;
  if (review) return `по отзывам, ${date}`;
  return date;
}
