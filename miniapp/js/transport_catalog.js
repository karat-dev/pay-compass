/** China transport facts for the Mini App.
 *  Public copy is derived from the checked source files. Personal data is not here.
 */

export const TRANSPORT_UNKNOWN = "пока не проверено";

const BLOCKED = ["OA" + "G", "CA" + "AC"];
const PRIVATE_MARKERS = ["t.me/", "telegram.me/", "telegram.org/", "forum.awd.ru", "/forum"];
const RIDE_CONFIRMED = "подтверждено";
const OFFICIAL_RIDE_HOSTS = {
  Uber: ["uber.com"],
  DiDi: ["didiglobal.com", "didi.cn", "xiaojukeji.com"],
  Amap: ["amap.com"],
  "AMap Global": ["itunes.apple.com", "apps.apple.com", "amap.com"],
  "Welcome Pickups": ["welcomepickups.com"],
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

function blank(value) {
  if (typeof value === "string" && !value.trim()) return "";
  return value == null ? "" : value;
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
    facts.push({
      id: `ride:${row.service}|${row.country}|${row.city || ""}`,
      service: row.service,
      category: row.category || "",
      country: row.country,
      city: blank(row.city) || "",
      checked: String(row.check_date || "").slice(0, 10),
      sourceUrl,
      sourceKind,
      sourceLabel: sourceLabel(sourceUrl, sourceKind),
      zone: rideZone(row.status, official),
      availability,
      pricing,
      interfaceLang: cleanText(row.interface_lang),
      airport: cleanText(row.airport),
      samples: 0,
      topic: "ride",
    });
  }
  return facts;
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
    facts.push({
      id: `tariff:${row.country}|${row.service}|${row.zone}`,
      service: row.service,
      place: row.zone,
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
    const text = cleanText(item.template || "");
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

/** Rebuild the China transport block from the source records. */
export function deriveTransportCatalog(input) {
  const units = { ...DEFAULT_UNITS, ...((input && input.units) || {}) };
  return {
    metro: metroFacts(input && input.sections),
    tariffs: tariffFacts(input && input.tariffs),
    rides: rideFacts(input && input.rides),
    airports: airportFacts(input && input.airports),
    transfers: transferFacts(input && input.measurements, units),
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
        "country": "CN",
        "city": "Beijing/Shanghai",
        "checked": "2026-10-31",
        "sourceUrl": "https://www.uber.com/global/en/cities/",
        "sourceKind": "",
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
        "id": "ride:DiDi|CN|Beijing/Shanghai",
        "service": "DiDi",
        "category": "ride_hailing",
        "country": "CN",
        "city": "Beijing/Shanghai",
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
        "id": "ride:Amap|CN|Beijing/Shanghai",
        "service": "Amap",
        "category": "aggregator",
        "country": "CN",
        "city": "Beijing/Shanghai",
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
        "id": "ride:Welcome Pickups|CN/TR/TH/AE/GE|Beijing, Shanghai, Istanbul, Bangkok, Phuket, Dubai, Tbilisi",
        "service": "Welcome Pickups",
        "category": "transfer_marketplace",
        "country": "CN/TR/TH/AE/GE",
        "city": "Beijing, Shanghai, Istanbul, Bangkok, Phuket, Dubai, Tbilisi",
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
        "country": "CN",
        "city": "",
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
        "text": "Безвиз для паспорта РФ до 30 дней, включая транзит, продлён до 31.12.2027.",
        "checked": "2026-10-27",
        "sourceUrl": "https://www.mfa.gov.cn/wjbzwfwpt/kzx/tzgg/202605/t20260520_11914502.html",
        "sourceLabel": "mfa.gov.cn",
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
          "text": "На машине, PVG → SHA: короче: 55 минут, средний: 60 минут, дольше: 65 минут. Карта даёт одну цифру на вариант, без диапазона по пробкам.",
          "checked": "2026-10-18",
          "sourceUrl": "https://www.google.com/maps/dir/?api=1&origin=Shanghai+Pudong+International+Airport&destination=Shanghai+Hongqiao+International+Airport&travelmode=driving",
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
          "text": "В Google Maps нет маршрута общественным транспортом между PVG и SHA.",
          "checked": "2026-10-18",
          "sourceUrl": "https://www.google.com/maps/dir/?api=1&origin=Shanghai+Pudong+International+Airport&destination=Shanghai+Hongqiao+International+Airport&travelmode=transit",
          "sourceLabel": "Google Maps",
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
    }
  },
};
