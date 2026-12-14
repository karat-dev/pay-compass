/** Stale-check ages. Each approved fact type at threshold − 1, at the threshold, and one day past. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  STALE_THRESHOLDS,
  checkAgeDays,
  classWindowDaysTable,
  factTypeOf,
  isFactStale,
  staleThresholdDays,
} from "../miniapp/js/fact_freshness.js";

const config = JSON.parse(readFileSync(new URL("../config/trust_config.json", import.meta.url), "utf8"));
const classes = config.volatility.classes;
const windows = classWindowDaysTable();

for (const [name, spec] of Object.entries(classes)) {
  assert.equal(windows[name], spec.window_days, name);
}

assert.equal(classes.medium.window_days * 2, STALE_THRESHOLDS.local_card);
assert.equal(classes.medium.window_days * 2, STALE_THRESHOLDS.cash_exchange);
assert.equal(classes.transfer_price_schedule.window_days * 2, STALE_THRESHOLDS.transfer_price_schedule);
assert.notEqual(classes.fast.window_days * 2, STALE_THRESHOLDS.on_site);
assert.notEqual(classes.fast.window_days * 2, STALE_THRESHOLDS.atm);
assert.notEqual(classes.fast.window_days * 2, STALE_THRESHOLDS.wallet_qr);
assert.notEqual(classes.bank_procedure.window_days * 2, STALE_THRESHOLDS.bank_procedure);
assert.notEqual(classes.slow.window_days * 2, STALE_THRESHOLDS.entry);
assert.notEqual(classes.slow.window_days * 2, STALE_THRESHOLDS.risk);
assert.notEqual(classes.slow.window_days * 2, STALE_THRESHOLDS.tax_free);
assert.notEqual(classes.transfer_travel_time.window_days * 2, STALE_THRESHOLDS.travel_time);

const AS_OF = "2026-12-15";

const samples = {
  on_site: { sectionKey: "2_pay_on_site" },
  atm: { sectionKey: "5_atms" },
  wallet_qr: { sectionKey: "3_local_wallets_cards", subsection: "wallets" },
  local_card: { sectionKey: "3_local_wallets_cards", subsection: "local_card" },
  cash_exchange: { sectionKey: "4_cash_exchange" },
  transfer_price_schedule: { transfer_measure: "price_schedule" },
  bank_procedure: { instructionId: "tbc_georgia" },
  entry: { topic: "visa" },
  risk: { sectionKey: "7_risks" },
  tax_free: { sectionKey: "8_tax_free" },
  travel_time: { transfer_measure: "travel_time" },
};

function shift(iso, days) {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

for (const [type, base] of Object.entries(samples)) {
  const threshold = STALE_THRESHOLDS[type];
  assert.equal(factTypeOf(base), type, type);
  assert.equal(staleThresholdDays(base), threshold, type);
  for (const delta of [-1, 0, 1]) {
    const age = threshold + delta;
    const fact = { ...base, checked_at: shift(AS_OF, -age) };
    assert.equal(checkAgeDays(fact, AS_OF), age, `${type} age`);
    assert.equal(isFactStale(fact, AS_OF), delta > 0, `${type} at ${delta}`);
  }
}

const checkedLater = {
  sectionKey: "5_atms",
  date_verified: "2024-02-22",
  checked_at: "2026-12-03",
  source_date: "2024-02-22",
};
assert.equal(isFactStale(checkedLater, AS_OF), false);

const mediumOnly = { sectionKey: "6_transport", checked_at: shift(AS_OF, -(classes.medium.window_days * 2)) };
assert.equal(factTypeOf(mediumOnly), "");
assert.equal(staleThresholdDays(mediumOnly), classes.medium.window_days * 2);
assert.equal(isFactStale(mediumOnly, AS_OF), false);
assert.equal(isFactStale({ ...mediumOnly, checked_at: shift(AS_OF, -(classes.medium.window_days * 2 + 1)) }, AS_OF), true);
