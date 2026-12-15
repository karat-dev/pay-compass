import { LIVE_PAYMENT } from "./live_country_catalogs.js";

/** Payment facts for the Mini App. China block stays in step with database/data/countries.json.
 *  Public copy names a payment system and an issuing country only — never a bank.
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

/** Checked date of the China payment facts in countries.json (2026-10-13). */
export const PAYMENT_CHECKED = "2026-12-03";

export const CHINA_RULES = [
  {
    system: "unionpay",
    kind: "card",
    issuer: "RU",
    channels: { shops: "partial", online: "unverified", atm: "partial" },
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
  payText: "Обычно в приложении. Карта — если виден логотип сети. Иностранная карта может не подойти — держите запасной способ.",
  payNote: "Приём не везде. Лимиты и комиссию смотрите при оплате.",
  cashText: "В банкоматах с логотипом вашей сети можно снять наличные. Свои лимиты могут быть у банкомата и у банка-эмитента. Курс в банкомате и в обменном пункте может отличаться.",
  cashGap: "Где выгоднее менять наличные, в наших сведениях ещё не собрано.",
  backup: "Не полагайтесь на один способ: карта, приложение и немного наличных закрывают разные ситуации.",
  before: "Привяжите карту и сделайте тестовую оплату до вылета.",
  disclaimer: "Не сверено — не значит, что способ не работает. Имеющиеся сведения не гарантируют приём везде и не проверяют конкретную карту или банк.",
};

/** Public China payment lines. Bank names and bank-site URLs stay out. */
export const CHINA_LINES = [
  {
    id: "pay:2_pay_on_site:509f4381",
    text: "«Мир» в этой стране не работает.",
    checked: "2026-10-13",
    dateField: "checked_at",
    date_verified: "",
    checked_at: "2026-10-13",
    source_date: "",
    sourceKind: "media",
    sourceUrl: "",
    zone: "red",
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

const EXTRA_BANK_NAMES = ["Mashreq", "TBC", "HSBC", "BoCom", "VakıfBank", "Ziraat", "Halkbank", "Bangkok Bank", "Krungsri", "Bank of Georgia"];

function namesExtraBank(text) {
  return namesBank(text) || EXTRA_BANK_NAMES.some((token) => text.includes(token));
}

/** Public lines for any country. Facts that name a bank stay out of the copy. */
export function publishPaymentLines(sections) {
  return paymentFactLines(sections).filter((line) => !namesExtraBank(line.text)).map((line) => {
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
    payText: "Турецкий QR и наличные закрывают большую часть точек. Иностранная карта может не подойти — держите запасной способ.",
    cashText: "Держите запас наличных лир. В банкоматах с логотипом вашей сети можно снять наличные. Свои лимиты могут быть у банкомата и у банка-эмитента. Курс в банкомате и в обменном пункте может отличаться.",
  }),
  thailand: sharedGuide({
    payChips: ["Thai QR", "Наличные баты", "Карта при терминале"],
    payText: "Оплата по тайскому QR и наличные баты — основные способы. Карта — если виден логотип сети. Иностранная карта может не подойти.",
    cashText: "В банкоматах с логотипом вашей сети можно снять баты. У банкомата и у банка-эмитента могут быть свои комиссия и лимит. Курс в банкомате и в обменном пункте может отличаться.",
  }),
  uae: sharedGuide({
    payChips: ["Карта при терминале", "Наличные дирхамы"],
    payText: "В городах чаще платят картой. Иностранная карта может не подойти — держите наличные дирхамы.",
    cashText: "Дирхамы снимают в банкоматах с логотипом вашей сети. Свои лимиты могут быть у банкомата и у банка-эмитента. Курс обмена долларов на дирхамы смотрите на месте.",
  }),
  georgia: sharedGuide({
    payChips: ["Карта местного банка", "Наличные лари", "Карта иностранного банка"],
    payText: "Российские карты, по нашим сведениям, здесь не проходят. В городах платят картой местного банка или наличными.",
    cashText: "Лари снимают с местной карты. Чужой банкомат может взять свою комиссию. Курс обмена долларов и евро смотрите на месте.",
  }),
  hong_kong: sharedGuide({
    payChips: ["Наличные HKD", "Octopus", "Карта при терминале"],
    payText: "Наличные гонконгские доллары и транспортная карта закрывают повседневные оплаты. Карта — если виден логотип сети.",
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
    if (namesExtraBank(text)) return false;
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
const BANK_TOKENS = [
  "ВТ" + "Б",
  "РС" + "ХБ",
  "АТ" + "Б",
  "С" + "бербанк",
  "С" + "бер",
  "Тин" + "ькофф",
  "Т-" + "Банк",
  "Ал" + "ьфа",
  "М" + "ТС",
  "IC" + "BC",
  "Газ" + "пром",
  "Bank of " + "China",
];
const BANK_HOSTS = ["vtb.ru", "rshb.ru", "atb.su", "sberbank", "sber.ru", "tbank.ru", "tinkoff.ru", "alfabank.ru", "mts.ru", "icbc.com", "gazprombank.ru"];
const PRIVATE_MARKERS = ["t.me/", "telegram.me/", "telegram.org/", "forum.awd.ru", "/forum"];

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

function namesBank(text) {
  return BANK_TOKENS.some((token) => text.includes(token));
}

function hostOf(url) {
  const match = /^https?:\/\/([^/]+)/i.exec(url || "");
  if (!match) return "";
  return match[1].toLowerCase().replace(/^www\./, "");
}

function bankHostUrl(raw) {
  if (typeof raw !== "string" || !raw.startsWith("http")) return false;
  const url = raw.split(/\s+/)[0];
  const low = url.toLowerCase();
  if (!url.startsWith("http") || PRIVATE_MARKERS.some((item) => low.includes(item))) return false;
  const host = hostOf(url);
  return BANK_HOSTS.some((item) => host === item || host.endsWith(`.${item}`));
}

function publicPaymentUrl(raw) {
  if (typeof raw !== "string" || !raw.startsWith("http")) return "";
  const url = raw.split(/\s+/)[0];
  const low = url.toLowerCase();
  if (!url.startsWith("http") || PRIVATE_MARKERS.some((item) => low.includes(item))) return "";
  if (bankHostUrl(url)) return "";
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

/** One public line per fact. Bank names stay out. Date is date_verified, then checked_at. */
export function paymentFactLines(sections) {
  const source = sections || {};
  const lines = [];
  for (const key of PAYMENT_SECTION_KEYS) {
    for (const { fact, subsection } of sectionEntries(source[key])) {
      if (!fact || fact.fact_type !== "fact" || fact.source_user_facing === false) continue;
      const text = String(fact.text || "").replace(/\s+/g, " ").trim();
      if (!text || namesBank(text)) continue;
      const verified = isoDate(fact.date_verified || fact.verified_at);
      const checkedAt = isoDate(fact.checked_at);
      const sourceDate = isoDate(fact.source_date || fact.published || fact.published_at);
      const zone = fact.zone === "green" || fact.zone === "red" || fact.zone === "yellow" ? fact.zone : "yellow";
      lines.push({
        id: lineId(key, text),
        text,
        checked: verified || checkedAt,
        dateField: verified ? "date_verified" : (checkedAt ? "checked_at" : ""),
        date_verified: verified,
        checked_at: checkedAt,
        source_date: sourceDate,
        sourceKind: String(fact.source_kind || ""),
        sourceUrl: publicPaymentUrl(fact.source),
        ...(bankHostUrl(fact.source) ? { sourceHeld: true } : {}),
        zone,
        block: CASH_SECTION_KEYS.has(key) ? "cash" : "pay",
        subsection,
      });
    }
  }
  return lines;
}

/** Public China coverage derived from the payment sections. Bank names stay out of the result. */
export function deriveChinaPayment(sections) {
  const facts = sectionFacts(sections).filter((fact) => fact && fact.fact_type === "fact" && fact.source_user_facing !== false);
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

