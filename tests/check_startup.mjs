import assert from "node:assert/strict";
import { startShell } from "../miniapp/js/shell.js";

function memoryStorage(seed = {}) {
  const box = new Map(Object.entries(seed));
  return {
    getItem(key) {
      return box.has(key) ? box.get(key) : null;
    },
    setItem(key, value) {
      box.set(key, String(value));
    },
    removeItem(key) {
      box.delete(key);
    },
  };
}

function installDom(storage) {
  const listeners = { hashchange: [] };
  const root = {
    innerHTML: "",
    contains() { return true; },
    addEventListener() {},
    querySelector() { return null; },
  };
  globalThis.localStorage = storage;
  globalThis.location = { hash: "#/home", search: "", hostname: "127.0.0.1" };
  globalThis.document = {
    body: { classList: { add() {} } },
    documentElement: { dataset: {} },
    querySelector() { return null; },
  };
  globalThis.window = globalThis;
  globalThis.window.scrollTo = () => {};
  globalThis.window.addEventListener = (name, fn) => {
    if (!listeners[name]) listeners[name] = [];
    listeners[name].push(fn);
  };
  return root;
}

const storage = memoryStorage({
  "ut.personal.trips": JSON.stringify([{
    id: "trip-local",
    origin: "Москва",
    destination: "Казань",
    country: "Россия",
    depart: "2026-12-12",
    ret: "2026-12-20",
    checks: [],
    flights: [],
  }]),
  "ut.onboarding.seen": "1",
});
const root = installDom(storage);
globalThis.Telegram = {
  WebApp: {
    initData: "query_id=hang",
    initDataUnsafe: {},
    ready() {},
    expand() {},
    setHeaderColor() {},
    setBackgroundColor() {},
    BackButton: { show() {}, hide() {}, onClick() {} },
    CloudStorage: {
      getItem() {},
      getItems() {},
      setItem(_key, _value, cb) { if (cb) cb(null); },
      removeItem(_key, cb) { if (cb) cb(null); },
    },
  },
};

const started = Date.now();
await startShell(root);
const elapsed = Date.now() - started;
assert.equal(elapsed < 400, true, `startShell waited ${elapsed}ms`);
assert.match(root.innerHTML, /Казань/);
assert.equal(root.innerHTML.includes("Открываем Умный туризм"), false);

console.log("startup ok");
