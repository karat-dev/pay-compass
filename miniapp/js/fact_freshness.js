/** Stale-check rule for every screen.
 *  A fact is stale when its age in days exceeds the threshold for its type.
 *  Age is today minus that fact's own last check (checked_at, else date_verified, else checked).
 *
 *  Owner decision 15.12.2026. Doubling volatility.window_days in trust_config.json
 *  does not reproduce those thresholds:
 *  fast 7×2 = 14, on-site / ATM / wallets-QR are 30;
 *  bank_procedure 60×2 = 120, procedures and instructions are 90;
 *  slow and transfer_travel_time 90×2 = 180, entry, risks, Tax free and travel time are 120.
 *  medium and transfer_price_schedule 30×2 = 60 do match local cards, cash and taxi prices.
 *  Approved types are the map below. Any other type uses 2× the class window.
 */

const CLASS_WINDOW_DAYS = {
  fast: 7,
  medium: 30,
  bank_procedure: 60,
  slow: 90,
  transfer_travel_time: 90,
  transfer_price_schedule: 30,
  fallback: null,
};

/** Days after which a check of this type has expired. Age equal to the threshold is still fresh. */
export const STALE_THRESHOLDS = {
  on_site: 30,
  atm: 30,
  wallet_qr: 30,
  local_card: 60,
  cash_exchange: 60,
  transfer_price_schedule: 60,
  bank_procedure: 90,
  entry: 120,
  risk: 120,
  tax_free: 120,
  travel_time: 120,
};

const SECTION_CLASS = {
  "1_checklist": "medium",
  "2_pay_on_site": "fast",
  "3_local_wallets_cards": "medium",
  "4_cash_exchange": "medium",
  "5_atms": "fast",
  "6_transport": "medium",
  "7_risks": "slow",
  "8_tax_free": "slow",
};

const SUBSECTION_CLASS = {
  "3_local_wallets_cards/wallets": "fast",
  "3_local_wallets_cards/local_card": "medium",
};

const SECTION_TYPE = {
  "2_pay_on_site": "on_site",
  "4_cash_exchange": "cash_exchange",
  "5_atms": "atm",
  "7_risks": "risk",
  "8_tax_free": "tax_free",
};

const SUBSECTION_TYPE = {
  wallets: "wallet_qr",
  local_card: "local_card",
};

const INSTRUCTION_IDS = new Set([
  "mts_tr_qr",
  "tbank_qr_abroad",
  "mts_china_wallets",
  "vtb_china_wallets",
  "wechat_pay",
  "alipay",
  "tbc_georgia",
]);

/** Transport-screen topics that are not an approved type. Their class is medium, same as section 6. */
const MEDIUM_TOPICS = new Set([
  "metro",
  "ride",
  "physical_card",
  "foreigner_payment",
  "qr_channels",
  "deposit_refund",
  "buy_topup",
  "accepted_modes",
  "discount",
  "tourist_pass",
  "summary",
  "licence",
  "permit",
  "where",
  "limits",
  "hk_macau",
  "cost",
  "checkin_close",
  "transport",
  "airport_pair",
  "airport_city",
]);

const ENTRY_TOPICS = new Set(["visa", "stamps", "entry", "border_visa"]);
const TAX_TOPICS = new Set(["tax", "tax_free", "taxfree", "vat", "duty_free"]);
const PRICE_TOPICS = new Set(["taxi", "taxi_price"]);

let pinnedAsOf = "";

/** Tests pin the calendar day. The app leaves this empty and uses Europe/Moscow. */
export function pinStaleAsOf(iso) {
  pinnedAsOf = isoDate(iso);
}

export function classWindowDaysTable() {
  return { ...CLASS_WINDOW_DAYS };
}

function isoDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ""));
  return match ? match[0] : "";
}

function moscowToday(now = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Moscow",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);
    const pick = (type) => parts.find((part) => part.type === type).value;
    return `${pick("year")}-${pick("month")}-${pick("day")}`;
  } catch {
    return "";
  }
}

export function resolveAsOf(asOf) {
  return isoDate(asOf) || pinnedAsOf || moscowToday();
}

function sectionKeyOf(fact) {
  const direct = fact.sectionKey || fact.section_key || "";
  if (direct) return String(direct);
  const match = /^pay:([^:]+):/.exec(String(fact.id || ""));
  return match ? match[1] : "";
}

function topicOf(fact) {
  return String(fact.topic || fact.transfer_topic || "").trim().toLowerCase();
}

function measureOf(fact) {
  return String(fact.measure || fact.transfer_measure || "").trim();
}

/** Approved type, or "" when the fact only has a volatility class. */
export function factTypeOf(fact) {
  const source = fact || {};
  const instruction = String(source.instructionId || source.instruction_id || "");
  if (INSTRUCTION_IDS.has(instruction) || source.kind === "instruction") return "bank_procedure";
  const explicit = String(source.volatility_class || "");
  if (explicit === "bank_procedure") return "bank_procedure";
  const measure = measureOf(source);
  if (measure === "travel_time" || explicit === "transfer_travel_time") return "travel_time";
  if (measure === "price_schedule" || explicit === "transfer_price_schedule") return "transfer_price_schedule";
  const topic = topicOf(source);
  if (ENTRY_TOPICS.has(topic)) return "entry";
  if (TAX_TOPICS.has(topic)) return "tax_free";
  if (PRICE_TOPICS.has(topic)) return "transfer_price_schedule";
  const section = sectionKeyOf(source);
  const subsection = String(source.subsection || "");
  if (section === "3_local_wallets_cards" && SUBSECTION_TYPE[subsection]) return SUBSECTION_TYPE[subsection];
  if (SECTION_TYPE[section]) return SECTION_TYPE[section];
  return "";
}

function classNameOf(fact) {
  const explicit = String((fact && fact.volatility_class) || "");
  if (explicit && Object.prototype.hasOwnProperty.call(CLASS_WINDOW_DAYS, explicit)) return explicit;
  const section = sectionKeyOf(fact || {});
  const subsection = String((fact && fact.subsection) || "");
  const subKey = subsection ? `${section}/${subsection}` : "";
  if (subKey && SUBSECTION_CLASS[subKey]) return SUBSECTION_CLASS[subKey];
  if (SECTION_CLASS[section]) return SECTION_CLASS[section];
  if (MEDIUM_TOPICS.has(topicOf(fact || {}))) return "medium";
  return "";
}

/** Threshold in days, or null when the fact has no type and no class window. */
export function staleThresholdDays(fact) {
  const type = factTypeOf(fact);
  if (type && Object.prototype.hasOwnProperty.call(STALE_THRESHOLDS, type)) return STALE_THRESHOLDS[type];
  const name = classNameOf(fact);
  const window = name ? CLASS_WINDOW_DAYS[name] : null;
  if (window == null) return null;
  return window * 2;
}

/** Latest check on the fact itself. Source publication date is not a check. */
export function lastCheckIso(fact) {
  const source = fact || {};
  return isoDate(source.checked_at || source.checkedAt)
    || isoDate(source.date_verified || source.verified_at)
    || isoDate(source.checked)
    || "";
}

export function checkAgeDays(fact, asOf) {
  const checked = lastCheckIso(fact);
  const day = resolveAsOf(asOf);
  if (!checked || !day) return null;
  const [y1, m1, d1] = checked.split("-").map(Number);
  const [y2, m2, d2] = day.split("-").map(Number);
  const start = Date.UTC(y1, m1 - 1, d1);
  const end = Date.UTC(y2, m2 - 1, d2);
  return Math.round((end - start) / 86400000);
}

/** True when the check is older than the type threshold. The threshold day itself is still fresh. */
export function isFactStale(fact, asOf) {
  if (!fact) return false;
  const threshold = staleThresholdDays(fact);
  const age = checkAgeDays(fact, asOf);
  if (threshold == null || age == null || age < 0) return fact.stale === true;
  return age > threshold || fact.stale === true;
}
