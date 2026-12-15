import { LIVE_TRANSPORT } from "./live_country_catalogs.js";

/** China transport facts for the Mini App.
 *  Public copy is derived from the checked source files. Personal data is not here.
 */

export const TRANSPORT_UNKNOWN = "пока не проверено";

/** Typical airport-to-city add-on in ₽, keyed by an existing airport-taxi fact.
 *  A city with no key stays «мало данных» and is not added to the sum.
 *  Shanghai, Beijing and Tbilisi have no city total here: their taxi lines are a gap or a meter without a trip price.
 */
export const AIRPORT_CITY_ADDON = {
  "airport:turkey|IST/SAW|taxi": { min: 1500, max: 4500, places: ["стамбул"] },
  "airport:uae|DXB/DWC|taxi": { min: 1500, max: 4000, places: ["дубай"] },
  "airport:thailand|BKK|taxi": { min: 500, max: 1800, places: ["бангкок"] },
  "airport:thailand|DMK|taxi": { min: 500, max: 1800, places: ["бангкок"] },
  "airport:hong_kong|HKG|taxi": { min: 700, max: 2200, places: ["гонконг"] },
};

const BLOCKED = ["OA" + "G", "CA" + "AC"];
const PRIVATE_MARKERS = ["t.me/", "telegram.me/", "telegram.org/", "forum.awd.ru", "/forum"];
const RIDE_CONFIRMED = "подтверждено";
const OFFICIAL_RIDE_HOSTS = {
  Uber: ["uber.com"],
  DiDi: ["didiglobal.com", "didi.cn", "xiaojukeji.com"],
  Amap: ["amap.com"],
  "AMap Global": ["itunes.apple.com", "apps.apple.com", "amap.com"],
  "Welcome Pickups": ["welcomepickups.com"],
  Bolt: ["bolt.eu"],
  Grab: ["grab.com"],
  Careem: ["careem.com"],
  BiTaksi: ["bitaksi.com"],
  Yango: ["yango.com"],
};
const DRIVE_IDS = ["pvg_sha_drive_shorter", "pvg_sha_drive_middle", "pvg_sha_drive_longer"];
const VALUE_IDS = ["pvg_sha_link_minutes", "pvg_sha_fare_cny", "pvg_sha_interval", "ceair_pvg_sha_minutes"];
const UNKNOWN_IDS = ["pvg_sha_mct", "city_transfer_china", "pvg_taxi_fare", "sha_taxi_fare"];
const STATEMENT_IDS = ["pvg_sha_google_transit"];
const DEFAULT_UNITS = {
  minutes: ["минута", "минуты", "минут"],
  cny: ["юань", "юаня", "юаней"],
};
const DRIVE_FORMULA = {
  summary: "На машине, {direction}: {slots}.",
  slotLabel: "{label}: {duration}",
  slotSingle: "{value} {unit_label}",
  noRange: " Карта даёт одну цифру на вариант, без диапазона по пробкам.",
  joiner: ", ",
  direction: "PVG → SHA",
};

function blocked(value) {
  const text = String(value || "").toUpperCase();
  return BLOCKED.some((token) => text.includes(token));
}

function cleanText(value) {
  const text = String(value || "").trim();
  if (!text || blocked(text)) return "";
  return text;
}

function asFact(value) {
  const text = cleanText(value);
  if (!text || /похоже|гипотез/i.test(text)) return "";
  return text;
}

export function ruPlural(value, forms) {
  const n = Math.abs(Number(value) || 0);
  const mod100 = n % 100;
  const mod10 = n % 10;
  if (mod100 > 10 && mod100 < 20) return forms[2];
  if (mod10 > 1 && mod10 < 5) return forms[1];
  if (mod10 === 1) return forms[0];
  return forms[2];
}

export function samplesLabel(count) {
  const n = Math.abs(Number(count) || 0);
  if (!n) return "";
  const mod100 = n % 100;
  const mod10 = n % 10;
  const word = mod10 === 1 && mod100 !== 11 ? "замеру" : "замерам";
  return `по ${n} ${word}`;
}

function unitWord(value, unit, units) {
  const forms = units[unit];
  if (!forms || !Number.isInteger(value)) return "";
  return ruPlural(value, forms);
}

function hostOf(url) {
  const match = /^https?:\/\/([^/]+)/i.exec(url || "");
  if (!match) return "";
  return match[1].toLowerCase().replace(/^www\./, "");
}

function publicUrl(raw) {
  if (typeof raw !== "string" || !raw.startsWith("http") || blocked(raw)) return "";
  const url = raw.split(/\s+/)[0];
  const low = url.toLowerCase();
  if (!url.startsWith("http") || blocked(url)) return "";
  if (PRIVATE_MARKERS.some((item) => low.includes(item))) return "";
  return url;
}

function sourceLabel(url, sourceKind) {
  const kind = String(sourceKind || "").toLowerCase();
  if (!url) {
    if (
      kind === "user_screenshot"
      || kind === "map_estimate"
      || kind === "owner"
      || kind === "own_measurement"
      || kind === "owner_measurement"
    ) return "свой замер";
    return TRANSPORT_UNKNOWN;
  }
  const host = hostOf(url);
  if (host === "google.com" || host.endsWith(".google.com")) return "Google Maps";
  return host || TRANSPORT_UNKNOWN;
}

function explicitRisk(text, official) {
  if (official) return false;
  const low = String(text || "").toLowerCase();
  return ["закрывается", "закрыт", "закрытие"].some((token) => low.includes(token));
}

function zoneForSource(sourceKind, text) {
  const kind = String(sourceKind || "").toLowerCase();
  const official = kind === "official";
  if (explicitRisk(text, official)) return "red";
  if (official) return "green";
  return "yellow";
}

function metroFacts(sections) {
  const rows = (((sections || {})["6_transport"] || {}).facts) || [];
  const facts = [];
  for (const fact of rows) {
    if (!fact || fact.fact_type !== "fact" || fact.source_user_facing === false) continue;
    const text = cleanText(fact.text);
    if (!text) continue;
    const sourceKind = String(fact.source_kind || fact.source_type || "");
    const sourceUrl = publicUrl(fact.source);
    facts.push({
      id: "china-metro",
      text,
      checked: String(fact.checked_at || "").slice(0, 10),
      sourceUrl,
      sourceLabel: sourceLabel(sourceUrl, sourceKind),
      sourceKind,
      zone: zoneForSource(sourceKind, text),
      samples: 0,
      topic: "metro",
    });
  }
  return facts;
}

function rideOfficial(service, url) {
  const host = hostOf(url);
  const allowed = OFFICIAL_RIDE_HOSTS[service] || [];
  return allowed.some((item) => host === item || host.endsWith(`.${item}`));
}

function rideZone(status, official) {
  if (status === RIDE_CONFIRMED && official) return "green";
  return "yellow";
}

function touchesChina(row) {
  const country = String((row && row.country) || "");
  if (country === "CN") return true;
  return country.split("/").includes("CN");
}

function rideKey(service) {
  return `ride_${String(service || "").trim().toLowerCase().replace(/\s+/g, "_")}`;
}

/** Mainland cities named in a ride row. Hong Kong and Macau are not mainland cities. */
function mainlandCitySlugs(value) {
  const names = {
    beijing: "beijing",
    shanghai: "shanghai",
    guangzhou: "guangzhou",
  };
  const slugs = [];
  for (const part of String(value || "").split(/[/,]/)) {
    const slug = names[part.trim().toLowerCase()];
    if (slug && !slugs.includes(slug)) slugs.push(slug);
  }
  return slugs;
}

/** A country-list sentence stays one mainland rule. A row that names cities is one city fact per named city. */
function ridePlans(row) {
  const availability = String((row && row.availability) || "");
  if (/китая нет|нет в списке стран/i.test(availability)) {
    return [{ scope: "region", region: "mainland", city: "" }];
  }
  const slugs = mainlandCitySlugs(row && row.city);
  if (!slugs.length) return [{ scope: "region", region: "mainland", city: "" }];
  return slugs.map((city) => ({ scope: "city", region: "", city }));
}

function rideFacts(rows) {
  const facts = [];
  for (const row of rows || []) {
    if (!row || !touchesChina(row)) continue;
    const sourceUrl = publicUrl(row.source_url);
    const availability = asFact(row.availability);
    const pricing = asFact(row.pricing);
    if (!availability && !pricing && !sourceUrl) continue;
    const official = rideOfficial(row.service, sourceUrl) && row.status === RIDE_CONFIRMED;
    const sourceKind = official ? "official" : String(row.source_kind || "").trim().toLowerCase();
    const interfaceLang = cleanText(row.interface_lang);
    const airport = cleanText(row.airport);
    const text = availability || pricing || interfaceLang || String(row.service || "");
    const plans = ridePlans(row);
    for (const plan of plans) {
      const id = plans.length === 1
        ? `ride:${row.service}|${row.country}|${row.city || ""}`
        : `ride:${row.service}|${row.country}|${plan.city}`;
      facts.push({
        id,
        service: row.service,
        category: row.category || "",
        country: "china",
        scope: plan.scope,
        region: plan.scope === "region" ? plan.region : "",
        city: plan.scope === "city" ? plan.city : "",
        key: rideKey(row.service),
        block: "source",
        text,
        checked: String(row.check_date || "").slice(0, 10),
        sourceUrl,
        sourceKind,
        sourceLabel: sourceLabel(sourceUrl, sourceKind),
        zone: rideZone(row.status, official),
        availability,
        pricing,
        interfaceLang,
        airport,
        samples: 0,
        topic: "ride",
      });
    }
  }
  return facts;
}

/** Airport pickup tariffs name one city. A zone that names two cities is left unscoped. */
function tariffCity(zone) {
  const low = String(zone || "").toLowerCase();
  const shanghai = /hongqiao|shanghai|\bpvg\b|\bsha\b/.test(low);
  const beijing = /beijing|\bpek\b|\bpkx\b|daxing/.test(low);
  const guangzhou = /guangzhou|\bcan\b/.test(low);
  const hits = [shanghai && "shanghai", beijing && "beijing", guangzhou && "guangzhou"].filter(Boolean);
  return hits.length === 1 ? hits[0] : "";
}

function tariffFacts(rows) {
  const facts = [];
  for (const row of rows || []) {
    if (!row || row.country !== "CN") continue;
    const sourceKind = String(row.source || "");
    const lines = Object.entries(row.tariffs || {}).map(([name, item]) => {
      const line = {
        name,
        minFare: item.min_fare,
        perKm: item.per_km && item.per_km.normal,
      };
      if (item.base && item.base.normal != null) line.base = item.base.normal;
      return line;
    });
    const city = tariffCity(row.zone);
    facts.push({
      id: `tariff:${row.country}|${row.service}|${row.zone}`,
      service: row.service,
      place: row.zone,
      country: "china",
      scope: city ? "city" : "",
      region: "",
      city,
      key: city ? "airport_pickup_tariff" : "",
      block: "cost",
      text: String(row.zone || row.service || ""),
      currency: row.currency,
      checked: String(row.captured || "").slice(0, 10),
      sourceKind,
      sourceUrl: "",
      sourceLabel: sourceLabel("", sourceKind),
      zone: zoneForSource(sourceKind, row.note),
      note: cleanText(row.note),
      lines,
      samples: 0,
      topic: "taxi",
    });
  }
  return facts;
}

function airportFacts(rows) {
  const facts = [];
  for (const row of rows || []) {
    if (!row || row.country !== "china") continue;
    const text = cleanText(row.text);
    if (!text || row.status === "gap") continue;
    const sourceKind = String(row.source_type || "").toLowerCase() === "official" ? "official" : String(row.source_type || "");
    const official = sourceKind === "official" && row.status === "confirmed";
    const sourceUrl = publicUrl(row.source);
    facts.push({
      id: `airport:${row.country}|${row.airport}|${row.topic}`,
      airport: row.airport,
      topic: row.topic,
      text,
      checked: String(row.checked_at || "").slice(0, 10),
      sourceUrl,
      sourceLabel: sourceLabel(sourceUrl, sourceKind),
      sourceKind,
      zone: official && !explicitRisk(text, true) ? "green" : zoneForSource(sourceKind, text),
      samples: 0,
    });
  }
  return facts;
}

function fillTemplate(item, units) {
  const value = item.value;
  return String(item.template || "")
    .replaceAll("{value}", String(value))
    .replaceAll("{unit_label}", unitWord(value, item.unit, units))
    .replaceAll("{slot_label}", item.slot_label || "");
}

function transferFacts(measurements, units) {
  const source = measurements || {};
  const facts = [];
  for (const id of VALUE_IDS) {
    const item = source[id];
    if (!item || item.gap || item.source_user_facing === false) continue;
    const text = cleanText(fillTemplate(item, units));
    if (!text) continue;
    const sourceKind = String(item.source_kind || "");
    const sourceUrl = publicUrl(item.source);
    facts.push({
      id,
      text,
      checked: String(item.source_date || "").slice(0, 10),
      sourceUrl,
      sourceLabel: sourceLabel(sourceUrl, sourceKind),
      sourceKind,
      zone: zoneForSource(sourceKind, text),
      samples: 0,
      topic: item.transfer_topic || "",
      measure: item.transfer_measure || "",
      direction: "PVG→SHA",
    });
  }
  const drives = DRIVE_IDS.map((id) => source[id]).filter((item) => item && !item.gap && item.source_user_facing !== false);
  if (drives.length === DRIVE_IDS.length) {
    const phrases = drives.map((item) => {
      const duration = DRIVE_FORMULA.slotSingle
        .replaceAll("{value}", String(item.value))
        .replaceAll("{unit_label}", unitWord(item.value, item.unit, units));
      return DRIVE_FORMULA.slotLabel
        .replaceAll("{label}", item.slot_label || "")
        .replaceAll("{duration}", duration);
    });
    const text = cleanText(
      DRIVE_FORMULA.summary
        .replaceAll("{direction}", DRIVE_FORMULA.direction)
        .replaceAll("{slots}", phrases.join(DRIVE_FORMULA.joiner))
        .trimEnd() + DRIVE_FORMULA.noRange,
    );
    const sourceUrl = publicUrl(drives[0].source);
    const dates = drives.map((item) => String(item.source_date || "").slice(0, 10)).filter(Boolean).sort();
    if (text) {
      facts.push({
        id: "pvg_sha_driving",
        text,
        checked: dates[0] || "",
        sourceUrl,
        sourceLabel: sourceLabel(sourceUrl, "map_estimate"),
        sourceKind: "map_estimate",
        zone: "yellow",
        samples: drives.length,
        topic: "airport_pair",
        measure: "travel_time",
        direction: "PVG→SHA",
      });
    }
  }
  for (const id of STATEMENT_IDS) {
    const item = source[id];
    if (!item || item.gap || item.source_user_facing === false) continue;
    const text = cleanText(fillTemplate(item, units));
    if (!text) continue;
    const recordedKind = String(item.source_kind || "").toLowerCase();
    const sourceKind = recordedKind === "map_estimate" || recordedKind === "own_measurement" || recordedKind === "owner_measurement" || recordedKind === "owner" || recordedKind === "user_screenshot"
      ? "own_measurement"
      : recordedKind;
    const sourceUrl = publicUrl(item.source);
    facts.push({
      id,
      text,
      checked: String(item.source_date || "").slice(0, 10),
      sourceUrl,
      sourceLabel: sourceLabel(sourceUrl, sourceKind),
      sourceKind,
      zone: zoneForSource(sourceKind, text),
      samples: 0,
      topic: item.transfer_topic || "",
      measure: item.transfer_measure || "",
      direction: "PVG→SHA",
    });
  }
  const unknown = UNKNOWN_IDS.filter((id) => source[id] && source[id].gap).map((id) => ({
    id,
    unknown: true,
    topic: source[id].transfer_topic || "",
    measure: source[id].transfer_measure || "",
  }));
  return { facts, unknown };
}

function cardFact(row) {
  return {
    id: row.id,
    city: row.city,
    block: row.block,
    text: row.text,
    checked: "2026-12-01",
    sourceUrl: row.sourceUrl,
    sourceLabel: row.sourceLabel,
    sourceKind: "official",
    source_type: "official",
    source_date: row.sourceDate || "",
    zone: "green",
    samples: 0,
    topic: row.topic,
    sourceCaption: row.sourceCaption || "",
    sourceNote: row.sourceNote || "",
  };
}

/** Transport-card lines checked 2026-12-01. `catalog` stays in the data and off the screen. */
const CARD_FACTS = [
  cardFact({
    id: "sha_sptc_what",
    city: "shanghai",
    block: "summary",
    topic: "physical_card",
    sourceUrl: "https://english.shanghai.gov.cn/en-Individuals-Transportation-PublicTransport/20260813/f257d5c373db4da3a8bde717b9f46b27.html",
    sourceLabel: "english.shanghai.gov.cn",
    sourceDate: "2026-06-29",
    text: "Карта с балансом, QR в приложениях или своя бесконтактная карта на турникете. Виртуальную карту можно добавить на поддерживаемый телефон или часы.",
  }),
  cardFact({
    id: "sha_tap_to_ride",
    city: "shanghai",
    block: "pay",
    topic: "foreigner_payment",
    sourceUrl: "https://english.shanghai.gov.cn/en-Individuals-Transportation-PublicTransport/20260813/f257d5c373db4da3a8bde717b9f46b27.html",
    sourceLabel: "english.shanghai.gov.cn",
    sourceDate: "2026-06-29",
    sourceCaption: "english.shanghai.gov.cn · оплата в метро, код Suishenma, скидки (текст обновлён 29.06.2026)",
    text: "В метро Шанхая можно прикладывать подходящую бесконтактную карту сетей UnionPay, Visa, Mastercard, American Express или JCB, а также подходящий аппаратный кошелёк e-CNY (Tap to Ride). Принимается и Shanghai Public Transportation Card.",
  }),
  cardFact({
    id: "sha_qr_channels",
    city: "shanghai",
    block: "pay",
    topic: "qr_channels",
    sourceUrl: "https://jtw.sh.gov.cn/zsk/20240424/f502895cea0f46bea5975842cfbfac16.html",
    sourceLabel: "jtw.sh.gov.cn",
    sourceDate: "2024-04-24",
    sourceCaption: "jtw.sh.gov.cn · транспортный QR (24.04.2024)",
    text: "Транспортный QR Шанхая открывается в мини-программе WeChat, в приложении «上海交通卡» и в Alipay; на метро также есть сервис Shanghai Metro в Alipay или WeChat и приложение Metro Daduhui.",
  }),
  cardFact({
    id: "sha_wechat_qr_requires_bound_phone",
    city: "shanghai",
    block: "pay",
    topic: "qr_channels",
    sourceUrl: "https://jtw.sh.gov.cn/zsk/20240424/f502895cea0f46bea5975842cfbfac16.html",
    sourceLabel: "jtw.sh.gov.cn",
    sourceDate: "2024-04-24",
    sourceCaption: "jtw.sh.gov.cn · транспортный QR (24.04.2024)",
    text: "Чтобы открыть шанхайский транспортный QR в WeChat, нужно авторизовать привязанный к WeChat номер телефона. Официально не сказано, что это должен быть именно китайский номер, и не сказано, что код открывается без номера.",
  }),
  cardFact({
    id: "sha_sptc_deposit_refund",
    city: "shanghai",
    block: "deposit",
    topic: "deposit_refund",
    sourceUrl: "https://jtw.sh.gov.cn/zsk/20220713/ddbe6ac2716b42c9970a638def68a92b.html",
    sourceLabel: "jtw.sh.gov.cn",
    sourceDate: "2022-07-13",
    sourceCaption: "jtw.sh.gov.cn · залог и действие обычной карты (текст от 13.07.2022)",
    text: "Обычная карта 上海公共交通卡（交通联合版）: залог за карту 20 юаней, залог возвращаемый. Памятная карта: залог не возвращается.",
  }),
  cardFact({
    id: "sha_buy_topup_cvm_stations",
    city: "shanghai",
    block: "buy",
    topic: "buy_topup",
    sourceUrl: "https://jtw.sh.gov.cn/zsk/20240424/534490a05ec34603b966d889b7d5e35d.html",
    sourceLabel: "jtw.sh.gov.cn",
    sourceDate: "2024-04-24",
    sourceCaption: "jtw.sh.gov.cn · покупка и пополнение (24.04.2024)",
    sourceNote: "jtw.sh.gov.cn · адреса стоек и часы (24.04.2024): в том числе центры на Цзюцзян лу, 609 и Луцзябан лу, 1298. Часы стоек указаны на странице комиссии.",
    text: "Купить или пополнить карту иностранной картой платёжной сети можно в автоматах CVM на станциях метро Шанхая и в официальных сервисных стойках, в том числе в аэропорту Хунцяо T2 и на хабе Хунцяо.",
  }),
  cardFact({
    id: "sha_sptc_modes_2022",
    city: "shanghai",
    block: "coverage",
    topic: "accepted_modes",
    sourceUrl: "https://jtw.sh.gov.cn/zsk/20220713/ddbe6ac2716b42c9970a638def68a92b.html",
    sourceLabel: "jtw.sh.gov.cn",
    sourceDate: "2022-07-13",
    sourceCaption: "jtw.sh.gov.cn · залог и действие обычной карты (текст от 13.07.2022)",
    text: "Обычная карта: городские автобусы (кроме туристических линий), метро и магнитоплан, такси, паромы, Цзиньшаньская железная дорога.",
  }),
  cardFact({
    id: "sha_suishenma_modes",
    city: "shanghai",
    block: "coverage",
    topic: "accepted_modes",
    sourceUrl: "https://english.shanghai.gov.cn/en-Individuals-Transportation-PublicTransport/20260813/f257d5c373db4da3a8bde717b9f46b27.html",
    sourceLabel: "english.shanghai.gov.cn",
    sourceDate: "2026-06-29",
    sourceCaption: "english.shanghai.gov.cn · оплата в метро, код Suishenma, скидки (текст обновлён 29.06.2026)",
    text: "Код Suishenma (через 12306) — это не пластиковая карта. Он действует в метро, на автобусах, на линии Airport Link, на магнитоплане и на паромах; на Цзиньшаньской железной дороге — нет.",
  }),
  cardFact({
    id: "sha_discount_transfer",
    city: "shanghai",
    block: "discount",
    topic: "discount",
    sourceUrl: "https://english.shanghai.gov.cn/en-Individuals-Transportation-PublicTransport/20260813/f257d5c373db4da3a8bde717b9f46b27.html",
    sourceLabel: "english.shanghai.gov.cn",
    sourceDate: "2026-06-29",
    sourceCaption: "english.shanghai.gov.cn · оплата в метро, код Suishenma, скидки (текст обновлён 29.06.2026)",
    text: "Если той же Shanghai Public Transportation Card или тем же подходящим транспортным QR сначала оплатить автобус, а в течение 120 минут войти в метро, официально дают скидку 1 юань.",
  }),
  cardFact({
    id: "sha_discount_metro_monthly",
    city: "shanghai",
    block: "discount",
    topic: "discount",
    sourceUrl: "https://english.shanghai.gov.cn/en-Individuals-Transportation-PublicTransport/20260813/f257d5c373db4da3a8bde717b9f46b27.html",
    sourceLabel: "english.shanghai.gov.cn",
    sourceDate: "2026-06-29",
    sourceCaption: "english.shanghai.gov.cn · оплата в метро, код Suishenma, скидки (текст обновлён 29.06.2026)",
    text: "По Shanghai Public Transportation Card или подходящему транспортному QR после расходов в метро свыше 70 юаней в том же календарном месяце официально действует скидка 10%.",
  }),
  cardFact({
    id: "sha_virtual_card_refund_rules",
    city: "shanghai",
    block: "source",
    topic: "deposit_refund",
    sourceUrl: "https://jtw.sh.gov.cn/zsk/20250207/1bb7461ee21f403aa85d3cab27072f4a.html",
    sourceLabel: "jtw.sh.gov.cn",
    sourceDate: "2025-02-07",
    text: "jtw.sh.gov.cn · виртуальная карта в приложении «上海交通卡» (07.02.2025): оформить возврат можно через 30 дней после открытия; если остаток 100 юаней и выше, при выводе удерживают комиссию 5%. Срок действия виртуальной и обычной карты — 5 лет; потолок баланса — 1000 юаней.",
  }),
  cardFact({
    id: "sha_buy_physical_lujiazui_longyang",
    city: "shanghai",
    block: "source",
    topic: "buy_topup",
    sourceUrl: "https://jtw.sh.gov.cn/zrxxalfk/20260929/ca97760306da4c4a9ad2a31ed95497e1.html",
    sourceLabel: "jtw.sh.gov.cn",
    sourceDate: "2026-09-29",
    text: "jtw.sh.gov.cn · пластиковую карту можно купить на сервисных стойках станций Луцзяцзуй и Лунъян лу (линия 2, у выходов 2; ответ от 29.09.2026).",
  }),
  cardFact({
    id: "sha_daduhui_international_cards",
    city: "shanghai",
    block: "source",
    topic: "foreigner_payment",
    sourceUrl: "https://english.shanghai.gov.cn/en-Individuals-Transportation-PublicTransport/20260813/f257d5c373db4da3a8bde717b9f46b27.html",
    sourceLabel: "english.shanghai.gov.cn",
    sourceDate: "2026-06-29",
    text: "english.shanghai.gov.cn · в приложении Metro Daduhui держатели карт Mastercard или Diners Club могут включить оплату проезда в метро через пункт «International Cards» в канале WeChat Pay (текст обновлён 29.06.2026).",
  }),
  cardFact({
    id: "sha_foreign_card_on_qr_nfc_physical",
    city: "shanghai",
    block: "source",
    topic: "foreigner_payment",
    sourceUrl: "https://jtw.sh.gov.cn/zsk/20240424/534490a05ec34603b966d889b7d5e35d.html",
    sourceLabel: "jtw.sh.gov.cn",
    sourceDate: "2024-04-24",
    text: "jtw.sh.gov.cn · к оплате иностранной картой платёжной сети относятся транспортный QR, NFC-карта в телефоне и обычная пластиковая транспортная карта через привязку в Alipay или WeChat (24.04.2024).",
  }),
  cardFact({
    id: "sha_foreign_users_same_discounts",
    city: "shanghai",
    block: "source",
    topic: "discount",
    sourceUrl: "https://english.shanghai.gov.cn/en-Individuals-Transportation-PublicTransport/20260813/f257d5c373db4da3a8bde717b9f46b27.html",
    sourceLabel: "english.shanghai.gov.cn",
    sourceDate: "2026-06-29",
    text: "english.shanghai.gov.cn · иностранные пользователи единого транспортного кода официально получают те же скидки, что и местные жители (текст обновлён 29.06.2026).",
  }),
  cardFact({
    id: "sha_shanghai_pass_exists",
    city: "shanghai",
    block: "catalog",
    topic: "tourist_pass",
    sourceUrl: "https://english.shanghai.gov.cn/en-Individuals-Transportation-PublicTransport/20260813/f257d5c373db4da3a8bde717b9f46b27.html",
    sourceLabel: "english.shanghai.gov.cn",
    sourceDate: "2026-06-29",
    text: "Для приезжих официально упомянут Shanghai Pass (метро, автобусы, такси, паромы и часть площадок) и отдельный трёхдневный билет Shanghai Pass для тех, кто едет по 240-часовому безвизовому транзиту, с безлимитным общественным транспортом на три дня. Цену этих продуктов официальная страница не указывает.",
  }),
  cardFact({
    id: "bj_card_summary",
    city: "beijing",
    block: "summary",
    topic: "summary",
    sourceUrl: "https://english.beijing.gov.cn/specials/transportationcard/index.html",
    sourceLabel: "english.beijing.gov.cn",
    text: "Для приезжих — карта BEIJING PASS, бесплатный код в Alipay или своя бесконтактная карта на турникете.",
  }),
  cardFact({
    id: "bj_tap_to_ride",
    city: "beijing",
    block: "pay",
    topic: "foreigner_payment",
    sourceUrl: "https://english.beijing.gov.cn/travellinginbeijing/transportation/beijingsubway/202512/t20251229_4374803.html",
    sourceLabel: "english.beijing.gov.cn",
    sourceCaption: "english.beijing.gov.cn · Tap to Ride",
    text: "Свою карту можно приложить на турникете (Tap to Ride): UnionPay QuickPass, выпущенная в Китае или за рубежом, либо зарубежная Mastercard или Visa — в том числе с телефона или часов. Так действует на всех 27 линиях метро, включая две аэропортные, линию Сицзяо и Yizhuang T1, и на пригородной S2.",
  }),
  cardFact({
    id: "bj_alipay_metro_qr",
    city: "beijing",
    block: "pay",
    topic: "qr_channels",
    sourceUrl: "https://english.beijing.gov.cn/specials/transportationcard/index.html",
    sourceLabel: "english.beijing.gov.cn",
    sourceCaption: "english.beijing.gov.cn · BEIJING PASS, покупка и код в Alipay",
    text: "Бесплатный метро-код в Alipay: пройдите проверку данных, привяжите способ оплаты, на главной откройте Transport → Metro → Get now, согласитесь с условиями и задайте платёжный пароль.",
  }),
  cardFact({
    id: "bj_nfc_virtual_unavailable",
    city: "beijing",
    block: "pay",
    topic: "qr_channels",
    sourceUrl: "https://english.beijing.gov.cn/12345hotline/faqs/all/202611/t20261125_4957945.html",
    sourceLabel: "english.beijing.gov.cn",
    sourceDate: "2026-11-25",
    sourceCaption: "english.beijing.gov.cn · действие PASS и недоступность NFC (25.11.2026)",
    text: "NFC-виртуальные карты для иностранных посетителей сейчас недоступны.",
  }),
  cardFact({
    id: "bj_beijing_pass_price",
    city: "beijing",
    block: "deposit",
    topic: "deposit_refund",
    sourceUrl: "https://english.beijing.gov.cn/specials/transportationcard/index.html",
    sourceLabel: "english.beijing.gov.cn",
    sourceCaption: "english.beijing.gov.cn · BEIJING PASS, покупка и код в Alipay",
    text: "BEIJING PASS для иностранцев: карта стоит 20 юаней, стоимость самой карты не возвращают. Нужен паспорт. Карту нельзя заявить как потерянную; при утрате остаток не возвращают.",
  }),
  cardFact({
    id: "bj_yikatong_deposit",
    city: "beijing",
    block: "deposit",
    topic: "deposit_refund",
    sourceUrl: "https://english.beijing.gov.cn/livinginbeijing/transportation/202005/t20200513_1895860.html",
    sourceLabel: "english.beijing.gov.cn",
    sourceDate: "2023-04-11",
    sourceCaption: "english.beijing.gov.cn · обычная Yikatong (текст от 11.04.2023)",
    text: "Обычная депозитная карта Yikatong (市政交通一卡通): залог 20 юаней, первое пополнение — не меньше 20 юаней.",
  }),
  cardFact({
    id: "bj_beijing_pass_buy_topup",
    city: "beijing",
    block: "buy",
    topic: "buy_topup",
    sourceUrl: "https://english.beijing.gov.cn/specials/transportationcard/index.html",
    sourceLabel: "english.beijing.gov.cn",
    sourceCaption: "english.beijing.gov.cn · BEIJING PASS, покупка и код в Alipay",
    text: "BEIJING PASS покупают в указанных автоматах и окнах, в том числе в аэропортах, по паспорту. Пополнить — в окнах и автоматах метро, в магазинах Yikatong, в аэропортах или через приложение SilkPass на телефоне с NFC. В окне сумма кратна 10 юаням, баланс не больше 1000 юаней.",
  }),
  cardFact({
    id: "bj_pkx_beijing_pass_counter",
    city: "beijing",
    block: "buy",
    topic: "buy_topup",
    sourceUrl: "https://english.beijing.gov.cn/specials/beijingservice/pkx/trafficone/",
    sourceLabel: "english.beijing.gov.cn",
    sourceCaption: "english.beijing.gov.cn · стойка Beijing Service в Дасине",
    text: "В аэропорту Дасин карту можно купить в автоматах у стойки «Beijing Service». Дальше покупать или пополнять — в окнах и автоматах станций метро.",
  }),
  cardFact({
    id: "bj_yikatong_buy_topup",
    city: "beijing",
    block: "buy",
    topic: "buy_topup",
    sourceUrl: "https://english.beijing.gov.cn/livinginbeijing/transportation/202005/t20200513_1895860.html",
    sourceLabel: "english.beijing.gov.cn",
    sourceDate: "2023-04-11",
    sourceCaption: "english.beijing.gov.cn · обычная Yikatong (текст от 11.04.2023)",
    text: "Обычную Yikatong оформляют и пополняют в метро, на автобусных станциях, автовокзалах и в залах Yikatong. Ручное пополнение — кратно 10 юаням, баланс не больше 1000 юаней.",
  }),
  cardFact({
    id: "bj_beijing_pass_modes",
    city: "beijing",
    block: "coverage",
    topic: "accepted_modes",
    sourceUrl: "https://english.beijing.gov.cn/12345hotline/faqs/all/202611/t20261125_4957945.html",
    sourceLabel: "english.beijing.gov.cn",
    sourceDate: "2026-11-25",
    sourceCaption: "english.beijing.gov.cn · действие PASS и недоступность NFC (25.11.2026)",
    text: "BEIJING PASS: городские автобусы (кроме заказных и школьных), пригородные автобусы, городской рельсовый транспорт включая трамваи, пригородная линия S2.",
  }),
  cardFact({
    id: "bj_yikatong_modes",
    city: "beijing",
    block: "coverage",
    topic: "accepted_modes",
    sourceUrl: "https://english.beijing.gov.cn/livinginbeijing/transportation/202005/t20200513_1895860.html",
    sourceLabel: "english.beijing.gov.cn",
    sourceDate: "2023-04-11",
    sourceCaption: "english.beijing.gov.cn · обычная Yikatong (текст от 11.04.2023)",
    text: "Обычная Yikatong: общественный транспорт и метро Пекина.",
  }),
  cardFact({
    id: "bj_yikatong_discount_bus",
    city: "beijing",
    block: "discount",
    topic: "discount",
    sourceUrl: "https://www.beijing.gov.cn/fwcj/jiage/jtfw1/65c1e87611a82834a8639630.html",
    sourceLabel: "beijing.gov.cn",
    sourceCaption: "beijing.gov.cn · тарифы муниципальной карты",
    text: "По обычной муниципальной карте (一卡通) в городе автобус и троллейбус — со скидкой 50%, за городом — 20%.",
  }),
  cardFact({
    id: "bj_yikatong_discount_metro",
    city: "beijing",
    block: "discount",
    topic: "discount",
    sourceUrl: "https://www.beijing.gov.cn/fwcj/jiage/jtfw1/65c1e87611a82834a8639630.html",
    sourceLabel: "beijing.gov.cn",
    sourceCaption: "beijing.gov.cn · тарифы муниципальной карты",
    text: "В метро по этой карте в одном календарном месяце: после 100 юаней скидка 20%, после 150 — 50%, после 400 юаней скидка не действует.",
  }),
];

const SHANGHAI_PERMIT = "https://english.shanghai.gov.cn/en-Transportation/20241212/bd0bcbb71e234bf1807d808490a5fa4a.html";
const SHANGHAI_ONLINE = "https://english.shanghai.gov.cn/en-ServicesandGuides-OnlineServices/20260805/8e7c1fa3380f4e11bf5888494ec41396.html";
const BEIJING_IDP = "https://english.beijing.gov.cn/livinginbeijing/quickguideondrivinginbeijing/faq/202109/t20210906_2485909.html";
const BEIJING_GAIB = "https://jtgl.beijing.gov.cn/jgj/qaknowledge/325750668/325750918/325731300/325752872/index.html";
const BEIJING_DOCS = "https://english.beijing.gov.cn/specials/beijinginboundtour/faqs/202601/t20260119_4446163.html";
const BEIJING_FEE = "https://english.beijing.gov.cn/mostrequested/drivinglicense/list/202012/t20201210_2161614.html";
const GOV_PERMIT = "https://www.gov.cn/zhengce/2021-12/27/content_5712881.htm";
const HK_VISITOR = "https://www.td.gov.hk/en/public_services/licences_and_permits/driving_licences/how_to_apply_for_a_driving_licence/driving_in_hong_kong_for_overseas_driving_licence_/";

function rentalFact(row) {
  return {
    id: row.id,
    country: "china",
    scope: row.scope,
    region: row.scope === "region" ? row.region : "",
    city: row.scope === "city" ? row.city : "",
    key: row.key || "",
    block: row.block,
    text: row.text,
    checked: "2026-12-01",
    sourceUrl: row.sourceUrl,
    sourceLabel: row.sourceLabel,
    sourceKind: "official",
    source_type: "official",
    source_date: row.sourceDate || "",
    zone: "green",
    samples: 0,
    topic: row.topic || "",
  };
}

/** Checked 2026-12-01. Mainland rules are region facts; a city line never copies another city's fee. */
const RENTAL_FACTS = [
  rentalFact({
    id: "cn_idp_not_valid",
    scope: "region",
    region: "mainland",
    key: "licence_idp",
    block: "can_drive",
    topic: "licence",
    sourceUrl: BEIJING_IDP,
    sourceLabel: "english.beijing.gov.cn",
    text: "Международное водительское удостоверение нельзя использовать на дорогах материкового Китая и нельзя использовать, чтобы получить китайские права. Китай не участвует в Конвенции ООН о дорожном движении 1968 года.",
  }),
  rentalFact({
    id: "bj_idp_confirm",
    scope: "city",
    city: "beijing",
    block: "source",
    topic: "licence",
    sourceUrl: BEIJING_GAIB,
    sourceLabel: "jtgl.beijing.gov.cn",
    sourceDate: "2026-07-09",
    text: "jtgl.beijing.gov.cn · ГАИ Пекина подтверждает: международные права не действуют на материке и не обмениваются на китайские (09.07.2026).",
  }),
  rentalFact({
    id: "cn_need_temporary_permit",
    scope: "region",
    region: "mainland",
    key: "temporary_permit",
    block: "can_drive",
    topic: "licence",
    sourceUrl: GOV_PERMIT,
    sourceLabel: "gov.cn",
    sourceDate: "2021-12-27",
    text: "Чтобы временно сесть за руль, нужно получить временное китайское разрешение (临时机动车驾驶许可) в отделении ГАИ. Одних своих прав недостаточно.",
  }),
  rentalFact({
    id: "sha_carry_documents",
    scope: "region",
    region: "mainland",
    block: "can_drive",
    topic: "permit",
    sourceUrl: SHANGHAI_PERMIT,
    sourceLabel: "english.shanghai.gov.cn",
    sourceDate: "2026-11-02",
    text: "За рулём нужно иметь при себе это разрешение, иностранные права и их перевод на китайский. Если машина арендована — ещё договор аренды.",
  }),
  rentalFact({
    id: "sha_rental_vehicle_class",
    scope: "region",
    region: "mainland",
    block: "can_drive",
    topic: "licence",
    sourceUrl: SHANGHAI_PERMIT,
    sourceLabel: "english.shanghai.gov.cn",
    sourceDate: "2026-11-02",
    text: "Арендовать можно только легковой автомобиль (C1) или автомат (C2), в пределах категории своих прав.",
  }),
  rentalFact({
    id: "cn_permit_validity",
    scope: "region",
    region: "mainland",
    block: "how_to_get",
    topic: "permit",
    sourceUrl: GOV_PERMIT,
    sourceLabel: "gov.cn",
    sourceDate: "2021-12-27",
    text: "При пребывании до трёх месяцев — разрешение на три месяца. Если вы остаётесь дольше, срок можно продлить до одного года.",
  }),
  rentalFact({
    id: "sha_documents_process",
    scope: "city",
    city: "shanghai",
    block: "how_to_get",
    topic: "permit",
    sourceUrl: SHANGHAI_PERMIT,
    sourceLabel: "english.shanghai.gov.cn",
    sourceDate: "2026-11-02",
    text: "Нужны документы на въезд (например, паспорт) и иностранные права. Если права не на китайском, нужен перевод: через бюро или с помощью сотрудников отделения. В отделении фотографируют и принимают заявление. После обучения правилам дорожного движения разрешение выдают на месте.",
  }),
  rentalFact({
    id: "sha_online_preapplication",
    scope: "city",
    city: "shanghai",
    block: "how_to_get",
    topic: "permit",
    sourceUrl: SHANGHAI_ONLINE,
    sourceLabel: "english.shanghai.gov.cn",
    text: "Можно сначала подать предзаявку онлайн на платформе Управления дорожного движения Шанхая, пройти обучение в разделе «Online learning» и затем получить разрешение лично.",
  }),
  rentalFact({
    id: "sha_where",
    scope: "city",
    city: "shanghai",
    block: "where",
    topic: "where",
    sourceUrl: SHANGHAI_PERMIT,
    sourceLabel: "english.shanghai.gov.cn",
    sourceDate: "2026-11-02",
    text: "В Шанхае разрешение оформляют в отделениях Vehicle Management Office и на стойках в аэропортах Хунцяо и Пудун. Адреса и часы работы — в «Источниках».",
  }),
  rentalFact({
    id: "cn_min_age",
    scope: "region",
    region: "mainland",
    key: "min_age",
    block: "limits",
    topic: "limits",
    sourceUrl: SHANGHAI_PERMIT,
    sourceLabel: "english.shanghai.gov.cn",
    sourceDate: "2026-11-02",
    text: "Для разрешения на аренду легковушки или автомата нужно быть не моложе 18 лет.",
  }),
  rentalFact({
    id: "sha_age",
    scope: "city",
    city: "shanghai",
    key: "min_age",
    block: "limits",
    topic: "limits",
    sourceUrl: SHANGHAI_PERMIT,
    sourceLabel: "english.shanghai.gov.cn",
    sourceDate: "2026-11-02",
    text: "Для разрешения на аренду легковушки или автомата нужно быть не моложе 18 лет. С 70 лет в Шанхае сначала сдают тест в экзаменационном классе (можно бесплатно пять раз в течение года с первой попытки) и только потом подают заявление.",
  }),
  rentalFact({
    id: "bj_documents",
    scope: "city",
    city: "beijing",
    block: "how_to_get",
    topic: "permit",
    sourceUrl: BEIJING_DOCS,
    sourceLabel: "english.beijing.gov.cn",
    sourceDate: "2026-01-19",
    text: "Заявление в Пекине подают лично. Нужны: паспорт или другой въездной документ (при визе — ещё действующая виза или разрешение на пребывание; при безвизе достаточно паспорта, с которым въехали); иностранные права и перевод на китайский от бюро в Китае или нотариуса (учебные, временные и стажёрские права не принимают); две свежие цветные фотографии 1 дюйм на белом фоне, анфас, без головного убора, по пояс.",
  }),
  rentalFact({
    id: "bj_fee_time",
    scope: "city",
    city: "beijing",
    key: "permit_fee",
    block: "how_to_get",
    topic: "cost",
    sourceUrl: BEIJING_FEE,
    sourceLabel: "english.beijing.gov.cn",
    text: "Изготовление разрешения стоит 10 юаней за бланк. Заявление рассматривают в течение трёх рабочих дней после приёма документов.",
  }),
  rentalFact({
    id: "bj_where",
    scope: "city",
    city: "beijing",
    block: "where",
    topic: "where",
    sourceUrl: BEIJING_DOCS,
    sourceLabel: "english.beijing.gov.cn",
    sourceDate: "2026-01-19",
    text: "Оформить можно в службе ГАИ аэропорта Шоуду, в службе ГАИ аэропорта Дасин, в главном и районных отделениях Vehicle Management Office и в центре госуслуг Пекина. Соискатели 70 лет и старше подают документы в главном отделении.",
  }),
  rentalFact({
    id: "bj_age_70",
    scope: "city",
    city: "beijing",
    block: "limits",
    topic: "limits",
    sourceUrl: BEIJING_FEE,
    sourceLabel: "english.beijing.gov.cn",
    text: "С 70 лет заявление в Пекине принимают в главном отделении.",
  }),
  rentalFact({
    id: "hk_visitor_can_drive_on_home_or_idp",
    scope: "region",
    region: "mainland",
    block: "hk",
    topic: "hk_macau",
    sourceUrl: HK_VISITOR,
    sourceLabel: "td.gov.hk",
    text: "В Гонконге у посетителя другие правила: можно ехать по своим действующим правам или по международному удостоверению, если вы приехали не для проживания дольше 12 месяцев. Это не правила материкового Китая.",
  }),
];

/** Rebuild the China transport block from the source records. */
export function deriveTransportCatalog(input) {
  const units = { ...DEFAULT_UNITS, ...((input && input.units) || {}) };
  return {
    metro: metroFacts(input && input.sections),
    tariffs: tariffFacts(input && input.tariffs),
    rides: rideFacts(input && input.rides),
    airports: airportFacts(input && input.airports),
    transfers: transferFacts(input && input.measurements, units),
    cards: CARD_FACTS,
    rental: RENTAL_FACTS,
  };
}

const LIVE_ISO = {
  turkey: "TR",
  thailand: "TH",
  uae: "AE",
  georgia: "GE",
  hong_kong: "HK",
};

const LIVE_CITIES = {
  TR: { istanbul: "istanbul" },
  TH: { bangkok: "bangkok", phuket: "phuket" },
  AE: { dubai: "dubai", sharjah: "sharjah" },
  GE: { tbilisi: "tbilisi" },
  HK: { "hong kong": "hong_kong", hongkong: "hong_kong" },
};

const AIRPORT_CITY = {
  IST: "istanbul",
  SAW: "istanbul",
  BKK: "bangkok",
  DMK: "bangkok",
  HKT: "phuket",
  DXB: "dubai",
  DWC: "dubai",
  AUH: "abudhabi",
  TBS: "tbilisi",
  HKG: "hong_kong",
};

const GEORGIA_ENTRY = {
  id: "entry:georgia|insurance",
  airport: "—",
  topic: "entry",
  text: "С 01.01.2026 на весь срок пребывания нужна медицинская страховка от несчастных случаев, покрытие не менее 30 000 лари. Полис грузинской или иностранной компании, на бумаге или электронно, на грузинском или английском; пограничники вправе проверить (постановление правительства Грузии №602 от 26.12.2025).",
  checked: "2026-12-14",
  sourceUrl: "https://matsne.gov.ge/ka/document/view/6728816",
  sourceLabel: "matsne.gov.ge",
  sourceKind: "official",
  zone: "green",
  samples: 0,
};

function dropTicketPrices(text) {
  const money = "(?:TRY|THB|HKD|GEL|AED|USD|EUR)";
  return String(text || "")
    .replace(new RegExp(`(?:≈\\s*)?\\d+(?:[.,]\\d+)?(?:\\s*[–/\\-]\\s*\\d+(?:[.,]\\d+)?)+\\s*${money}\\b`, "gi"), "")
    .replace(new RegExp(`(?:≈\\s*)?\\d+(?:[.,]\\d+)?\\s*${money}\\b`, "gi"), "")
    .replace(/\(\s*разовый[^)]*\)/gi, "")
    .replace(/\(\s*\)/g, "")
    .replace(/\(\s+/g, "(")
    .replace(/\s+\)/g, ")")
    .replace(/\s+,/g, ",")
    .replace(/,\s*,/g, ",")
    .replace(/,\s*;/g, ";")
    .replace(/:\s*;/g, ":")
    .replace(/,\s*\(/g, " (")
    .replace(/\s+([.;])/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function liveFact(row) {
  const sourceUrl = publicUrl(row.source);
  const sourceKind = String(row.sourceKind || "");
  const text = String(row.text || "").replace(/\s+/g, " ").trim();
  return {
    id: row.id,
    text,
    checked: String(row.checked || "").slice(0, 10),
    sourceUrl,
    sourceLabel: sourceLabel(sourceUrl, sourceKind),
    sourceKind,
    zone: row.zone || zoneForSource(sourceKind, text),
    samples: 0,
    topic: row.topic || "",
    country: row.country || "",
    scope: row.scope || "",
    region: "",
    city: row.city || "",
    block: row.block || "",
    ...(row.unverifiedStamp ? { unverifiedStamp: true } : {}),
    ...(row.airport ? { airport: row.airport } : {}),
  };
}

function kindFromAirport(row) {
  const type = String(row.source_type || "").toLowerCase();
  if (type === "official") return "official";
  if (!row.source) return "";
  return "media";
}

function airportCity(code) {
  const parts = String(code || "").split("/");
  const cities = [];
  for (const part of parts) {
    const city = AIRPORT_CITY[part.trim().toUpperCase()];
    if (city && !cities.includes(city)) cities.push(city);
  }
  return cities.length === 1 ? cities[0] : "";
}

function sectionTransport(sections, slug) {
  const rows = (((sections || {})["6_transport"] || {}).facts) || [];
  const metro = [];
  const cards = [];
  for (const fact of rows) {
    if (!fact || fact.fact_type !== "fact" || fact.source_user_facing === false) continue;
    const raw = String(fact.text || "");
    const sourceKind = String(fact.source_kind || fact.source_type || "");
    const base = {
      source: fact.source,
      sourceKind,
      checked: fact.date_verified || fact.checked_at,
      zone: fact.zone === "green" || fact.zone === "red" || fact.zone === "yellow" ? fact.zone : "yellow",
      country: slug,
    };
    const plain = raw.replace(/\s+/g, " ").trim();
    const fare = dropTicketPrices(raw);
    const cardName = /octopus|nol|istanbulkart|hafilat/i.test(raw);
    const ride = /метро|автобус/i.test(raw);
    if (cardName) {
      cards.push(liveFact({
        ...base,
        id: `${slug}-card-${cards.length + 1}`,
        text: plain,
        topic: "physical_card",
        scope: "country",
        city: "",
        block: "summary",
      }));
    } else if (ride) {
      const where = /тбилиси/i.test(raw) ? "tbilisi" : "";
      const scoped = {
        ...base,
        text: fare,
        scope: where ? "city" : "country",
        city: where,
      };
      metro.push(liveFact({ ...scoped, id: `${slug}-metro-${metro.length + 1}`, topic: "metro" }));
      cards.push(liveFact({
        ...scoped,
        id: `${slug}-card-${cards.length + 1}`,
        topic: "physical_card",
        block: "summary",
      }));
    }
  }
  return { metro, cards };
}

function liveRidePlans(row, iso) {
  const availability = String((row && row.availability) || "");
  if (/нет в списке стран/i.test(availability) || /в списке стран/i.test(availability)) {
    return [{ scope: "country", city: "" }];
  }
  const map = LIVE_CITIES[iso] || {};
  const slugs = [];
  for (const part of String((row && row.city) || "").split(/[/,]/)) {
    const slug = map[part.trim().toLowerCase()];
    if (slug && !slugs.includes(slug)) slugs.push(slug);
  }
  if (!slugs.length) return [{ scope: "country", city: "" }];
  return slugs.map((city) => ({ scope: "city", city }));
}

function liveRides(rows, slug) {
  const iso = LIVE_ISO[slug];
  const facts = [];
  for (const row of rows || []) {
    if (!row || row.country === "*") continue;
    const isos = String(row.country || "").split("/");
    if (!isos.includes(iso)) continue;
    const sourceUrl = publicUrl(row.source_url);
    const availability = asFact(row.availability);
    const pricing = asFact(row.pricing);
    if (!availability && !pricing && !sourceUrl) continue;
    const official = rideOfficial(row.service, sourceUrl) && row.status === RIDE_CONFIRMED;
    const sourceKind = official
      ? "official"
      : (String(row.source_kind || "").trim().toLowerCase() || (sourceUrl ? "media" : "media"));
    const interfaceLang = cleanText(row.interface_lang);
    const airport = cleanText(row.airport);
    const text = availability || pricing || interfaceLang || String(row.service || "");
    const plans = liveRidePlans(row, iso);
    for (const plan of plans) {
      const id = plans.length === 1
        ? `ride:${row.service}|${iso}|${plan.city || slug}`
        : `ride:${row.service}|${iso}|${plan.city}`;
      facts.push({
        id,
        service: row.service,
        category: row.category || "",
        country: slug,
        scope: plan.scope,
        region: "",
        city: plan.city,
        key: rideKey(row.service),
        block: "source",
        text,
        checked: String(row.check_date || "").slice(0, 10),
        sourceUrl,
        sourceKind,
        sourceLabel: sourceLabel(sourceUrl, sourceKind),
        zone: rideZone(row.status, official),
        availability,
        pricing,
        interfaceLang,
        airport,
        samples: 0,
        topic: "ride",
        ...(!sourceUrl && sourceKind === "media" ? { unverifiedStamp: true } : {}),
      });
    }
  }
  return facts;
}

function liveAirports(rows, slug, visa) {
  const airports = [];
  const transfers = [];
  const tariffs = [];
  for (const row of rows || []) {
    if (!row || row.country !== slug) continue;
    const topic = String(row.topic || "");
    const sourceKind = kindFromAirport(row);
    const text = topic === "taxi"
      ? String(row.text || "").replace(/\s+/g, " ").trim()
      : dropTicketPrices(row.text);
    if (!text) continue;
    const city = airportCity(row.airport);
    const zone = sourceKind === "official" ? zoneForSource(sourceKind, text) : "yellow";
    const fact = liveFact({
      id: `airport:${slug}|${row.airport}|${topic}`,
      text,
      checked: row.checked_at,
      source: row.source,
      sourceKind: sourceKind || "media",
      zone,
      topic: topic === "taxi" ? "taxi" : (topic === "metro" || topic === "rail" || topic === "bus" || topic === "bus_time" ? "transport" : topic),
      country: slug,
      scope: city ? "city" : "country",
      city,
      airport: row.airport,
      unverifiedStamp: !row.source,
    });
    if (!sourceKind) fact.sourceKind = "media";
    if (topic === "taxi") {
      tariffs.push({ ...fact, block: "cost", key: "airport_taxi" });
    } else {
      airports.push(fact);
      transfers.push({
        ...fact,
        id: `transfer:${slug}|${row.airport}|${topic}`,
        topic: "airport_city",
        measure: "travel_time",
        direction: String(row.airport || ""),
      });
    }
  }
  if (visa && visa.user_wording_ru) {
    airports.push(liveFact({
      id: `airport:${slug}|—|visa`,
      airport: "—",
      topic: "visa",
      text: `Паспорт РФ: ${visa.user_wording_ru}.`,
      checked: visa.last_checked,
      source: visa.source_url,
      sourceKind: visa.source_is_official ? "official" : "media",
      zone: "green",
      country: slug,
      scope: "country",
    }));
  }
  return { airports, transfers, tariffs };
}

function unverifiedTransport(slug, partial) {
  const row = {
    country: slug,
    scope: partial.scope || "country",
    city: partial.city || "",
    checked: "2026-12-15",
    sourceKind: "media",
    zone: "yellow",
    unverifiedStamp: true,
    block: partial.block || "",
    topic: partial.topic || "",
    text: partial.text,
    id: partial.id,
  };
  return liveFact(row);
}

const UNVERIFIED_TRANSPORT = {
  turkey: {
    cards: [unverifiedTransport("turkey", {
      id: "tr_istanbulkart",
      scope: "city",
      city: "istanbul",
      block: "summary",
      topic: "physical_card",
      text: "В Стамбуле метро, трамвай, автобус и паром обычно оплачивают транспортной картой Istanbulkart.",
    })],
    rental: [unverifiedTransport("turkey", {
      id: "tr_rental",
      block: "can_drive",
      topic: "licence",
      text: "Аренда машины в Турции для туриста обычно идёт по загранпаспорту и водительским правам. Точный набор документов зависит от города и прокатчика.",
    })],
  },
  thailand: {
    cards: [unverifiedTransport("thailand", {
      id: "th_bangkok_card",
      scope: "city",
      city: "bangkok",
      block: "summary",
      topic: "physical_card",
      text: "В Бангкоке метро MRT и надземное BTS обычно оплачивают транспортной картой или разовым жетоном.",
    })],
    rental: [unverifiedTransport("thailand", {
      id: "th_rental",
      block: "can_drive",
      topic: "licence",
      text: "Аренда машины в Таиланде для туриста обычно идёт по загранпаспорту и водительским правам. Международное удостоверение просят не все прокатчики.",
    })],
  },
  uae: {
    rental: [unverifiedTransport("uae", {
      id: "ae_rental",
      block: "can_drive",
      topic: "licence",
      text: "Аренда машины в ОАЭ для туриста обычно идёт по загранпаспорту и водительским правам. Международное удостоверение просят не все прокатчики.",
    })],
  },
  georgia: {
    rental: [unverifiedTransport("georgia", {
      id: "ge_rental",
      block: "can_drive",
      topic: "licence",
      text: "Аренда машины в Грузии для туриста обычно идёт по загранпаспорту и водительским правам. Точный набор документов зависит от города и прокатчика.",
    })],
  },
  hong_kong: {},
};

/** Country transport block in the same shape as China. Ticket fares are left out. */
export function deriveLiveTransport(slug, input) {
  const source = input || {};
  const fromSection = sectionTransport(source.sections, slug);
  const fromAirports = liveAirports(source.airports, slug, source.visa);
  const extra = UNVERIFIED_TRANSPORT[slug] || {};
  const airports = fromAirports.airports.slice();
  if (slug === "georgia") airports.unshift({ ...GEORGIA_ENTRY });
  return {
    metro: fromSection.metro.concat(extra.metro || []),
    tariffs: fromAirports.tariffs.concat(extra.tariffs || []),
    rides: liveRides(source.rides, slug).concat(extra.rides || []),
    airports,
    transfers: { facts: fromAirports.transfers.concat(extra.transfers || []), unknown: [] },
    cards: fromSection.cards.concat(extra.cards || []),
    rental: (extra.rental || []).concat(slug === "hong_kong" ? [{
      id: "hk_visitor_can_drive_on_home_or_idp",
      country: "hong_kong",
      scope: "country",
      region: "",
      city: "",
      key: "",
      block: "can_drive",
      text: "Посетителю можно ехать по своим действующим правам или по международному удостоверению, если он приехал не для проживания дольше 12 месяцев.",
      checked: "2026-12-01",
      sourceUrl: HK_VISITOR,
      sourceLabel: "td.gov.hk",
      sourceKind: "official",
      source_type: "official",
      zone: "green",
      samples: 0,
      topic: "licence",
    }] : []),
  };
}

export const TRANSPORT_CATALOG = {
  china: {
    "metro": [
      {
        "id": "china-metro",
        "text": "Метро крупных городов оплачивается QR в Alipay/WeChat (транспортный код).",
        "checked": "2026-10-13",
        "sourceUrl": "",
        "sourceLabel": "пока не проверено",
        "sourceKind": "media",
        "zone": "yellow",
        "samples": 0,
        "topic": "metro"
      }
    ],
    "tariffs": [
      {
        "id": "tariff:CN|DiDi|Shanghai Hongqiao Airport & Railway Station (pickup zone)",
        "service": "DiDi",
        "place": "Shanghai Hongqiao Airport & Railway Station (pickup zone)",
        "country": "china",
        "scope": "city",
        "region": "",
        "city": "shanghai",
        "key": "airport_pickup_tariff",
        "block": "cost",
        "text": "Shanghai Hongqiao Airport & Railway Station (pickup zone)",
        "currency": "CNY",
        "checked": "2026-10-31",
        "sourceKind": "user_screenshot",
        "sourceUrl": "",
        "sourceLabel": "свой замер",
        "zone": "yellow",
        "note": "special pickup-zone pricing; tolls/parking extra; Premium is flat fare",
        "lines": [
          {
            "name": "Standard",
            "minFare": 35,
            "perKm": 2.38
          },
          {
            "name": "Comfort",
            "minFare": 40,
            "perKm": 2.9
          },
          {
            "name": "Priority",
            "minFare": 36.75,
            "perKm": 2.5
          },
          {
            "name": "Premium",
            "minFare": 50,
            "perKm": 3.05,
            "base": 18
          }
        ],
        "samples": 0,
        "topic": "taxi"
      }
    ],
    "rides": [
      {
        "id": "ride:Uber|CN|Beijing/Shanghai",
        "service": "Uber",
        "category": "ride_hailing",
        "country": "china",
        "scope": "region",
        "region": "mainland",
        "city": "",
        "key": "ride_uber",
        "block": "source",
        "text": "Китая нет в списке стран Uber",
        "checked": "2026-10-31",
        "sourceUrl": "https://www.uber.com/global/en/cities/",
        "sourceKind": "official",
        "sourceLabel": "uber.com",
        "zone": "yellow",
        "availability": "Китая нет в списке стран Uber",
        "pricing": "",
        "interfaceLang": "RU, EN",
        "airport": "",
        "samples": 0,
        "topic": "ride"
      },
      {
        "id": "ride:DiDi|CN|beijing",
        "service": "DiDi",
        "category": "ride_hailing",
        "country": "china",
        "scope": "city",
        "region": "",
        "city": "beijing",
        "key": "ride_didi",
        "block": "source",
        "text": "официальная страница не открылась (404); работает по замерам владельца 31.10",
        "checked": "2026-10-31",
        "sourceUrl": "",
        "sourceKind": "owner",
        "sourceLabel": "свой замер",
        "zone": "yellow",
        "availability": "официальная страница не открылась (404); работает по замерам владельца 31.10",
        "pricing": "",
        "interfaceLang": "EN, ZH (RU нет)",
        "airport": "PEK, PKX, PVG, SHA (замеры)",
        "samples": 0,
        "topic": "ride"
      },
      {
        "id": "ride:DiDi|CN|shanghai",
        "service": "DiDi",
        "category": "ride_hailing",
        "country": "china",
        "scope": "city",
        "region": "",
        "city": "shanghai",
        "key": "ride_didi",
        "block": "source",
        "text": "официальная страница не открылась (404); работает по замерам владельца 31.10",
        "checked": "2026-10-31",
        "sourceUrl": "",
        "sourceKind": "owner",
        "sourceLabel": "свой замер",
        "zone": "yellow",
        "availability": "официальная страница не открылась (404); работает по замерам владельца 31.10",
        "pricing": "",
        "interfaceLang": "EN, ZH (RU нет)",
        "airport": "PEK, PKX, PVG, SHA (замеры)",
        "samples": 0,
        "topic": "ride"
      },
      {
        "id": "ride:Amap|CN|beijing",
        "service": "Amap",
        "category": "aggregator",
        "country": "china",
        "scope": "city",
        "region": "",
        "city": "beijing",
        "key": "ride_amap",
        "block": "source",
        "text": "агрегатор; работает по замерам владельца 31.10",
        "checked": "2026-10-31",
        "sourceUrl": "",
        "sourceKind": "owner",
        "sourceLabel": "свой замер",
        "zone": "yellow",
        "availability": "агрегатор; работает по замерам владельца 31.10",
        "pricing": "дороги сверху",
        "interfaceLang": "",
        "airport": "PEK, PKX, PVG, SHA (замеры)",
        "samples": 0,
        "topic": "ride"
      },
      {
        "id": "ride:Amap|CN|shanghai",
        "service": "Amap",
        "category": "aggregator",
        "country": "china",
        "scope": "city",
        "region": "",
        "city": "shanghai",
        "key": "ride_amap",
        "block": "source",
        "text": "агрегатор; работает по замерам владельца 31.10",
        "checked": "2026-10-31",
        "sourceUrl": "",
        "sourceKind": "owner",
        "sourceLabel": "свой замер",
        "zone": "yellow",
        "availability": "агрегатор; работает по замерам владельца 31.10",
        "pricing": "дороги сверху",
        "interfaceLang": "",
        "airport": "PEK, PKX, PVG, SHA (замеры)",
        "samples": 0,
        "topic": "ride"
      },
      {
        "id": "ride:Welcome Pickups|CN/TR/TH/AE/GE|beijing",
        "service": "Welcome Pickups",
        "category": "transfer_marketplace",
        "country": "china",
        "scope": "city",
        "region": "",
        "city": "beijing",
        "key": "ride_welcome_pickups",
        "block": "source",
        "text": "все 7 городов в списке направлений на главной",
        "checked": "2026-10-31",
        "sourceUrl": "https://www.welcomepickups.com/",
        "sourceKind": "official",
        "sourceLabel": "welcomepickups.com",
        "zone": "green",
        "availability": "все 7 городов в списке направлений на главной",
        "pricing": "",
        "interfaceLang": "",
        "airport": "",
        "samples": 0,
        "topic": "ride"
      },
      {
        "id": "ride:Welcome Pickups|CN/TR/TH/AE/GE|shanghai",
        "service": "Welcome Pickups",
        "category": "transfer_marketplace",
        "country": "china",
        "scope": "city",
        "region": "",
        "city": "shanghai",
        "key": "ride_welcome_pickups",
        "block": "source",
        "text": "все 7 городов в списке направлений на главной",
        "checked": "2026-10-31",
        "sourceUrl": "https://www.welcomepickups.com/",
        "sourceKind": "official",
        "sourceLabel": "welcomepickups.com",
        "zone": "green",
        "availability": "все 7 городов в списке направлений на главной",
        "pricing": "",
        "interfaceLang": "",
        "airport": "",
        "samples": 0,
        "topic": "ride"
      },
      {
        "id": "ride:AMap Global|CN|",
        "service": "AMap Global",
        "category": "aggregator",
        "country": "china",
        "scope": "region",
        "region": "mainland",
        "city": "",
        "key": "ride_amap_global",
        "block": "source",
        "text": "EN, ZH",
        "checked": "2026-10-31",
        "sourceUrl": "https://itunes.apple.com/search?country=ru",
        "sourceKind": "official",
        "sourceLabel": "itunes.apple.com",
        "zone": "green",
        "availability": "",
        "pricing": "",
        "interfaceLang": "EN, ZH",
        "airport": "",
        "samples": 0,
        "topic": "ride"
      }
    ],
    "airports": [
      {
        "id": "airport:china|SHA|checkin_close",
        "airport": "SHA",
        "topic": "checkin_close",
        "text": "Закрытие регистрации SHA с 29.06.2026: внутренние рейсы — 30 мин (Spring Airlines 25), с багажом и без; международные/HK/Macao — 40 мин у MU/FM/CX/NX/KE/OZ/HX, у прочих 45 мин.",
        "checked": "2026-10-27",
        "sourceUrl": "https://english.shanghai.gov.cn/en-Latest-WhatsNew/20260630/e53b0b4920bd4f05897e463cf8064b33.html",
        "sourceLabel": "english.shanghai.gov.cn",
        "sourceKind": "official",
        "zone": "green",
        "samples": 0
      },
      {
        "id": "airport:china|PEK/PKX|transport",
        "airport": "PEK/PKX",
        "topic": "transport",
        "text": "Бесплатные билеты на экспресс аэропорта для пассажиров ряда авиакомпаний до 31.12.2026 (условия — по ссылке).",
        "checked": "2026-10-27",
        "sourceUrl": "https://english.beijing.gov.cn/livinginbeijing/transportation/airport/202610/t20261027_4919736.html",
        "sourceLabel": "english.beijing.gov.cn",
        "sourceKind": "official",
        "zone": "green",
        "samples": 0
      },
      {
        "id": "airport:china|—|visa",
        "airport": "—",
        "topic": "visa",
        "text": "Безвиз для паспорта РФ до 30 дней, включая транзит, продлён до 31.12.2028.",
        "checked": "2026-12-08",
        "sourceUrl": "https://cs.mfa.gov.cn/zyxx/202612/t20261201_12070696.html",
        "sourceLabel": "cs.mfa.gov.cn",
        "sourceKind": "official",
        "zone": "green",
        "samples": 0
      }
    ],
    "transfers": {
      "facts": [
        {
          "id": "pvg_sha_link_minutes",
          "text": "Между аэропортами Шанхая PVG и SHA линия Airport Link Line идёт 40 минут.",
          "checked": "2026-06-04",
          "sourceUrl": "https://english.shanghai.gov.cn/en-Individuals-Transportation-Airplane/20260813/7366238930024ac8b22e5adf82217bd8.html",
          "sourceLabel": "english.shanghai.gov.cn",
          "sourceKind": "official",
          "zone": "green",
          "samples": 0,
          "topic": "airport_pair",
          "measure": "travel_time",
          "direction": "PVG→SHA"
        },
        {
          "id": "pvg_sha_fare_cny",
          "text": "Полный проезд Airport Link Line между PVG и SHA: 26 юаней.",
          "checked": "2026-03-31",
          "sourceUrl": "https://english.shanghai.gov.cn/en-Transportation/20241231/f66f14bbd4b549ab88e6f3aec375790c.html",
          "sourceLabel": "english.shanghai.gov.cn",
          "sourceKind": "official",
          "zone": "green",
          "samples": 0,
          "topic": "airport_city",
          "measure": "price_schedule",
          "direction": "PVG→SHA"
        },
        {
          "id": "pvg_sha_interval",
          "text": "Поезда Airport Link Line между PVG и SHA ходят каждые 15 минут.",
          "checked": "2026-03-31",
          "sourceUrl": "https://english.shanghai.gov.cn/en-Transportation/20241231/f66f14bbd4b549ab88e6f3aec375790c.html",
          "sourceLabel": "english.shanghai.gov.cn",
          "sourceKind": "official",
          "zone": "green",
          "samples": 0,
          "topic": "airport_city",
          "measure": "price_schedule",
          "direction": "PVG→SHA"
        },
        {
          "id": "ceair_pvg_sha_minutes",
          "text": "China Eastern и Shanghai Airlines для своего билета между PVG и SHA просят не меньше 210 минут между рейсами. Это их условие, в сумму переезда и стыковки оно не входит.",
          "checked": "2025-03-28",
          "sourceUrl": "https://www.ceair.com/global/en_AUD/Announcement/AnnouncementMessage/202503/t20250328_27937.html",
          "sourceLabel": "ceair.com",
          "sourceKind": "official",
          "zone": "green",
          "samples": 0,
          "topic": "airport_pair",
          "measure": "travel_time",
          "direction": "PVG→SHA"
        },
        {
          "id": "pvg_sha_driving",
          "text": "На машине, PVG → SHA: короче: 55 минут, средний: 55 минут, дольше: 55 минут. Карта даёт одну цифру на вариант, без диапазона по пробкам.",
          "checked": "2026-12-14",
          "sourceUrl": "https://www.google.com/maps/dir/Shanghai+Pudong+International+Airport,+4RV5%2BP8J,+Yingbin+Expy,+Pudong,+Shanghai,+China/Shanghai+Hongqiao+International+Airport,+2550+%E8%99%B9%E6%A1%A5%E8%B7%AF+Changning+District,+Shanghai,+China,+200237/@31.1143881,121.2374233,10z/data=!3m1!4b1!4m18!4m17!1m5!1m1!1s0x35ad8fde769550c1:0xc9e41371c92c355f!2m2!1d121.808273!2d31.1443439!1m5!1m1!1s0x35b2668de5a2e9ff:0xd2d596b787bcd9f6!2m2!1d121.334297!2d31.192209!2m3!6e0!7e2!8j1797292800!3e0?hl=en",
          "sourceLabel": "Google Maps",
          "sourceKind": "map_estimate",
          "zone": "yellow",
          "samples": 3,
          "topic": "airport_pair",
          "measure": "travel_time",
          "direction": "PVG→SHA"
        },
        {
          "id": "pvg_sha_google_transit",
          "text": "Общественный транспорт PVG → SHA по Amap, Airport Link: 59 минут.",
          "checked": "2026-12-14",
          "sourceUrl": "https://www.amap.com/",
          "sourceLabel": "amap.com",
          "sourceKind": "own_measurement",
          "zone": "yellow",
          "samples": 0,
          "topic": "public_transport",
          "measure": "travel_time",
          "direction": "PVG→SHA"
        }
      ],
      "unknown": [
        {
          "id": "pvg_sha_mct",
          "unknown": true,
          "topic": "airport_pair",
          "measure": "travel_time"
        },
        {
          "id": "city_transfer_china",
          "unknown": true,
          "topic": "taxi_price",
          "measure": "price_schedule"
        },
        {
          "id": "pvg_taxi_fare",
          "unknown": true,
          "topic": "taxi_price",
          "measure": "price_schedule"
        },
        {
          "id": "sha_taxi_fare",
          "unknown": true,
          "topic": "taxi_price",
          "measure": "price_schedule"
        }
      ]
    },
    "cards": CARD_FACTS,
    "rental": RENTAL_FACTS
  },
  ...LIVE_TRANSPORT,
};
