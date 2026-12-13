import assert from "node:assert/strict";
import { backTarget, parseShellRoute } from "../miniapp/js/shell_router.js";
import { DEMO_TRIP, renderShell, shellState } from "../miniapp/js/shell_screens.js";
import {
  ADVERTISERS,
  OFFERS,
  activeOffers,
  advertiserLabel,
  countryChoices,
  countryOffersLine,
  offersCountPhrase,
  offersFor,
  tripCountryCodes,
  typeChoices,
} from "../miniapp/js/promo_offers.js";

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
assert.match(combo, /data-path="\/offers\/TH\/hotel"/);

const tours = screen("#/offers/tour");
assert.equal(tours.includes("/offers/JP/tour"), false);
assert.equal(tours.includes(">Авиа<"), false);
assert.match(tours, /data-path="\/offers\/AE\/tour"/);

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

const pinned = screen("#/guide/china/offers/hotel");
assert.match(pinned, /data-path="\/guide\/china\/offers" aria-pressed="true"/);
assert.equal(offerIds(pinned).includes("04"), true);
assert.equal(offerIds(pinned).includes("24"), false);
