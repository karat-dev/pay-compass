import { LIVE_PAYMENT } from "./live_country_catalogs.js";

/** Payment facts for the Mini App. China block stays in step with database/data/countries.json.
 *  General rules stay aggregated as issuing country + payment system.
 *  Bank-specific methods, QR wallets, ATMs and local card openings may name verified banks
 *  in a dry factual style when the fact has an https source and a check date.
 *  Russian card issuance/maintenance fees, ratings, CTAs and sales landings stay out.
 */

const COUNTRY_ROWS = `
RU Россия
BY Беларусь
KZ Казахстан
UZ Узбекистан
AZ Азербайджан
AM Армения
KG Киргизия
TJ Таджикистан
TM Туркменистан
MD Молдова
GE Грузия
CN Китай
HK Гонконг
MO Макао
TW Тайвань
JP Япония
KR Южная Корея
MN Монголия
TH Таиланд
VN Вьетнам
LA Лаос
KH Камбоджа
MM Мьянма
MY Малайзия
SG Сингапур
ID Индонезия
PH Филиппины
IN Индия
LK Шри-Ланка
NP Непал
MV Мальдивы
AE ОАЭ
SA Саудовская Аравия
QA Катар
BH Бахрейн
KW Кувейт
OM Оман
IL Израиль
JO Иордания
EG Египет
TR Турция
CY Кипр
GR Греция
DE Германия
FR Франция
IT Италия
ES Испания
PT Португалия
NL Нидерланды
BE Бельгия
LU Люксембург
CH Швейцария
AT Австрия
CZ Чехия
PL Польша
HU Венгрия
SK Словакия
SI Словения
HR Хорватия
RS Сербия
ME Черногория
BA Босния и Герцеговина
BG Болгария
RO Румыния
SE Швеция
NO Норвегия
FI Финляндия
DK Дания
IS Исландия
IE Ирландия
GB Великобритания
EE Эстония
LV Латвия
LT Литва
US США
CA Канада
MX Мексика
BR Бразилия
AR Аргентина
CL Чили
PE Перу
CO Колумбия
CU Куба
ZA ЮАР
MA Марокко
TN Тунис
KE Кения
TZ Танзания
AU Австралия
NZ Новая Зеландия
FJ Фиджи
`.trim().split("\n");

export const COUNTRIES = COUNTRY_ROWS.map((line) => ({
  iso: line.slice(0, 2),
  name: line.slice(3),
}));

export const PAYMENT_SYSTEMS = {
  visa: "Visa",
  mastercard: "Mastercard",
  mir: "Мир",
  unionpay: "UnionPay",
  alipay: "Alipay",
  wechat: "WeChat Pay",
  cash: "Наличные",
};

export const CARD_SYSTEMS = ["visa", "mastercard", "mir", "unionpay", "other"];
export const APP_SYSTEMS = ["alipay", "wechat", "other"];

/** Checked date of the China payment facts in countries.json. */
export const PAYMENT_CHECKED = "2026-12-23";

export const CHINA_RULES = [
  {
    system: "unionpay",
    kind: "card",
    issuer: "RU",
    channels: { shops: "unverified", online: "unverified", atm: "partial" },
  },
  {
    system: "alipay",
    kind: "app",
    issuer: "*",
    channels: { shops: "known", online: "known", atm: "unverified" },
  },
  {
    system: "wechat",
    kind: "app",
    issuer: "*",
    channels: { shops: "known", online: "known", atm: "unverified" },
  },
];

export const CHINA_GUIDE = {
  checked: PAYMENT_CHECKED,
  payChips: ["Alipay", "WeChat Pay", "Карта при терминале", "Наличные юани"],
  payText: "Способы оплаты зависят от точки — держите запасной способ.",
  payNote: "Приём не везде. Лимиты и комиссию смотрите при оплате.",
  cashText: "В банкоматах с логотипом вашей сети можно снять наличные. Свои лимиты могут быть у банкомата и у банка-эмитента. Курс в банкомате и в обменном пункте может отличаться.",
  cashGap: "Где выгоднее менять наличные, в наших сведениях ещё не собрано.",
  backup: "Не полагайтесь на один способ: карта, приложение и немного наличных закрывают разные ситуации.",
  before: "Привяжите карту и сделайте тестовую оплату до вылета.",
  disclaimer: "Имеющиеся сведения не гарантируют приём везде и не проверяют конкретную карту или банк.",
};

/** Public China payment lines. Kept in step with deriveChinaPayment(countries.json). */
export const CHINA_LINES = [
  {
    id: "pay:2_pay_on_site:eb44ada3",
    text: "ВТБ Онлайн: оплата по QR-коду с рублёвого счёта по курсу конвертации партнёра, комиссия 0%.",
    checked: "2026-12-23",
    dateField: "date_verified",
    date_verified: "2026-12-23",
    checked_at: "2026-12-23",
    source_date: "2026-12-17",
    sourceKind: "media",
    sourceUrl: "https://www.tks.ru/politics/2026/12/17/0004/t-bank-podklyuchil-oplatu-po-qr-kodu-v-kitae-brazilii-i-novyih-stranah-azii/",
    zone: "yellow",
    block: "pay",
    subsection: "",
  },
  {
    id: "pay:2_pay_on_site:d2386e8c",
    text: "РСХБ: QR через приложение Nihao China, регистрация по номеру РФ (официально).",
    checked: "2026-10-13",
    dateField: "date_verified",
    date_verified: "2026-10-13",
    checked_at: "2026-10-13",
    source_date: "2026-10-13",
    sourceKind: "media",
    sourceUrl: "",
    sourceHeld: true,
    zone: "green",
    block: "pay",
    subsection: "",
  },
  {
    id: "pay:2_pay_on_site:aa2b25d2",
    text: "T-Bank Pay: с 16.12.2026 доступна оплата по QR-коду продавца через приложение Т-Банка (T-Bank Pay) с рублёвого счёта без комиссии и без валютного счёта; кешбэк не начисляется.",
    checked: "2026-12-23",
    dateField: "date_verified",
    date_verified: "2026-12-23",
    checked_at: "2026-12-23",
    source_date: "2026-12-16",
    sourceKind: "media",
    sourceUrl: "https://www.rbc.ru/rbcfreenews/6b215d1a4df61c0a705d9bdf",
    zone: "yellow",
    block: "pay",
    subsection: "",
  },
  {
    id: "pay:2_pay_on_site:d84418c3",
    text: "МТС Деньги / «Мой МТС»: оплата по QR-коду в Китае; комиссия МТС 0%; нужен интернет и SMS-код.",
    checked: "2026-12-23",
    dateField: "date_verified",
    date_verified: "2026-12-23",
    checked_at: "2026-12-23",
    source_date: "2026-12-21",
    sourceKind: "official",
    sourceUrl: "https://support.mts.ru/platezhi_i_perevodi_mts_dengi/oplata-telefonom-i-po-qr-kodu/kak-oplatit-po-qr-kodu-za-granitsey",
    zone: "green",
    block: "pay",
    subsection: "",
  },
  {
    id: "pay:3_local_wallets_cards:f4409d23",
    text: "WeChat Pay и Alipay: регистрация по +7, верификация по паспорту; лимиты для иностранцев $5 000 за операцию / $50 000 в год.",
    checked: "2024-04-11",
    dateField: "date_verified",
    date_verified: "2024-04-11",
    checked_at: "2026-10-13",
    source_date: "2024-04-11",
    sourceKind: "official",
    sourceUrl: "https://english.www.gov.cn/news/202404/11/content_WS6617c858c6d0868f4e8e5f4d.html",
    zone: "yellow",
    block: "pay",
    subsection: "wallets",
  },
  {
    id: "pay:3_local_wallets_cards:4bf8e86e",
    text: "С иностранной карты: 0% до ¥200, 3% выше.",
    checked: "2026-10-13",
    dateField: "date_verified",
    date_verified: "2026-10-13",
    checked_at: "2026-10-13",
    source_date: "2026-10-13",
    sourceKind: "official",
    sourceUrl: "https://cs.help.wechat.com/hc/en-us/articles/11975770896271-How-to-Set-Up-International-Cards-for-Weixin-Pay",
    zone: "green",
    block: "pay",
    subsection: "wallets",
  },
  {
    id: "pay:3_local_wallets_cards:d297c563",
    text: "Пополнение из РФ через «Мой МТС»: без комиссии, 1 100 – 400 000 ₽, курс МТС.",
    checked: "2026-05-08",
    dateField: "date_verified",
    date_verified: "2026-05-08",
    checked_at: "2026-10-13",
    source_date: "2026-05-08",
    sourceKind: "official",
    sourceUrl: "https://media.mts.ru/technologies/213834-kak-popolnit-wechat-i-alipay-iz-rossii",
    zone: "yellow",
    block: "pay",
    subsection: "wallets",
  },
  {
    id: "pay:3_local_wallets_cards:49d1d87d",
    text: "Пополнение через ВТБ по номеру: от 0%, до 350 000 ₽.",
    checked: "2026-10-13",
    dateField: "date_verified",
    date_verified: "2026-10-13",
    checked_at: "2026-10-13",
    source_date: "2026-10-13",
    sourceKind: "official",
    sourceUrl: "https://www.vtb.ru/personal/platezhi-i-perevody/perevody-v-kitaj/",
    zone: "green",
    block: "pay",
    subsection: "wallets",
  },
  {
    id: "pay:4_cash_exchange:f3dc9c17",
    text: "Наличные обязаны принимать; держите резерв юаней.",
    checked: "2024-04-11",
    dateField: "date_verified",
    date_verified: "2024-04-11",
    checked_at: "2026-10-13",
    source_date: "2024-04-11",
    sourceKind: "media",
    sourceUrl: "https://english.www.gov.cn/news/202404/11/content_WS6617c858c6d0868f4e8e5f4d.html",
    zone: "yellow",
    block: "cash",
    subsection: "",
  },
  {
    id: "pay:5_atms:55f116c3",
    text: "У UnionPay для карт российских банков за рубежом потолок снятия — 50 000 ¥ в день и 500 000 ¥ в год (с 21.12.2022). Ваш банк или банкомат может разрешить меньше.",
    checked: "2026-12-03",
    dateField: "date_verified",
    date_verified: "2026-12-03",
    checked_at: "2026-12-03",
    source_date: "2024-02-22",
    sourceKind: "media",
    sourceUrl: "",
    sourceHeld: true,
    zone: "yellow",
    block: "cash",
    subsection: "",
  },
];

/** Public lines for any country. Verified bank-specific facts stay in the copy. */
export function publishPaymentLines(sections) {
  return paymentFactLines(sections).map((line) => {
    if (line.sourceKind === "official" && !String(line.sourceUrl || "").startsWith("http")) {
      return { ...line, sourceKind: "media" };
    }
    return line;
  });
}

function sharedGuide(partial) {
  return {
    payNote: CHINA_GUIDE.payNote,
    cashGap: CHINA_GUIDE.cashGap,
    backup: CHINA_GUIDE.backup,
    before: CHINA_GUIDE.before,
    disclaimer: CHINA_GUIDE.disclaimer,
    ...partial,
  };
}

export const COUNTRY_GUIDES = {
  turkey: sharedGuide({
    payChips: ["QR TR", "Наличные лиры", "Карта иностранного банка"],
    payText: "Способы оплаты зависят от точки — держите запасной способ.",
    cashText: "Держите запас наличных лир. В банкоматах с логотипом вашей сети можно снять наличные. Свои лимиты могут быть у банкомата и у банка-эмитента. Курс в банкомате и в обменном пункте может отличаться.",
  }),
  thailand: sharedGuide({
    payChips: ["Thai QR", "Наличные баты", "Карта при терминале"],
    payText: "Способы оплаты зависят от точки — держите запасной способ.",
    cashText: "В банкоматах с логотипом вашей сети можно снять баты. У банкомата и у банка-эмитента могут быть свои комиссия и лимит. Курс в банкомате и в обменном пункте может отличаться.",
  }),
  uae: sharedGuide({
    payChips: ["Карта при терминале", "Наличные дирхамы"],
    payText: "Способы оплаты зависят от точки — держите запасной способ.",
    cashText: "Дирхамы снимают в банкоматах с логотипом вашей сети. Свои лимиты могут быть у банкомата и у банка-эмитента. Курс обмена долларов на дирхамы смотрите на месте.",
  }),
  georgia: sharedGuide({
    payChips: ["Карта местного банка", "Наличные лари", "Карта иностранного банка"],
    payText: "Способы оплаты зависят от точки — держите запасной способ.",
    cashText: "Чужой банкомат может взять свою комиссию. Курс обмена долларов и евро смотрите на месте.",
  }),
  hong_kong: sharedGuide({
    payChips: ["Наличные HKD", "Octopus", "Карта при терминале"],
    payText: "Способы оплаты зависят от точки — держите запасной способ.",
    cashText: "В банкоматах с логотипом вашей сети можно снять гонконгские доллары. Свои лимиты могут быть у банкомата и у банка-эмитента.",
  }),
};

function unverifiedPaymentLine(slug, block, text) {
  return {
    id: `pay:${slug}:unverified:${block}`,
    text,
    checked: "2026-12-15",
    dateField: "checked",
    date_verified: "",
    checked_at: "",
    source_date: "",
    sourceKind: "media",
    sourceUrl: "",
    unverifiedStamp: true,
    zone: "yellow",
    block,
    subsection: "",
  };
}

/** Stable public lines for points the repo does not already record. */
export const UNVERIFIED_PAYMENT = {
  turkey: [
    unverifiedPaymentLine("turkey", "pay", "В магазинах и кафе обычно принимают местные карты и наличные лиры. Иностранная карта может не пройти."),
  ],
  thailand: [
    unverifiedPaymentLine("thailand", "pay", "В магазинах и кафе обычно принимают местные карты и наличные баты. Иностранная карта может не пройти."),
  ],
  uae: [
    unverifiedPaymentLine("uae", "pay", "В магазинах, кафе и такси обычно принимают Visa и Mastercard. Наличные дирхамы остаются запасным способом."),
  ],
  georgia: [],
  hong_kong: [
    unverifiedPaymentLine("hong_kong", "pay", "В магазинах и на транспорте часто принимают Visa и Mastercard. Наличные гонконгские доллары остаются запасным способом."),
  ],
};

function localUnionPayEvidence(sections) {
  return sectionFacts(sections).some((fact) => {
    if (!fact || fact.fact_type !== "fact" || fact.source_user_facing === false) return false;
    const text = String(fact.text || "");
    if (!httpsSource(fact.source)) return false;
    if (!/unionpay/i.test(text) || /потолок снятия|за рубежом|открытие/i.test(text)) return false;
    return /терминал|банкомат|снят/i.test(text);
  });
}

/** Same block shape as China. The shared UnionPay cap is a line, not local acceptance. */
export function derivePaymentBlock(sections, slug) {
  const derived = deriveChinaPayment(sections);
  const rules = localUnionPayEvidence(sections)
    ? derived.rules.filter((rule) => rule.system === "unionpay")
    : [];
  return {
    checked: derived.checked,
    rules,
    guide: { ...COUNTRY_GUIDES[slug], checked: derived.checked },
    lines: publishPaymentLines(sections).concat(UNVERIFIED_PAYMENT[slug] || []),
  };
}

export const PAYMENT_CATALOG = {
  china: { checked: PAYMENT_CHECKED, rules: CHINA_RULES, guide: CHINA_GUIDE, lines: CHINA_LINES },
  ...LIVE_PAYMENT,
};

const PAYMENT_SECTION_KEYS = ["2_pay_on_site", "3_local_wallets_cards", "4_cash_exchange", "5_atms"];
const CASH_SECTION_KEYS = new Set(["4_cash_exchange", "5_atms"]);
const PRIVATE_MARKERS = ["t.me/", "telegram.me/", "telegram.org/", "forum.awd.ru", "/forum"];
const SALES_PATH_MARKERS = ["-lp-", "/cards/", "/debit-cards/", "/debetcards/", "/order", "debit-unionpay", "unionpay-china", "unionpay-cash"];

export function countryFlag(iso) {
  const code = String(iso || "").toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return "";
  return String.fromCodePoint(...[...code].map((char) => 127397 + char.charCodeAt(0)));
}

export function countryByName(name) {
  const needle = String(name || "").trim().toLowerCase();
  if (!needle) return null;
  if (needle === "рф") return COUNTRIES.find((item) => item.iso === "RU") || null;
  return COUNTRIES.find((item) => item.name.toLowerCase() === needle) || null;
}

export function searchCountries(query) {
  const needle = String(query || "").trim().toLowerCase();
  if (needle.length < 2) return [];
  return COUNTRIES.filter((item) => item.name.toLowerCase().includes(needle)).slice(0, 6);
}

export function systemLabel(id, custom) {
  if (id === "other") return String(custom || "").trim();
  return PAYMENT_SYSTEMS[id] || "";
}

export function systemsForKind(kind) {
  if (kind === "app") return APP_SYSTEMS;
  if (kind === "cash") return ["cash"];
  return CARD_SYSTEMS;
}

function sectionEntries(section) {
  const rows = [];
  for (const fact of (section && section.facts) || []) {
    if (fact) rows.push({ fact, subsection: "" });
  }
  const subs = (section && section.subsections) || {};
  for (const [name, bucket] of Object.entries(subs)) {
    const list = Array.isArray(bucket) ? bucket : (bucket && bucket.facts) || [];
    for (const fact of list) {
      if (fact) rows.push({ fact, subsection: name });
    }
  }
  return rows;
}

function sectionRows(section) {
  return sectionEntries(section).map((row) => row.fact);
}

function sectionFacts(sections) {
  const source = sections || {};
  const rows = [];
  for (const key of PAYMENT_SECTION_KEYS) rows.push(...sectionRows(source[key]));
  return rows;
}

function hostOf(url) {
  const match = /^https?:\/\/([^/]+)/i.exec(url || "");
  if (!match) return "";
  return match[1].toLowerCase().replace(/^www\./, "");
}

function firstUrl(raw) {
  if (typeof raw !== "string") return "";
  const url = raw.split(/\s+/)[0];
  return url.startsWith("http") ? url : "";
}

function httpsSource(raw) {
  const url = firstUrl(raw);
  if (!url.startsWith("https://")) return "";
  const low = url.toLowerCase();
  if (PRIVATE_MARKERS.some((item) => low.includes(item))) return "";
  return url;
}

function allowedPublicSource(url) {
  const low = String(url || "").toLowerCase();
  const host = hostOf(url);
  if (low.includes("/help/")) return true;
  if (host.startsWith("support.")) return true;
  if (low.includes(".pdf")) return true;
  return false;
}

function salesLandingUrl(raw, fact) {
  if (fact && (fact.source_held === true || fact.sourceHeld === true)) return true;
  const url = httpsSource(raw);
  if (!url) return false;
  if (allowedPublicSource(url)) return false;
  const low = url.toLowerCase();
  return SALES_PATH_MARKERS.some((item) => low.includes(item));
}

function publicPaymentUrl(raw, fact) {
  const url = httpsSource(raw);
  if (!url) return "";
  if (salesLandingUrl(url, fact)) return "";
  return url;
}

function isoDate(value) {
  const text = String(value || "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : "";
}

function lineId(sectionKey, text) {
  let hash = 2166136261;
  const value = `${sectionKey}\n${text}`;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `pay:${sectionKey}:${(hash >>> 0).toString(16)}`;
}

/** One public line per fact. Date is date_verified, then checked_at.
 *  A line needs an https source. Sales/card-order landings stay held.
 */
export function paymentFactLines(sections) {
  const source = sections || {};
  const lines = [];
  for (const key of PAYMENT_SECTION_KEYS) {
    for (const { fact, subsection } of sectionEntries(source[key])) {
      if (!fact || fact.fact_type !== "fact" || fact.source_user_facing === false) continue;
      const text = String(fact.text || "").replace(/\s+/g, " ").trim();
      if (!text) continue;
      if (!httpsSource(fact.source)) continue;
      const held = salesLandingUrl(fact.source, fact);
      const verified = isoDate(fact.date_verified || fact.verified_at);
      const checkedAt = isoDate(fact.checked_at);
      if (!verified && !checkedAt) continue;
      const sourceDate = isoDate(fact.source_date || fact.published || fact.published_at);
      const zone = fact.zone === "green" || fact.zone === "red" || fact.zone === "yellow" ? fact.zone : "yellow";
      const sourceKind = String(fact.source_kind || "");
      lines.push({
        id: lineId(key, text),
        text,
        checked: verified || checkedAt,
        dateField: verified ? "date_verified" : (checkedAt ? "checked_at" : ""),
        date_verified: verified,
        checked_at: checkedAt,
        source_date: sourceDate,
        sourceKind: held && sourceKind === "official" ? "media" : sourceKind,
        sourceUrl: publicPaymentUrl(fact.source, fact),
        ...(held ? { sourceHeld: true } : {}),
        zone,
        block: CASH_SECTION_KEYS.has(key) ? "cash" : "pay",
        subsection,
      });
    }
  }
  return lines;
}

/** Public China coverage derived from the payment sections. */
export function deriveChinaPayment(sections) {
  const facts = sectionFacts(sections).filter((fact) => fact && fact.fact_type === "fact" && fact.source_user_facing !== false && httpsSource(fact.source));
  const dates = facts.map((fact) => fact.checked_at).filter(Boolean).sort();
  const checked = dates.length ? dates[dates.length - 1] : "";
  const unionFacts = facts.filter((fact) => /unionpay/i.test(fact.text || ""));
  const namesRussia = unionFacts.some((fact) => /РФ|росси/i.test(fact.text || ""));
  const shopsPartial = unionFacts.some((fact) => /терминал/i.test(fact.text || "") && fact.zone !== "green");
  const atmPartial = unionFacts.some((fact) => /снят/i.test(fact.text || "") && /РФ|росси/i.test(fact.text || ""));
  const rules = [];
  if (namesRussia && (shopsPartial || atmPartial)) {
    rules.push({
      system: "unionpay",
      kind: "card",
      issuer: "RU",
      channels: {
        shops: shopsPartial ? "partial" : "unverified",
        online: "unverified",
        atm: atmPartial ? "partial" : "unverified",
      },
    });
  }
  for (const [system, pattern] of [["alipay", /alipay/i], ["wechat", /wechat/i]]) {
    const named = facts.some((fact) => pattern.test(fact.text || "") && fact.source_kind === "official");
    if (!named) continue;
    rules.push({
      system,
      kind: "app",
      issuer: "*",
      channels: { shops: "known", online: "known", atm: "unverified" },
    });
  }
  return { checked, rules, lines: paymentFactLines(sections) };
}

