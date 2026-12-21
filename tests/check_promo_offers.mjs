import assert from "node:assert/strict";
import { backTarget, parseShellRoute } from "../miniapp/js/shell_router.js";
import { DEMO_TRIP, renderShell, shellState } from "../miniapp/js/shell_screens.js";
import {
  ADVERTISERS,
  MANUAL_OFFER_CODES,
  OFFERS,
  activeOffers,
  advertiserLabel,
  bannerOffer,
  countryChipCodes,
  countryChoices,
  countryOffersLine,
  offerVisibleCode,
  offersCountPhrase,
  offersFor,
  tripCountryCodes,
  typeChoices,
  withOfferCodes,
} from "../miniapp/js/promo_offers.js";
import { readFileSync } from "node:fs";

const DAY = "2026-12-13";

function ids(list) {
  return list.map((item) => item.id);
}

function offerIds(html) {
  return [...html.matchAll(/data-offer="([^"]+)"/g)].map((match) => match[1]);
}

function screen(route, extra = {}) {
  return renderShell(shellState({
    route: parseShellRoute(route),
    today: DAY,
    trips: [],
    ...extra,
  }));
}

assert.equal(OFFERS.length, 35);
assert.equal(OFFERS.some((item) => item.id === "01" || item.until === "2026-11-30"), false);
for (const item of OFFERS) {
  assert.match(item.id, /^\d{2}$/);
  assert.ok(item.brand && item.value && item.line && item.details);
  assert.ok(["hotel", "tour", "avia", "transfer", "other"].includes(item.type));
  assert.ok(Array.isArray(item.countries));
  assert.match(item.validFrom, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(item.until, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(item.until >= item.validFrom, true);
  assert.match(item.url, /^https:\/\//);
  assert.equal(item.url.includes(`erid=${item.erid}`), true);
  assert.equal(String(item.code || ""), "");
}
assert.deepEqual(MANUAL_OFFER_CODES, {});
assert.equal(JSON.stringify(OFFERS).includes("SHARJAH26"), false);
assert.equal(readFileSync(new URL("../miniapp/js/promo_offers.js", import.meta.url), "utf8").includes("SHARJAH26"), false);
assert.equal(readFileSync(new URL("../miniapp/js/promo_overrides.js", import.meta.url), "utf8").includes("SHARJAH26"), false);
assert.equal(allHasShowCode(screen("#/offers")), false);

function allHasShowCode(html) {
  return html.includes("Показать промокод");
}
assert.equal(OFFERS.find((item) => item.id === "04").countries.includes("JP"), true);
assert.equal(OFFERS.find((item) => item.id === "04").countries.includes("CN"), true);
assert.equal(OFFERS.find((item) => item.id === "24").countries.includes("VE"), true);
assert.equal(OFFERS.find((item) => item.id === "24").countries.includes("CU"), true);
assert.equal(OFFERS.find((item) => item.id === "16").countries.length, 0);
assert.equal(OFFERS.find((item) => item.id === "10").countries.join(","), "RU,GE,KG,UZ");
assert.equal(OFFERS.some((item) => item.type === "avia"), false);

assert.equal(activeOffers(OFFERS, DAY).length, 35);
assert.equal(activeOffers(OFFERS, "2026-12-01").some((item) => item.id === "02"), false);
assert.equal(activeOffers(OFFERS, "2026-12-01").some((item) => item.id === "32"), false);
assert.equal(activeOffers(OFFERS, "2026-12-01").length, 33);
assert.equal(activeOffers(OFFERS, "2027-01-01").length, 5);
assert.equal(offersFor([{ id: "old", type: "hotel", countries: ["AE"], validFrom: "2026-01-01", until: "2026-11-30" }], { today: DAY }).length, 0);
assert.equal(offersFor([{ id: "soon", type: "hotel", countries: ["AE"], validFrom: "2026-12-20", until: "2027-01-31" }], { today: DAY }).length, 0);

const ae = ids(offersFor(OFFERS, { country: "AE", today: DAY }));
assert.equal(ae.includes("02"), true);
assert.equal(ae.includes("04"), false);
assert.equal(ae.indexOf("02") < ae.indexOf("05"), true);
assert.equal(ae.includes("35"), true);

const hotels = ids(offersFor(OFFERS, { type: "hotel", today: DAY }));
assert.equal(hotels.includes("02"), true);
assert.equal(hotels.includes("20"), false);
assert.equal(hotels.includes("35"), false);

const aeHotels = ids(offersFor(OFFERS, { country: "AE", type: "hotel", today: DAY }));
assert.equal(aeHotels.includes("02"), true);
assert.equal(aeHotels.includes("15"), true);
assert.equal(aeHotels.includes("20"), false);
assert.equal(aeHotels.includes("22"), false);
assert.equal(aeHotels.includes("18"), true);
assert.equal(aeHotels.indexOf("02") < aeHotels.indexOf("18"), true);

assert.equal(offersFor(OFFERS, { today: DAY })[0].id, "05");
assert.deepEqual(tripCountryCodes([DEMO_TRIP]), ["CN"]);
const forChinaTrip = ids(offersFor(OFFERS, { tripCountries: ["CN"], today: DAY }));
assert.equal(forChinaTrip.includes("04"), true);
assert.equal(forChinaTrip.includes("02"), false);
assert.equal(forChinaTrip.indexOf("04") < forChinaTrip.indexOf("35"), true);

assert.equal(typeChoices(OFFERS, { today: DAY }).some((item) => item.id === "avia"), false);
assert.equal(countryChoices(OFFERS, { type: "transfer", today: DAY }).length, 0);
assert.equal(countryChoices(OFFERS, { type: "tour", today: DAY }).includes("JP"), false);
assert.equal(countryChoices(OFFERS, { type: "tour", today: DAY }).includes("AE"), true);
assert.equal(countryChoices(OFFERS, { type: "hotel", today: DAY }).includes("JP"), true);

assert.equal(offersCountPhrase(1), "1 акция");
assert.equal(offersCountPhrase(2), "2 акции");
assert.equal(offersCountPhrase(5), "5 акций");
assert.equal(offersCountPhrase(11), "11 акций");
assert.equal(offersCountPhrase(21), "21 акция");
assert.equal(offersCountPhrase(22), "22 акции");
assert.equal(countryOffersLine("china", DAY).phrase, "5 акций для Китая");
assert.equal(countryOffersLine("china", "2027-01-10").phrase, "1 акция для Китая");
assert.equal(countryOffersLine("china", "2026-12-13", [
  { id: "a", countries: ["CN"], validFrom: "2026-01-01", until: "2026-12-31" },
  { id: "b", countries: ["CN"], validFrom: "2026-01-01", until: "2026-12-31" },
]).phrase, "2 акции для Китая");
assert.equal(countryOffersLine("hong_kong", DAY), null);
assert.equal(countryOffersLine("china", "2027-04-01"), null);

const all = screen("#/offers");
assert.equal(offerIds(all)[0], "05");
assert.equal(all.includes(">Авиа<"), false);
assert.match(all, /Реклама\. ООО «Яндекс Вертикали»\. ИНН 7736207543 · erid: 2VtzqvpLetW/);
const brands = new Set(OFFERS.map((item) => item.brand));
for (const brand of brands) {
  assert.equal(typeof ADVERTISERS[brand], "string", brand);
  assert.match(ADVERTISERS[brand], /^Реклама\./, brand);
}
assert.equal(ADVERTISERS.Aviasales, "Реклама. Go Travel Un Limited. ИНН 9909520797");
assert.equal(advertiserLabel("Чужой бренд", "XYZ"), "Реклама · Чужой бренд · erid: XYZ");
assert.equal(
  advertiserLabel("Отелло", "2VtzqwfGFBt"),
  "Реклама. Общество с ограниченной ответственностью \"ДубльГИС\". ИНН 5405276278 · erid: 2VtzqwfGFBt",
);
const fallback = screen("#/offers", {
  offers: [{
    id: "zz",
    brand: "Чужой бренд",
    value: "−1 ₽",
    line: "тест",
    details: "тест",
    type: "hotel",
    countries: [],
    validFrom: "2026-01-01",
    until: "2026-12-31",
    url: "https://example.com/x?erid=XYZ",
    erid: "XYZ",
  }],
});
assert.match(fallback, /Реклама · Чужой бренд · erid: XYZ/);
assert.match(all, /data-shell="offer-link"/);
assert.match(all, /https:\/\/yandex\.tpk\.lv\/EDalCAu1\?erid=2VtzqvpLetW/);

assert.equal(all.includes("без баллов Плюса"), false);
const opened = screen("#/offers", { offerOpen: "05" });
assert.match(opened, /без баллов Плюса/);
assert.match(opened, /aria-expanded="true"/);

const tripDefault = screen("#/offers", { trips: [DEMO_TRIP] });
assert.match(tripDefault, /По странам из ваших поездок/);
assert.equal(offerIds(tripDefault).includes("04"), true);
assert.equal(offerIds(tripDefault).includes("02"), false);
assert.match(tripDefault, /Любая страна/);
assert.equal(offerIds(tripDefault).indexOf("04") < offerIds(tripDefault).indexOf("35"), true);

const japan = screen("#/offers/JP");
assert.equal(offerIds(japan).includes("04"), true);
assert.equal(offerIds(japan).includes("02"), false);
assert.match(japan, /Любая страна/);

const combo = screen("#/offers/AE/hotel");
assert.equal(offerIds(combo).includes("02"), true);
assert.equal(offerIds(combo).includes("20"), false);
assert.equal(offerIds(combo).indexOf("02") < offerIds(combo).indexOf("18"), true);
assert.match(combo, /Любая страна/);
assert.match(combo, /data-path="\/offers\/AE" aria-pressed="true"/);
assert.match(combo, /data-path="\/offers\/VN\/hotel"/);

const tours = screen("#/offers/tour");
assert.equal(tours.includes("/offers/JP/tour"), false);
assert.equal(tours.includes(">Авиа<"), false);
assert.match(tours, /data-path="\/offers\/CN\/tour"/);

const transfers = screen("#/offers/transfer");
assert.equal(transfers.includes("ОАЭ"), false);
assert.match(transfers, /Kiwitaxi/);
assert.equal(transfers.includes(">Авиа<"), false);

const none = screen("#/offers/avia");
assert.equal(none.includes(">Авиа<"), false);
assert.match(none, /Сейчас нет акций по этому фильтру/);
assert.equal(offerIds(none).length, 0);

const buried = screen("#/offers", {
  offers: [
    { id: "old", brand: "Старый", value: "−1 ₽", line: "уже прошло", details: "истёкшие условия", type: "hotel", countries: ["AE"], validFrom: "2026-01-01", until: "2026-11-30", url: "https://example.com/old?erid=OLD", erid: "OLD" },
    { id: "soon", brand: "Ранний", value: "−1 ₽", line: "ещё не началось", details: "будущие условия", type: "hotel", countries: ["AE"], validFrom: "2026-12-20", until: "2027-03-01", url: "https://example.com/soon?erid=SOON", erid: "SOON" },
  ],
});
assert.equal(buried.includes("Старый"), false);
assert.equal(buried.includes("Ранний"), false);

const china = screen("#/guide/china");
assert.match(china, /5 акций для Китая/);
assert.match(china, /data-path="\/guide\/china\/offers"/);
assert.equal(china.includes("пример"), false);
assert.equal(china.includes("ut-offer-card"), false);

const chinaOne = screen("#/guide/china", { today: "2027-01-10" });
assert.match(chinaOne, /1 акция для Китая/);

const chinaNone = screen("#/guide/china", { today: "2027-04-01" });
assert.equal(chinaNone.includes("ut-offer-line"), false);
assert.equal(chinaNone.includes("/guide/china/offers"), false);

const hongKong = screen("#/guide/hong_kong");
assert.equal(hongKong.includes("ut-offer-line"), false);
assert.equal(hongKong.includes("/guide/hong_kong/offers"), false);

const guide = screen("#/guide");
assert.match(guide, /data-path="\/offers"/);
assert.match(guide, />Акции</);

assert.equal(parseShellRoute("#/offers").name, "offers");
assert.equal(parseShellRoute("#/offers/AE/hotel").country, "AE");
assert.equal(parseShellRoute("#/offers/AE/hotel").type, "hotel");
assert.equal(parseShellRoute("#/offers/tour").type, "tour");
assert.equal(parseShellRoute("#/guide/china/offers").name, "offers");
assert.equal(parseShellRoute("#/guide/china/offers").slug, "china");
assert.equal(parseShellRoute("#/guide/china/offers/hotel").type, "hotel");
assert.equal(parseShellRoute("#/guide/china").name, "country");
assert.equal(backTarget(parseShellRoute("#/offers")), "/guide");
assert.equal(backTarget(parseShellRoute("#/guide/thailand/offers")), "/guide/thailand");

function countryFilter(html) {
  const match = html.match(/data-offer-filter="country">([\s\S]*?)<\/div>/);
  return match ? match[1] : "";
}

function filterCodes(html) {
  return [...countryFilter(html).matchAll(/data-path="\/offers\/([A-Z]{2})(?:\/[a-z]+)?"/g)].map((item) => item[1]);
}

function plainOffer(id, code, extra = 0) {
  return {
    id,
    brand: "Бренд",
    value: "−1 ₽",
    line: id,
    details: "условия",
    type: "hotel",
    countries: [code],
    validFrom: "2026-01-01",
    until: "2026-12-31",
    url: `https://example.com/${id}?erid=E${extra}`,
    erid: `E${extra}`,
  };
}

function repeatOffers(code, count, prefix) {
  return Array.from({ length: count }, (_, index) => plainOffer(`${prefix}${index}`, code, index));
}

const foldOffers = [
  ...repeatOffers("CN", 1, "cn"),
  ...repeatOffers("TH", 1, "th"),
  ...repeatOffers("AE", 4, "ae"),
  ...repeatOffers("GE", 2, "ge"),
  ...repeatOffers("RU", 2, "ru"),
  ...repeatOffers("TR", 2, "tr"),
  ...repeatOffers("JP", 1, "jp"),
  ...repeatOffers("VN", 1, "vn"),
];
const foldTrips = [{ country: "Китай" }, { country: "Таиланд" }];
const foldCodes = countryChoices(foldOffers, { today: DAY });
const foldOptions = { offers: foldOffers, today: DAY, tripCountries: ["CN", "TH"] };
assert.deepEqual(countryChipCodes(foldCodes, foldOptions).codes, ["CN", "TH", "AE", "GE", "RU"]);
assert.deepEqual(countryChipCodes(foldCodes, { ...foldOptions, selected: "JP" }).codes, ["CN", "TH", "AE", "GE", "JP"]);
assert.deepEqual(countryChipCodes(foldCodes, { ...foldOptions, selected: "CN" }).codes, ["CN", "TH", "AE", "GE", "RU"]);
assert.deepEqual(countryChipCodes(foldCodes, { ...foldOptions, expanded: true }).codes, foldCodes);

const folded = screen("#/offers", { offers: foldOffers, trips: foldTrips });
assert.deepEqual(filterCodes(folded), ["CN", "TH", "AE", "GE", "RU"]);
assert.match(countryFilter(folded), /Все страны \(8\)/);
assert.equal(countryFilter(folded).includes("Свернуть"), false);
assert.equal(countryFilter(folded).includes(">Япония<"), false);

const pickedCountry = screen("#/offers/JP", { offers: foldOffers, trips: foldTrips });
assert.match(countryFilter(pickedCountry), />Япония</);
assert.equal(countryFilter(pickedCountry).includes(">Россия<"), false);
assert.deepEqual(filterCodes(pickedCountry), ["CN", "TH", "AE", "GE"]);
assert.match(countryFilter(pickedCountry), /Все страны \(8\)/);

const unfolded = screen("#/offers", { offers: foldOffers, trips: foldTrips, offersCountriesOpen: true });
assert.match(countryFilter(unfolded), /Свернуть/);
assert.equal(countryFilter(unfolded).includes("Все страны"), false);
assert.deepEqual(filterCodes(unfolded), foldCodes);

const sixCodes = ["AE", "CN", "GE", "JP", "RU", "TH"];
const sixOffers = sixCodes.map((code, index) => plainOffer(`six${index}`, code));
const sixView = countryChipCodes(countryChoices(sixOffers, { today: DAY }), {
  offers: sixOffers,
  today: DAY,
  tripCountries: ["JP"],
  expanded: true,
});
assert.equal(sixView.toggle, false);
assert.equal(sixView.expanded, false);
assert.deepEqual(sixView.codes, countryChoices(sixOffers, { today: DAY }));
const sixHtml = screen("#/offers", { offers: sixOffers, trips: [{ country: "Япония" }] });
assert.equal(sixHtml.includes("Все страны"), false);
assert.equal(sixHtml.includes("Свернуть"), false);
assert.equal(countryFilter(sixHtml).includes(">Япония<"), true);
assert.equal(countryFilter(sixHtml).includes(">ОАЭ<"), true);

const fiveOffers = sixOffers.slice(0, 5);
const fiveView = countryChipCodes(countryChoices(fiveOffers, { today: DAY }), {
  offers: fiveOffers,
  today: DAY,
});
assert.equal(fiveView.toggle, false);
assert.equal(fiveView.codes.length, 5);

const countryTotal = countryChoices(OFFERS, { today: DAY }).length;
assert.ok(countryTotal > 6);
assert.match(countryFilter(all), new RegExp(`Все страны \\(${countryTotal}\\)`));
assert.equal(countryFilter(all).includes("Свернуть"), false);
assert.equal(countryFilter(all).includes(">Япония<"), false);
assert.match(countryFilter(japan), />Япония</);
const openedCountries = screen("#/offers", { offersCountriesOpen: true });
assert.match(countryFilter(openedCountries), /Свернуть/);
assert.equal(countryFilter(openedCountries).includes(">Япония<"), true);

const pinned = screen("#/guide/china/offers/hotel");
assert.match(pinned, /data-path="\/guide\/china\/offers" aria-pressed="true"/);
assert.equal(offerIds(pinned).includes("04"), true);
assert.equal(offerIds(pinned).includes("24"), false);

const livePlain = {
  id: "zz",
  brand: "Чужой бренд",
  value: "−1 ₽",
  line: "тест",
  details: "тест",
  type: "hotel",
  countries: [],
  validFrom: "2026-01-01",
  until: "2026-12-31",
  url: "https://example.com/x?erid=XYZ",
  erid: "XYZ",
  code: "",
};
assert.equal(screen("#/offers", { offers: [livePlain] }).includes("Показать промокод"), false);
assert.match(screen("#/offers", { offers: [livePlain] }), /Перейти/);

const coded = { ...livePlain, id: "cc", code: "CABINET1", checkedAt: "2026-12-14", codeSource: "кабинет Travelpayouts" };
assert.equal(offerVisibleCode(coded, DAY), "CABINET1");
const codedClosed = screen("#/offers", { offers: [coded] });
assert.match(codedClosed, /Показать промокод/);
assert.equal(codedClosed.includes("CABINET1"), false);
assert.match(codedClosed, /Перейти/);
const codedOpen = screen("#/offers", { offers: [coded], openOfferCodes: { cc: true } });
assert.match(codedOpen, /CABINET1/);
assert.match(codedOpen, /Скопировать/);
assert.match(codedOpen, /Скрыть промокод/);
assert.equal(codedOpen.includes("Показать промокод"), false);
const codedCopied = screen("#/offers", { offers: [coded], openOfferCodes: { cc: true }, copiedOfferId: "cc" });
assert.match(codedCopied, /Скопировано/);

const overridden = withOfferCodes(
  [{ ...livePlain, id: "05", brand: "Яндекс Путешествия", line: "линия", details: "условия" }],
  { "05": { code: "MANUAL05", checkedAt: "2026-12-14", source: "ручной ввод, кабинет Travelpayouts" } },
);
assert.equal(overridden[0].code, "MANUAL05");
assert.equal(overridden[0].brand, "Яндекс Путешествия");
assert.equal(overridden[0].line, "линия");
assert.equal(overridden[0].details, "условия");
assert.equal(overridden[0].erid, "XYZ");
assert.equal(overridden[0].url, livePlain.url);
const overrideHtml = screen("#/offers", {
  offers: [{ ...livePlain, id: "05", brand: "Яндекс Путешествия" }],
  offerCodes: { "05": { code: "MANUAL05", checkedAt: "2026-12-14", source: "ручной ввод, кабинет Travelpayouts" } },
});
assert.match(overrideHtml, /Показать промокод/);
assert.match(overrideHtml, /Яндекс Путешествия/);

const expiredCoded = {
  ...coded,
  id: "oldc",
  brand: "Старый код",
  until: "2026-11-30",
};
assert.equal(offerVisibleCode(expiredCoded, DAY), "");
assert.equal(activeOffers([expiredCoded], DAY).length, 0);
assert.equal(bannerOffer([expiredCoded], DAY), null);
const expiredList = screen("#/offers", { offers: [expiredCoded] });
assert.equal(expiredList.includes("Старый код"), false);
assert.equal(expiredList.includes("Показать промокод"), false);
assert.equal(expiredList.includes("CABINET1"), false);
const expiredHome = screen("#/home", { offers: [expiredCoded] });
assert.equal(expiredHome.includes("home-offer"), false);
assert.equal(expiredHome.includes("CABINET1"), false);
assert.equal(expiredHome.includes("Старый код"), false);
const liveHome = screen("#/home", { offers: [coded] });
assert.match(liveHome, /data-slot="home-offer"/);
assert.match(liveHome, /Показать промокод/);
assert.equal(screen("#/home").includes("home-offer"), false);
assert.equal(screen("#/offers").includes("SHARJAH26"), false);
