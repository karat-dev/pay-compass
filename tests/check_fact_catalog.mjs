/** Catalog guard for JS fact catalogs.
 *  Fails when a fact breaks the stamp or scope rules.
 *  Known gaps stay in EXCEPTIONS (id + reason). Do not invent URLs, dates, or fact text.
 *  The list is printed on every run so it stays visible when the test passes.
 */

import assert from "node:assert/strict";
import { PAYMENT_CATALOG } from "../miniapp/js/payment_catalog.js";
import { TRANSPORT_CATALOG } from "../miniapp/js/transport_catalog.js";

/** Same sets as fact_stamp.js: official, measured, traveller reviews. */
const KNOWN_KINDS = new Set([
  "official",
  "traveler",
  "forum",
  "telegram",
  "review",
  "user_report",
  "user_screenshot",
  "owner",
  "own_measurement",
  "owner_measurement",
  "map_estimate",
]);

/** Blocks already built with factsFor: rental and taxi (tariffs + rides). */
const SCOPE_SECTIONS = new Set(["rental", "tariffs", "rides"]);

const DATE_FIELDS = ["checked", "checked_at", "date_verified", "source_date"];

/**
 * Violations left in the catalogs on purpose.
 * A listed id must still fail; an unlisted failure fails the test.
 */
const EXCEPTIONS = [
  {
    id: "pay:5_atms:e8e0b939",
    reason: "нужна ссылка, сверка владельцем",
  },
  {
    id: "china-metro",
    reason: "sourceKind «media» не из известного набора",
  },
  {
    id: "ride:Uber|CN|Beijing/Shanghai",
    reason: "sourceKind пустой, не из известного набора",
  },
  {
    id: "pay:2_pay_on_site:509f4381",
    reason: "sourceKind «media» не из известного набора",
  },
  {
    id: "pay:4_cash_exchange:f3dc9c17",
    reason: "sourceKind «media» не из известного набора",
  },
];

function isFact(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  if (typeof value.id !== "string" || !value.id.trim()) return false;
  return (
    Object.prototype.hasOwnProperty.call(value, "text")
    || value.unknown === true
    || Object.prototype.hasOwnProperty.call(value, "sourceKind")
    || Object.prototype.hasOwnProperty.call(value, "source_kind")
    || Object.prototype.hasOwnProperty.call(value, "zone")
    || Object.prototype.hasOwnProperty.call(value, "checked")
  );
}

function walk(node, scopeRequired, out) {
  if (isFact(node)) {
    out.push({ fact: node, scopeRequired });
    return;
  }
  if (Array.isArray(node)) {
    for (const item of node) walk(item, scopeRequired, out);
    return;
  }
  if (node && typeof node === "object") {
    for (const [key, value] of Object.entries(node)) {
      walk(value, scopeRequired || SCOPE_SECTIONS.has(key), out);
    }
  }
}

function kindOf(fact) {
  return String((fact.sourceKind || fact.source_kind) || "").trim().toLowerCase();
}

function hasCheckDate(fact) {
  return DATE_FIELDS.some((key) => /^\d{4}-\d{2}-\d{2}/.test(String(fact[key] || "")));
}

function problemsOf(fact, scopeRequired) {
  const problems = [];
  // Gap markers are not shown lines. Non-empty text is waived for unknown:true.
  // They carry no date or source kind; those are not invented here.
  if (fact.unknown === true) return problems;

  if (!String(fact.text || "").trim()) problems.push("пустой text");

  const red = String(fact.zone || "") === "red";
  if (!red && !hasCheckDate(fact)) problems.push("нет даты проверки (YYYY-MM-DD) и нет zone:red");

  const kind = kindOf(fact);
  if (!KNOWN_KINDS.has(kind)) problems.push(`sourceKind «${kind}» не из известного набора`);

  if (kind === "official") {
    const url = String(fact.sourceUrl || fact.source_url || "");
    if (!url.startsWith("http")) problems.push("official: sourceUrl не начинается с http");
  }

  if (scopeRequired) {
    const scope = String(fact.scope || "").trim();
    if (scope !== "country" && scope !== "region" && scope !== "city") {
      problems.push("нет scope country|region|city");
    }
    if (scope === "region" && !String(fact.region || "").trim()) problems.push("scope region без region");
    if (scope === "city" && !String(fact.city || "").trim()) problems.push("scope city без city");
    if (!String(fact.country || "").trim()) problems.push("нет country");
  }

  return problems;
}

function collect() {
  const found = [];
  walk(TRANSPORT_CATALOG, false, found);
  walk(PAYMENT_CATALOG, false, found);
  return found;
}

function expectProblem(fact, scopeRequired, needle) {
  const problems = problemsOf(fact, scopeRequired);
  assert.equal(
    problems.some((item) => item.includes(needle)),
    true,
    `${needle} in ${problems.join("; ")}`,
  );
}

const dated = {
  text: "строка",
  sourceKind: "official",
  sourceUrl: "https://example.com/a",
  checked: "2026-12-01",
  zone: "green",
};
expectProblem({ ...dated, id: "blank", text: "  " }, false, "пустой text");
expectProblem({ ...dated, id: "nodate", checked: "" }, false, "нет даты");
assert.deepEqual(problemsOf({ ...dated, id: "red", checked: "", zone: "red" }, false), []);
expectProblem({ ...dated, id: "media", sourceKind: "media" }, false, "не из известного набора");
expectProblem({ ...dated, id: "nourl", sourceUrl: "" }, false, "sourceUrl");
expectProblem({ ...dated, id: "noscope", country: "china" }, true, "scope");
expectProblem({ ...dated, id: "noregion", country: "china", scope: "region" }, true, "region");
expectProblem({ ...dated, id: "nocity", country: "china", scope: "city" }, true, "city");
expectProblem({ ...dated, id: "nocountry", scope: "country" }, true, "country");
assert.deepEqual(problemsOf({ ...dated, id: "ok", country: "china", scope: "country" }, true), []);
assert.deepEqual(problemsOf({ id: "gap", unknown: true }, true), []);
assert.deepEqual(problemsOf({
  id: "card",
  text: "строка",
  sourceKind: "official",
  sourceUrl: "https://example.com/a",
  source_date: "2026-12-01",
  zone: "green",
}, false), []);
assert.deepEqual(problemsOf({
  id: "measured",
  text: "строка",
  sourceKind: "map_estimate",
  checked: "2026-12-01",
  zone: "yellow",
}, false), []);

const facts = collect();
const violations = [];
for (const { fact, scopeRequired } of facts) {
  const problems = problemsOf(fact, scopeRequired);
  if (problems.length) violations.push({ id: fact.id, problems });
}

const byId = new Map(violations.map((item) => [item.id, item]));
const exceptionIds = EXCEPTIONS.map((item) => item.id);
const missing = violations.filter((item) => !exceptionIds.includes(item.id));
const stale = EXCEPTIONS.filter((item) => !byId.has(item.id));

console.log(`fact catalog exceptions (${EXCEPTIONS.length}):`);
for (const item of EXCEPTIONS) {
  const live = byId.get(item.id);
  const detail = live ? live.problems.join("; ") : "сейчас не нарушает правила";
  console.log(`- ${item.id}: ${item.reason} [${detail}]`);
}
const unknownCount = facts.filter(({ fact }) => fact.unknown === true).length;
const scopeCount = facts.filter((item) => item.scopeRequired).length;
console.log(`checked ${facts.length} facts, violations ${violations.length}, unknown gaps ${unknownCount}, scope required ${scopeCount}`);

assert.equal(new Set(exceptionIds).size, exceptionIds.length, "exception ids must be unique");
assert.equal(EXCEPTIONS.every((item) => item.id && item.reason), true, "each exception needs id and reason");
if (missing.length || stale.length) {
  if (missing.length) {
    console.error("unlisted violations:");
    for (const item of missing) console.error(`- ${item.id}: ${item.problems.join("; ")}`);
  }
  if (stale.length) {
    console.error("exceptions that no longer violate:");
    for (const item of stale) console.error(`- ${item.id}: ${item.reason}`);
  }
  process.exit(1);
}
