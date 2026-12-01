/** Country → region → city fact layering.
 *  City facts with the same key (or overrides) replace the broader line.
 *  Blank lines and unstamped non-red lines are left out.
 */

import { shouldShowFact } from "./fact_stamp.js";

function norm(value) {
  return String(value || "").trim();
}

function sameCountry(fact, country) {
  const factCountry = norm(fact.country);
  if (!country || !factCountry) return true;
  return factCountry === country;
}

function applies(fact, query) {
  if (!fact || fact.unknown) return false;
  if (!sameCountry(fact, norm(query.country))) return false;
  const scope = norm(fact.scope);
  if (scope === "country") return true;
  if (scope === "region") return Boolean(norm(query.region)) && norm(fact.region) === norm(query.region);
  if (scope === "city") return Boolean(norm(query.city)) && norm(fact.city) === norm(query.city);
  return false;
}

function keysOf(fact) {
  const keys = [];
  const own = norm(fact.key);
  if (own) keys.push(own);
  const overrides = fact.overrides;
  if (Array.isArray(overrides)) {
    for (const item of overrides) {
      const key = norm(item);
      if (key) keys.push(key);
    }
  } else {
    const key = norm(overrides);
    if (key) keys.push(key);
  }
  return keys;
}

/** Country + matching region + matching city, after a city key wins and shouldShowFact. */
export function factsFor(list, query) {
  const scopeQuery = query || {};
  const matched = (Array.isArray(list) ? list : []).filter((fact) => (
    applies(fact, scopeQuery) && norm(fact.text) && shouldShowFact(fact)
  ));
  const cityKeys = new Set();
  for (const fact of matched) {
    if (norm(fact.scope) !== "city") continue;
    for (const key of keysOf(fact)) cityKeys.add(key);
  }
  if (!cityKeys.size) return matched;
  return matched.filter((fact) => {
    if (norm(fact.scope) === "city") return true;
    return !keysOf(fact).some((key) => cityKeys.has(key));
  });
}
