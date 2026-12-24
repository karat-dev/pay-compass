/** Old offer and promo hashes open Home. Ads sections are gone. */

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

import { DEMO_TRIP, renderShell, shellState } from "../miniapp/js/shell_screens.js";
import { backTarget, parseShellRoute, retiredAdsPath } from "../miniapp/js/shell_router.js";

assert.equal(existsSync(new URL("../miniapp/js/promo_offers.js", import.meta.url)), false);
assert.equal(existsSync(new URL("../miniapp/js/promo_catalog.js", import.meta.url)), false);
assert.equal(existsSync(new URL("../miniapp/js/promo_overrides.js", import.meta.url)), false);

for (const hash of ["#/offers", "#/offers/AE/hotel", "#/promo", "#/guide/china/offers", "#/guide/thailand/offers/hotel"]) {
  assert.equal(retiredAdsPath(hash), true, hash);
  assert.equal(parseShellRoute(hash).name, "home", hash);
}

assert.equal(retiredAdsPath("#/home"), false);
assert.equal(retiredAdsPath("#/guide/china"), false);
assert.equal(backTarget(parseShellRoute("#/offers")), "");

const home = renderShell(shellState({ route: parseShellRoute("#/home"), trips: [DEMO_TRIP] }));
assert.equal(home.includes("data-path=\"/promo\""), false);
assert.equal(home.includes("data-path=\"/offers\""), false);
assert.equal(home.includes("Партнёр"), false);
assert.equal(home.includes("Все промокоды"), false);
assert.equal(home.includes("Все акции"), false);
assert.equal(home.includes("Яндекс Путешествия"), false);

const offers = renderShell(shellState({ route: parseShellRoute("#/offers"), trips: [DEMO_TRIP] }));
assert.match(offers, /Популярные страны/);
assert.equal(offers.includes("Акции"), false);
assert.equal(offers.includes("Показать промокод"), false);

const promo = renderShell(shellState({ route: parseShellRoute("#/promo") }));
assert.match(promo, /Популярные страны/);
assert.equal(promo.includes("Промокоды"), false);

const guide = renderShell(shellState({ route: parseShellRoute("#/guide") }));
assert.equal(guide.includes("data-path=\"/offers\""), false);
assert.equal(guide.includes(">Акции<"), false);

const china = renderShell(shellState({ route: parseShellRoute("#/guide/china") }));
assert.equal(china.includes("акций для"), false);
assert.equal(china.includes("/guide/china/offers"), false);

const shell = readFileSync(new URL("../miniapp/js/shell.js", import.meta.url), "utf8");
assert.match(shell, /retiredAdsPath/);
assert.match(shell, /location\.hash = "#\/"/);
