/** Runtime Mini App and Telegram bot code must not ship partner ads. */

import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const NEEDLES = ["tp.media", "tpk.lv", "563800", "erid", "ссылки партнёров"];

function walk(dir, files = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const stat = statSync(path);
    if (stat.isDirectory()) walk(path, files);
    else files.push(path);
  }
  return files;
}

function scan(paths) {
  const hits = [];
  for (const path of paths) {
    const text = readFileSync(path, "utf8");
    for (const needle of NEEDLES) {
      if (text.includes(needle)) hits.push(`${path}: ${needle}`);
    }
  }
  return hits;
}

const miniappFiles = walk(join(ROOT, "miniapp")).filter((path) => /\.(js|html|css|json)$/.test(path));
const botFiles = [
  ...walk(join(ROOT, "bot")),
  join(ROOT, "database", "partners.py"),
  join(ROOT, "database", "routes.py"),
  join(ROOT, "database", "route_model.py"),
  join(ROOT, "database", "miniapp_catalog.py"),
  join(ROOT, "database", "knowledge_base.py"),
  join(ROOT, "config", "partners.json"),
];

assert.deepEqual(scan(miniappFiles), []);
assert.deepEqual(scan(botFiles), []);

const landing = readFileSync(join(ROOT, "landing", "index.html"), "utf8");
assert.equal(landing.length > 0, true);
