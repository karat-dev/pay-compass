/** Партнёрские акции Travelpayouts. Один источник — массив OFFERS.
 *  Новая акция — вызов offer(id, brand, value, line, details, type, countries, validFrom, until, url, erid, extra).
 *  extra (необязательно): { code, checkedAt, codeSource }. У выгрузки 14.12.2026 code пустой:
 *  скидка применяется по ссылке. Строковый код — только из кабинета, с датой сверки.
 *  Ручные коды живут в promo_overrides.js и не затираются при обновлении OFFERS.
 *  type: hotel | tour | avia | transfer | other. countries: ISO-коды, [] — любая страна.
 *  Даты: YYYY-MM-DD. Запись №1 не включена: срок истёк 30.11.2026.
 */

import { esc, ruCount } from "./ui.js";
import { moscowToday } from "./promo_catalog.js";
import { guideSlugFor } from "./trip_flow.js";
import { MANUAL_OFFER_CODES } from "./promo_overrides.js";

export { MANUAL_OFFER_CODES };

export const OFFER_TYPES = [
  { id: "hotel", label: "Отель" },
  { id: "tour", label: "Тур" },
  { id: "avia", label: "Авиа" },
  { id: "transfer", label: "Трансфер" },
  { id: "other", label: "Прочее" },
];

export const OFFER_TYPE_IDS = new Set(OFFER_TYPES.map((item) => item.id));

/** Официальная пометка рекламодателя из кабинета Travelpayouts. Ключ — brand. */
export const ADVERTISERS = {
  "Яндекс Путешествия": "Реклама. ООО «Яндекс Вертикали». ИНН 7736207543",
  "Avito Путешествия": "Реклама. ООО «КЕХ еКоммерц». ИНН 7710668349",
  "Level.Travel": "Реклама. ООО «АКАДЕМИЯ СЕРВИСА». ИНН 3702175896",
  "Туту": "Реклама. ООО «Новые Туристические Технологии». ИНН 7724929270",
  "Отелло": "Реклама. Общество с ограниченной ответственностью \"ДубльГИС\". ИНН 5405276278",
  "Kiwitaxi": "Реклама. IT Travel LP. ИНН SL024264",
  "AirHelp": "Реклама. AirHelp Germany GmbH. ИНН DE320095320",
  "Aviasales": "Реклама. Go Travel Un Limited. ИНН 9909520797",
};

export function advertiserLabel(brand, erid) {
  const known = ADVERTISERS[String(brand || "")];
  const head = known || `Реклама · ${brand || ""}`;
  const id = String(erid || "");
  return id ? `${head} · erid: ${id}` : head;
}

const COUNTRY_LABEL = {
  AE: "ОАЭ",
  EG: "Египет",
  MA: "Марокко",
  QA: "Катар",
  OM: "Оман",
  SA: "Саудовская Аравия",
  TR: "Турция",
  TH: "Таиланд",
  JP: "Япония",
  KR: "Корея",
  VN: "Вьетнам",
  MV: "Мальдивы",
  CN: "Китай",
  ID: "Индонезия",
  MY: "Малайзия",
  IN: "Индия",
  LK: "Шри-Ланка",
  SG: "Сингапур",
  PH: "Филиппины",
  KZ: "Казахстан",
  UZ: "Узбекистан",
  AM: "Армения",
  KG: "Кыргызстан",
  AZ: "Азербайджан",
  GE: "Грузия",
  RU: "Россия",
  SC: "Сейшелы",
  MU: "Маврикий",
  VE: "Венесуэла",
  CU: "Куба",
  HK: "Гонконг",
};

const COUNTRY_FOR = {
  AE: "ОАЭ",
  TH: "Таиланда",
  TR: "Турции",
  GE: "Грузии",
  RU: "России",
  CN: "Китая",
  HK: "Гонконга",
};

export const SLUG_ISO = {
  china: "CN",
  thailand: "TH",
  turkey: "TR",
  uae: "AE",
  georgia: "GE",
  russia: "RU",
  hong_kong: "HK",
};

const NAME_ISO = {
  китай: "CN",
  шанхай: "CN",
  пекин: "CN",
  таиланд: "TH",
  бангкок: "TH",
  турция: "TR",
  стамбул: "TR",
  оаэ: "AE",
  дубай: "AE",
  "абу-даби": "AE",
  грузия: "GE",
  тбилиси: "GE",
  гонконг: "HK",
  россия: "RU",
  рф: "RU",
  египет: "EG",
  марокко: "MA",
  катар: "QA",
  оман: "OM",
  "саудовская аравия": "SA",
  япония: "JP",
  корея: "KR",
  вьетнам: "VN",
  мальдивы: "MV",
  индонезия: "ID",
  малайзия: "MY",
  индия: "IN",
  "шри-ланка": "LK",
  сингапур: "SG",
  филиппины: "PH",
  казахстан: "KZ",
  узбекистан: "UZ",
  армения: "AM",
  кыргызстан: "KG",
  азербайджан: "AZ",
  сейшелы: "SC",
  маврикий: "MU",
  венесуэла: "VE",
  куба: "CU",
};

const ASIA = ["IN", "MV", "TH", "SC", "CN", "ID", "VN", "LK", "MU"];
const ASIA_PLUS = [...ASIA, "VE", "CU"];
const YANDEX_GULF = ["AE", "EG", "MA", "QA", "OM", "SA", "TR"];
const YANDEX_EAST = ["TH", "JP", "KR", "VN", "MV", "CN", "ID", "MY", "IN", "LK", "SG", "PH", "KZ", "UZ", "AM", "KG", "AZ", "GE"];
const SKI = ["RU", "GE", "KG", "UZ"];

export const OFFERS = [
  offer("02", "Яндекс Путешествия", "−10 000 ₽", "−10 000 ₽ от 100 000 ₽, отели: ОАЭ, Египет и другие, до 31.03.2027", "Заказ от 100 000 ₽, один раз, отели и жильё, проживание в 2027. Страны: ОАЭ, Египет, Марокко, Катар, Оман, Саудовская Аравия, Турция.", "hotel", YANDEX_GULF, "2026-12-06", "2027-03-31", "https://yandex.tpk.lv/pqd9i2Sw?erid=2VtzqwE9yFD", "2VtzqwE9yFD"),
  offer("03", "Яндекс Путешествия", "−15%", "−15% (макс. 2 000 ₽), отели от 2 ночей, до 09.01.2027", "Отели и жильё от 2 ночей, один раз, проживание 29.12.2026–10.01.2027.", "hotel", [], "2026-12-01", "2027-01-09", "https://yandex.tpk.lv/tfB1ERyn?erid=2VtzqwFdxXZ", "2VtzqwFdxXZ"),
  offer("04", "Яндекс Путешествия", "−10 000 ₽", "−10 000 ₽ от 100 000 ₽, отели: Таиланд, Япония и другие, до 31.03.2027", "Заказ от 100 000 ₽, один раз, проживание в 2027. Страны: Таиланд, Япония, Корея, Вьетнам, Мальдивы, Китай, Индонезия, Малайзия, Индия, Шри-Ланка, Сингапур, Филиппины, Казахстан, Узбекистан, Армения, Кыргызстан, Азербайджан, Грузия.", "hotel", YANDEX_EAST, "2026-12-01", "2027-03-31", "https://yandex.tpk.lv/zhtcXdau?erid=2VtzqwH7wou", "2VtzqwH7wou"),
  offer("05", "Яндекс Путешествия", "−2 500 ₽", "−2 500 ₽ от 25 000 ₽, отели со страницы акции, до 31.12.2026", "Бронь от 25 000 ₽, проживание в 2027, только отели со страницы акции, один раз на аккаунт, без баллов Плюса.", "hotel", [], "2026-10-15", "2026-12-31", "https://yandex.tpk.lv/EDalCAu1?erid=2VtzqvpLetW", "2VtzqvpLetW"),
  offer("06", "Яндекс Путешествия", "−1 000 ₽", "−1 000 ₽ от 10 000 ₽, проживание в 2027, до 31.12.2026", "Бронь от 10 000 ₽, проживание в 2027, один раз на аккаунт, без баллов Плюса.", "hotel", [], "2026-10-15", "2026-12-31", "https://yandex.tpk.lv/Pim7JYze?erid=2VtzqvwkbJE", "2VtzqvwkbJE"),
  offer("07", "Яндекс Путешествия", "−25%", "−25% (макс. 3 000 ₽), ОАЭ, до 31.12.2026", "ОАЭ, один раз на аккаунт, только первые 350 человек, без баллов Плюса.", "hotel", ["AE"], "2026-09-01", "2026-12-31", "https://yandex.tpk.lv/IyIk1itP?erid=2VtzqvcUkdk", "2VtzqvcUkdk"),
  offer("08", "Яндекс Путешествия", "−5 000 ₽", "−5 000 ₽, санаторий в РФ от 50 000 ₽, до 31.12.2026", "Санаторий в РФ от 50 000 ₽, проживание с 01.01.2027.", "hotel", ["RU"], "2026-11-01", "2026-12-31", "https://yandex.tpk.lv/ROlBshQZ?erid=2VtzqwauoC3", "2VtzqwauoC3"),
  offer("09", "Яндекс Путешествия", "−5 000 ₽", "−5 000 ₽ от 75 000 ₽, отели, до 31.12.2027", "Бронь от 75 000 ₽, один раз, отели и жильё, проживание с 01.01.2027.", "hotel", [], "2026-11-01", "2027-12-31", "https://yandex.tpk.lv/sgMZRg4v?erid=2VtzqwcPnUP", "2VtzqwcPnUP"),
  offer("10", "Яндекс Путешествия", "−1 500 ₽", "−1 500 ₽ от 30 000 ₽, горнолыжные курорты, до 31.12.2027", "Заказ от 30 000 ₽, один раз, проживание в 2027. Горнолыжные курорты: Роза Хутор, Красная Поляна, Шерегеш, Эльбрус, Домбай, Архыз, Манжерок, Каракол, Гудаури, Амирсой и другие.", "hotel", SKI, "2026-11-01", "2027-12-31", "https://yandex.tpk.lv/XuPlj8hd?erid=2Vtzqwdsmkj", "2Vtzqwdsmkj"),
  offer("11", "Avito Путешествия", "−5 000 ₽", "−5 000 ₽, квартира или дом от 100 000 ₽, до 31.12.2026", "Квартира или дом от 100 000 ₽.", "hotel", [], "2026-10-21", "2026-12-31", "https://avito.tpk.lv/MU1CBVea?erid=2Vtzqw9cVYz", "2Vtzqw9cVYz"),
  offer("12", "Avito Путешествия", "−10%", "−10% (макс. 3 000 ₽), квартира или дом от 4 ночей, до 31.12.2026", "Квартира или дом от 4 ночей.", "hotel", [], "2026-10-21", "2026-12-31", "https://avito.tpk.lv/q3GscZBp?erid=2VtzqwFYSgN", "2VtzqwFYSgN"),
  offer("13", "Avito Путешествия", "−2 000 ₽", "−2 000 ₽, квартира или дом от 20 000 ₽, до 31.12.2026", "Квартира или дом от 20 000 ₽.", "hotel", [], "2026-10-21", "2026-12-31", "https://avito.tpk.lv/aTW4qUnc?erid=2VtzqwMUPok", "2VtzqwMUPok"),
  offer("14", "Avito Путешествия", "−1 500 ₽", "−1 500 ₽, новым пользователям, жильё от 10 000 ₽, до 31.12.2026", "Только новые пользователи, квартира или дом от 10 000 ₽.", "hotel", [], "2026-10-21", "2026-12-31", "https://avito.tpk.lv/oFIZVxUV?erid=2VtzqwWNKVp", "2VtzqwWNKVp"),
  offer("15", "Level.Travel", "−10%", "−10% на отели в Абу-Даби, до 31.12.2026", "Отели в Абу-Даби (ОАЭ).", "hotel", ["AE"], "2026-12-01", "2026-12-31", "https://level.tpk.lv/qp3ILd4V?erid=2VtzqwP3twH", "2VtzqwP3twH"),
  offer("16", "Level.Travel", "−3 000 ₽", "−3 000 ₽, горнолыжные туры от 90 000 ₽, до 31.12.2026", "Горнолыжные туры от 90 000 ₽, вылет до 31.03.2027.", "tour", [], "2026-12-01", "2026-12-31", "https://level.tpk.lv/58xFDrAY?erid=2VtzqwQXtDd", "2VtzqwQXtDd"),
  offer("17", "Level.Travel", "−10%", "−10% на отели горнолыжных курортов, до 31.12.2026", "Отели на горнолыжных курортах, заезд до 31.03.2027.", "hotel", [], "2026-12-01", "2026-12-31", "https://level.tpk.lv/uYPaWzLk?erid=2VtzqwS1sVy", "2VtzqwS1sVy"),
  offer("18", "Level.Travel", "−10%", "−10% на отели, заезд до 31.03.2027, до 31.12.2026", "Отели, заезд до 31.03.2027.", "hotel", [], "2026-12-01", "2026-12-31", "https://level.tpk.lv/uqmIu5ka?erid=2VtzqwTVrnK", "2VtzqwTVrnK"),
  offer("19", "Level.Travel", "−3 000 ₽", "−3 000 ₽, туры от 90 000 ₽, до 31.12.2026", "Туры от 90 000 ₽, вылет до 31.03.2027.", "tour", [], "2026-12-01", "2026-12-31", "https://level.tpk.lv/FZRi7lgK?erid=2VtzqwUyr4f", "2VtzqwUyr4f"),
  offer("20", "Level.Travel", "−8 000 ₽", "−8 000 ₽, туры в Абу-Даби от 250 000 ₽, до 31.12.2026", "Туры в Абу-Даби (ОАЭ) от 250 000 ₽.", "tour", ["AE"], "2026-12-01", "2026-12-31", "https://level.tpk.lv/RrcXSInc?erid=2VtzqwWTqM1", "2VtzqwWTqM1"),
  offer("21", "Level.Travel", "−10%", "−10% на отели в Азии, до 31.12.2026", "Отели: Индия, Мальдивы, Таиланд, Сейшелы, Китай, Индонезия, Вьетнам, Шри-Ланка, Маврикий.", "hotel", ASIA, "2026-12-01", "2026-12-31", "https://level.tpk.lv/V4MHfiH4?erid=2VtzqwXwpdM", "2VtzqwXwpdM"),
  offer("22", "Level.Travel", "−3 000 ₽", "−3 000 ₽, туры в ОАЭ от 100 000 ₽, до 31.12.2026", "Туры в ОАЭ от 100 000 ₽.", "tour", ["AE"], "2026-09-15", "2026-12-31", "https://level.tpk.lv/jocY0ZRw?erid=2Vtzquo39ci", "2Vtzquo39ci"),
  offer("23", "Level.Travel", "−2 000 ₽", "−2 000 ₽, туры по России от 80 000 ₽, до 31.12.2026", "Туры по России от 80 000 ₽.", "tour", ["RU"], "2026-09-15", "2026-12-31", "https://level.tpk.lv/m1jKQP3c?erid=2Vtzquww5Jn", "2Vtzquww5Jn"),
  offer("24", "Level.Travel", "−2 000 ₽", "−2 000 ₽, туры от 100 000 ₽, Азия, Венесуэла, Куба, до 31.12.2026", "Туры от 100 000 ₽: Азия, Венесуэла, Куба.", "tour", ASIA_PLUS, "2026-09-15", "2026-12-31", "https://level.tpk.lv/8lonFf9E?erid=2VtzqvHCuyG", "2VtzqvHCuyG"),
  offer("25", "Level.Travel", "−10%", "−10% на отели в России, до 31.12.2026", "Отели в России.", "hotel", ["RU"], "2026-09-15", "2026-12-31", "https://level.tpk.lv/1uNUdqoQ?erid=2VtzqupX8u4", "2VtzqupX8u4"),
  offer("26", "Level.Travel", "−10%", "−10% на отели в ОАЭ, до 31.12.2026", "Отели в ОАЭ.", "hotel", ["AE"], "2026-09-15", "2026-12-31", "https://level.tpk.lv/78K3orgd?erid=2VtzqumZALN", "2VtzqumZALN"),
  offer("27", "Level.Travel", "−4 000 ₽", "−4 000 ₽, туры от 200 000 ₽, Азия, Венесуэла, Куба, до 31.12.2026", "Туры от 200 000 ₽: Азия, Венесуэла, Куба.", "tour", ASIA_PLUS, "2026-09-15", "2026-12-31", "https://level.tpk.lv/4hv3pVJW?erid=2VtzqvQcrNz", "2VtzqvQcrNz"),
  offer("28", "Level.Travel", "−6 000 ₽", "−6 000 ₽, туры от 300 000 ₽, Азия, Венесуэла, Куба, до 31.12.2026", "Туры от 300 000 ₽: Азия, Венесуэла, Куба.", "tour", ASIA_PLUS, "2026-09-15", "2026-12-31", "https://level.tpk.lv/jM7iF1SE?erid=2Vtzqv8JzHC", "2Vtzqv8JzHC"),
  offer("29", "Level.Travel", "−5 000 ₽", "−5 000 ₽, туры от 200 000 ₽, Centara, до 31.12.2026", "Туры от 200 000 ₽ в отели Centara Hotels & Resorts.", "tour", [], "2026-11-02", "2026-12-31", "https://level.tpk.lv/5TxlhiBt?erid=2Vtzquh7CVL", "2Vtzquh7CVL"),
  offer("30", "Туту", "−20%", "−20% (макс. 1 500 ₽) на бронь отеля, до 31.12.2026", "Бронирование отеля.", "hotel", [], "2026-11-01", "2026-12-31", "https://tutu.tpk.lv/aAG4ZWVf?erid=2VtzqwJbw6F", "2VtzqwJbw6F"),
  offer("31", "Туту", "−3 000 ₽", "−3 000 ₽, отель от 30 000 ₽, до 31.12.2026", "Отель от 30 000 ₽.", "hotel", [], "2026-11-01", "2026-12-31", "https://tutu.tpk.lv/LubXBhsy?erid=2VtzqwL5vNb", "2VtzqwL5vNb"),
  offer("32", "Туту", "−4 000 ₽", "−4 000 ₽, отель от 40 000 ₽, до 31.12.2026", "Отель от 40 000 ₽.", "hotel", [], "2026-12-03", "2026-12-31", "https://tutu.tpk.lv/Ju1CAvH3?erid=2VtzqwMZuew", "2VtzqwMZuew"),
  offer("33", "Отелло", "−15%", "−15% (макс. 2 500 ₽), первая бронь, СПА у Москвы, до 31.12.2026", "Первая бронь, СПА-отели рядом с Москвой.", "hotel", ["RU"], "2026-10-16", "2026-12-31", "https://otello.tpk.lv/AModC5qU?erid=2VtzqwfGFBt", "2VtzqwfGFBt"),
  offer("34", "Отелло", "−15%", "−15% (макс. 2 500 ₽), первая бронь, СПА у Петербурга, до 31.12.2026", "Первая бронь, СПА-отели рядом с Петербургом.", "hotel", ["RU"], "2026-10-16", "2026-12-31", "https://otello.tpk.lv/ylvYIz8t?erid=2VtzqwgkEUE", "2VtzqwgkEUE"),
  offer("35", "Kiwitaxi", "−5%", "−5% на бронирование трансфера, до 31.12.2026", "Бронирование трансфера.", "transfer", [], "2026-04-15", "2026-12-31", "https://kiwitaxi.tpk.lv/miSA4BqR?erid=2VtzqwqeAAJ", "2VtzqwqeAAJ"),
  offer("36", "AirHelp", "−9%", "−9% на подписки TravelPass, до 31.12.2026", "Подписки TravelPass Silver, Gold и Platinum.", "other", [], "2026-11-10", "2026-12-31", "https://airhelp.tpk.lv/WcAvq2S9?erid=2VtzqwZRouh", "2VtzqwZRouh"),
];

function offer(id, brand, value, line, details, type, countries, validFrom, until, url, erid, extra) {
  const row = { id, brand, value, line, details, type, countries: countries.slice(), validFrom, until, url, erid, code: "" };
  const more = extra && typeof extra === "object" ? extra : {};
  const code = String(more.code || "").trim();
  if (code) row.code = code;
  if (more.checkedAt) row.checkedAt = String(more.checkedAt);
  if (more.codeSource) row.codeSource = String(more.codeSource);
  return row;
}

function overrideRow(overrides, id) {
  const map = overrides && typeof overrides === "object" ? overrides : MANUAL_OFFER_CODES;
  const row = map[String(id || "")];
  return row && typeof row === "object" ? row : null;
}

/** Подставляет ручной код по offer.id. Остальные поля записи не меняет. */
export function withOfferCodes(offers, overrides) {
  return (Array.isArray(offers) ? offers : []).map((item) => {
    if (!item || typeof item !== "object") return item;
    const next = { ...item, countries: Array.isArray(item.countries) ? item.countries.slice() : [] };
    next.code = String(next.code || "").trim();
    const over = overrideRow(overrides, item.id);
    if (!over) return next;
    const code = String(over.code || "").trim();
    if (!code) return next;
    next.code = code;
    if (over.checkedAt) next.checkedAt = String(over.checkedAt);
    if (over.source) next.codeSource = String(over.source);
    return next;
  });
}

/** Промокод виден только у актуальной акции с непустым code. */
export function offerVisibleCode(item, today) {
  if (!item || !offerIsCurrent(item, today || moscowToday())) return "";
  return String(item.code || "").trim();
}

function dateOk(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || ""));
}

export function offerIsCurrent(item, today) {
  const day = String(today || "");
  if (!dateOk(day)) return true;
  const from = String((item && item.validFrom) || "");
  const until = String((item && item.until) || "");
  if (dateOk(from) && from > day) return false;
  if (dateOk(until) && until < day) return false;
  return true;
}

export function activeOffers(offers, today, overrides) {
  const day = today || moscowToday();
  return withOfferCodes(offers, overrides).filter((item) => offerIsCurrent(item, day));
}

export function tripCountryCodes(trips) {
  const codes = [];
  const push = (code) => {
    if (code && COUNTRY_LABEL[code] && !codes.includes(code)) codes.push(code);
  };
  for (const trip of Array.isArray(trips) ? trips : []) {
    const slug = guideSlugFor(trip);
    if (SLUG_ISO[slug]) push(SLUG_ISO[slug]);
    for (const field of [trip && trip.country, trip && trip.destination]) {
      const key = String(field || "").trim().toLowerCase();
      if (NAME_ISO[key]) push(NAME_ISO[key]);
    }
  }
  return codes;
}

function byUntil(a, b) {
  const until = String(a.until).localeCompare(String(b.until));
  if (until) return until;
  return String(a.id).localeCompare(String(b.id));
}

export function offersFor(offers, options = {}) {
  const type = options.type || "";
  const country = options.country || "";
  const tripCountries = Array.isArray(options.tripCountries) ? options.tripCountries : [];
  const live = activeOffers(offers, options.today, options.overrides).filter((item) => !type || item.type === type);
  const scope = country ? [country] : (tripCountries.length ? tripCountries : null);
  if (!scope) return live.slice().sort(byUntil);
  const specific = [];
  const broad = [];
  for (const item of live) {
    const codes = item.countries || [];
    if (!codes.length) broad.push(item);
    else if (codes.some((code) => scope.includes(code))) specific.push(item);
  }
  return [...specific.sort(byUntil), ...broad.sort(byUntil)];
}

export function countryChoices(offers, options = {}) {
  const type = options.type || "";
  const found = new Set();
  for (const item of activeOffers(offers, options.today)) {
    if (type && item.type !== type) continue;
    for (const code of item.countries || []) found.add(code);
  }
  return [...found].sort((a, b) => (COUNTRY_LABEL[a] || a).localeCompare(COUNTRY_LABEL[b] || b, "ru"));
}

function countryCounts(offers, options = {}) {
  const type = options.type || "";
  const counts = new Map();
  for (const item of activeOffers(offers, options.today)) {
    if (type && item.type !== type) continue;
    for (const code of new Set(item.countries || [])) {
      counts.set(code, (counts.get(code) || 0) + 1);
    }
  }
  return counts;
}

/** Свёрнутый фильтр: не больше 5 стран. Сначала поездки, затем число актуальных акций, затем алфавит.
 *  Выбранная страна заменяет последний чип, если её нет в пятёрке. При 6 и меньше — весь список. */
export function countryChipCodes(codes, options = {}) {
  const list = (Array.isArray(codes) ? codes : []).filter(Boolean);
  const total = list.length;
  const expanded = Boolean(options.expanded) && total > 6;
  if (total <= 6 || expanded) {
    return { codes: list.slice(), total, toggle: total > 6, expanded };
  }
  const present = new Set(list);
  const seen = new Set();
  const trips = [];
  for (const code of Array.isArray(options.tripCountries) ? options.tripCountries : []) {
    if (!present.has(code) || seen.has(code)) continue;
    seen.add(code);
    trips.push(code);
  }
  const counts = countryCounts(options.offers, options);
  const label = (code) => COUNTRY_LABEL[code] || code;
  const rest = list.filter((code) => !seen.has(code));
  rest.sort((a, b) => {
    const diff = (counts.get(b) || 0) - (counts.get(a) || 0);
    if (diff) return diff;
    return label(a).localeCompare(label(b), "ru");
  });
  let shown = [...trips, ...rest].slice(0, 5);
  const selected = options.selected || "";
  if (selected && present.has(selected) && !shown.includes(selected)) {
    shown = [...shown.slice(0, 4), selected];
  }
  return { codes: shown, total, toggle: true, expanded: false };
}

export function typeChoices(offers, options = {}) {
  const country = options.country || "";
  const tripCountries = Array.isArray(options.tripCountries) ? options.tripCountries : [];
  const scope = country ? [country] : (tripCountries.length ? tripCountries : null);
  const found = new Set();
  for (const item of activeOffers(offers, options.today)) {
    const codes = item.countries || [];
    if (scope && codes.length && !codes.some((code) => scope.includes(code))) continue;
    found.add(item.type);
  }
  return OFFER_TYPES.filter((item) => found.has(item.id));
}

export function offersCountPhrase(count) {
  return ruCount(Number(count) || 0, "акция", "акции", "акций");
}

export function countryOfferCount(iso, today, offers = OFFERS) {
  return activeOffers(offers, today).filter((item) => (item.countries || []).includes(iso)).length;
}

export function bannerOffer(offers, today, overrides) {
  const day = today || moscowToday();
  return activeOffers(offers, day, overrides).find((item) => offerVisibleCode(item, day)) || null;
}

function offerCodeOpen(state, id) {
  const map = state && state.openOfferCodes;
  return Boolean(map && map[id]);
}

function offerCodeBlock(item, today, open, copied) {
  const code = offerVisibleCode(item, today);
  if (!code) return "";
  const id = esc(item.id || "");
  if (!open) {
    return `<button type="button" class="ut-promo-btn" data-shell="offer-code" data-id="${id}">Показать промокод</button>`;
  }
  const copiedNote = copied ? `<p class="ut-offer-copied">Скопировано</p>` : "";
  return `<p class="ut-code">${esc(code)}</p>
      <button type="button" class="ut-promo-btn" data-shell="offer-copy" data-id="${id}" data-code="${esc(code)}">Скопировать</button>
      ${copiedNote}
      <button type="button" class="ut-promo-btn ut-offer-hide" data-shell="offer-code" data-id="${id}">Скрыть промокод</button>`;
}

export function renderHomeOfferBanner(state) {
  const today = (state && state.today) || moscowToday();
  const source = Array.isArray(state && state.offers) ? state.offers : OFFERS;
  const overrides = (state && state.offerCodes) || MANUAL_OFFER_CODES;
  const item = bannerOffer(source, today, overrides);
  if (!item) return "";
  const url = /^https:\/\//i.test(String(item.url || "")) ? String(item.url) : "";
  const go = url
    ? `<button type="button" class="ut-promo-btn" data-shell="offer-link" data-url="${esc(url)}">Перейти</button>`
    : "";
  const copied = String((state && state.copiedOfferId) || "") === item.id;
  return `<section class="ut-promo" data-slot="home-offer" data-offer="${esc(item.id)}">
      <div class="ut-promo-top"><span class="ut-partner">Партнёр</span><button type="button" class="ut-linkish" data-shell="route" data-path="/offers">Все акции ›</button></div>
      <p class="ut-promo-value">${esc(item.value)}</p>
      <p class="ut-promo-line">${esc(item.brand)} · ${esc(item.line)}</p>
      <p class="ut-offer-ad">${esc(advertiserLabel(item.brand, item.erid))}</p>
      ${offerCodeBlock(item, today, offerCodeOpen(state, item.id), copied)}
      ${go}
    </section>`;
}

export function countryOffersLine(slug, today, offers = OFFERS) {
  const iso = SLUG_ISO[slug] || "";
  if (!iso) return null;
  const count = countryOfferCount(iso, today, offers);
  if (!count) return null;
  const name = COUNTRY_FOR[iso] || COUNTRY_LABEL[iso] || iso;
  return {
    count,
    phrase: `${offersCountPhrase(count)} для ${name}`,
    path: `/guide/${slug}/offers`,
  };
}

export function offersPath({ slug = "", country = "", type = "" } = {}) {
  const kind = OFFER_TYPE_IDS.has(type) ? type : "";
  if (slug) return kind ? `/guide/${slug}/offers/${kind}` : `/guide/${slug}/offers`;
  if (country && kind) return `/offers/${country}/${kind}`;
  if (country) return `/offers/${country}`;
  if (kind) return `/offers/${kind}`;
  return "/offers";
}

function chip(label, on, path) {
  return `<button type="button" class="ut-chip${on ? " is-on" : ""}" data-shell="route" data-path="${esc(path)}" aria-pressed="${on ? "true" : "false"}">${esc(label)}</button>`;
}

function selectedCountryOf(route) {
  if (route.country) return route.country;
  if (route.slug && SLUG_ISO[route.slug]) return SLUG_ISO[route.slug];
  return "";
}

export function renderOffersBody(state) {
  const route = (state && state.route) || {};
  const today = (state && state.today) || moscowToday();
  const raw = Array.isArray(state && state.offers) ? state.offers : OFFERS;
  const overrides = (state && state.offerCodes) || MANUAL_OFFER_CODES;
  const source = withOfferCodes(raw, overrides);
  const pinned = Boolean(route.slug) && !route.country;
  const selectedCountry = selectedCountryOf(route);
  const selectedType = OFFER_TYPE_IDS.has(route.type) ? route.type : "";
  const tripCountries = selectedCountry ? [] : tripCountryCodes(state && state.trips);
  const countries = countryChoices(source, { type: selectedType, today });
  const countryView = countryChipCodes(countries, {
    offers: source,
    today,
    type: selectedType,
    tripCountries: tripCountryCodes(state && state.trips),
    selected: selectedCountry,
    expanded: Boolean(state && state.offersCountriesOpen),
  });
  const types = typeChoices(source, {
    country: selectedCountry,
    tripCountries: selectedCountry ? [] : tripCountries,
    today,
  });
  const hits = offersFor(source, {
    country: selectedCountry,
    type: selectedType,
    tripCountries,
    today,
    overrides,
  });
  const scoped = Boolean(selectedCountry || tripCountries.length);
  const countryToggle = countryView.toggle
    ? `<button type="button" class="ut-chip ut-chip-more" data-shell="offers-countries" aria-expanded="${countryView.expanded ? "true" : "false"}">${esc(countryView.expanded ? "Свернуть" : `Все страны (${countryView.total})`)}</button>`
    : "";
  const countryChips = countryView.codes.map((code) => chip(
    COUNTRY_LABEL[code] || code,
    code === selectedCountry,
    code === selectedCountry
      ? offersPath({ type: selectedType })
      : offersPath({ country: code, type: selectedType }),
  )).join("") + countryToggle;
  const typeChips = types.map((item) => chip(
    item.label,
    item.id === selectedType,
    pinned
      ? offersPath({ slug: route.slug, type: item.id === selectedType ? "" : item.id })
      : offersPath({ country: selectedCountry, type: item.id === selectedType ? "" : item.id }),
  )).join("");
  const countryBlock = countryChips
    ? `<p class="ut-label">Страна</p><div class="ut-chips" data-offer-filter="country">${countryChips}</div>`
    : "";
  const typeBlock = typeChips
    ? `<p class="ut-label">Тип</p><div class="ut-chips" data-offer-filter="type">${typeChips}</div>`
    : "";
  const note = !selectedCountry && tripCountries.length
    ? `<p class="ut-offer-note">По странам из ваших поездок</p>`
    : "";
  const openId = String((state && state.offerOpen) || "");
  const cards = hits.map((item) => {
    const open = openId === item.id;
    const broad = scoped && !(item.countries || []).length
      ? `<p class="ut-offer-any">Любая страна</p>`
      : "";
    const details = open ? `<p class="ut-offer-details">${esc(item.details)}</p>` : "";
    const url = /^https:\/\//i.test(String(item.url || "")) ? String(item.url) : "";
    const go = url
      ? `<button type="button" class="ut-promo-btn" data-shell="offer-link" data-url="${esc(url)}">Перейти</button>`
      : "";
    const copied = String((state && state.copiedOfferId) || "") === item.id;
    const codeBlock = offerCodeBlock(item, today, offerCodeOpen(state, item.id), copied);
    return `<article class="ut-promo-card ut-offer-card" data-offer="${esc(item.id)}">
      <button type="button" class="ut-offer-hit" data-shell="offer-details" data-id="${esc(item.id)}" aria-expanded="${open ? "true" : "false"}">
        <span class="ut-promo-card-top"><b>${esc(item.brand)}</b><span>${esc(item.value)}</span></span>
        <span class="ut-offer-copy">${esc(item.line)}</span>
      </button>
      ${broad}
      <p class="ut-offer-ad">${esc(advertiserLabel(item.brand, item.erid))}</p>
      ${details}
      ${codeBlock}
      ${go}
    </article>`;
  }).join("");
  const empty = cards ? "" : `<p class="ut-lead">Сейчас нет акций по этому фильтру.</p>`;
  return `<div data-slot="offers">${note}${countryBlock}${typeBlock}${cards}${empty}</div>`;
}

export function renderCountryOffersLine(slug, today) {
  const line = countryOffersLine(slug, today || moscowToday());
  if (!line) return "";
  return `<p class="ut-offer-line"><button type="button" class="ut-linkish" data-shell="route" data-path="${esc(line.path)}">${esc(line.phrase)}</button></p>`;
}
