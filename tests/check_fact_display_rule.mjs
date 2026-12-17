/** One display rule: https source + check date, or our measurement with a date. */

import assert from "node:assert/strict";
import { pinStaleAsOf } from "../miniapp/js/fact_freshness.js";
import {
  lineCheckLabel,
  normalizeFactRecord,
  shouldShowFact,
} from "../miniapp/js/fact_stamp.js";

pinStaleAsOf("2026-12-15");

const https = "https://example.com/fact";

assert.equal(lineCheckLabel({
  sourceUrl: https,
  sourceKind: "official",
  checked: "2026-12-01",
}), "сверено 01.12.2026");
assert.equal(shouldShowFact({
  sourceUrl: https,
  sourceKind: "official",
  checked: "2026-12-01",
}), true);

assert.equal(lineCheckLabel({ sourceUrl: https, sourceKind: "official", checked: "" }), "");
assert.equal(shouldShowFact({ sourceUrl: https, checked: "" }), false);
assert.equal(lineCheckLabel({ sourceKind: "media", checked: "2026-12-03", sourceUrl: "" }), "");
assert.equal(shouldShowFact({
  text: "«Мир» в этой стране не работает.",
  sourceKind: "media",
  checked: "2026-10-13",
  zone: "red",
}), false);
assert.equal(lineCheckLabel({
  sourceKind: "media",
  checked: "2026-10-13",
  zone: "red",
  sectionKey: "2_pay_on_site",
}, "2026-12-15"), "");

assert.equal(lineCheckLabel({
  unverifiedStamp: true,
  sourceKind: "media",
  checked: "2026-12-15",
  zone: "yellow",
}), "");
assert.equal(shouldShowFact({ unverifiedStamp: true, checked: "2026-12-15", text: "обычно принимают" }), false);
assert.equal(lineCheckLabel({
  unverifiedStamp: true,
  sourceUrl: https,
  sourceKind: "official",
  checkedAt: "2026-12-02",
}), "сверено 02.12.2026");

assert.deepEqual(normalizeFactRecord({
  source_url: https,
  date_verified: "2026-11-02",
  sourceHeld: false,
}), {
  source: https,
  checkedAt: "2026-11-02",
  measured: false,
  review: false,
  official: false,
  sourceHeld: false,
  hasHttps: true,
  qualifies: true,
});
assert.equal(normalizeFactRecord({ sourceUrl: https, checked_at: "2026-10-13" }).checkedAt, "2026-10-13");
assert.equal(lineCheckLabel({ source: "http://example.com/a", checked: "2026-12-01", sourceKind: "media" }), "");

assert.equal(lineCheckLabel({
  sourceKind: "media",
  sourceUrl: "",
  sourceHeld: true,
  checked: "2026-12-03",
}), "03.12.2026");
assert.equal(shouldShowFact({ sourceHeld: true, checked: "2026-12-03", sourceKind: "media" }), true);

assert.equal(lineCheckLabel({ sourceKind: "user_screenshot", checked: "2026-10-31", sourceUrl: "" }), "наш замер 31.10.2026");
assert.equal(lineCheckLabel({ sourceKind: "owner", checked: "2026-08-01" }), "наш замер 01.08.2026");
assert.equal(lineCheckLabel({ sourceKind: "map_estimate", checked: "" }), "");
assert.equal(shouldShowFact({ sourceKind: "owner", checked: "" }), false);

assert.equal(lineCheckLabel({ sourceKind: "traveler", checked: "2026-01-02" }), "");
assert.equal(lineCheckLabel({
  sourceKind: "forum",
  checked: "2026-03-04",
  sourceUrl: https,
}), "По опыту путешественников · 04.03.2026");

assert.equal(lineCheckLabel({
  sourceKind: "official",
  sourceUrl: https,
  checked_at: "2026-10-13",
  sectionKey: "2_pay_on_site",
}, "2026-12-15"), "срок сверки истёк · последняя сверка 13.10.2026");
