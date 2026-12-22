import assert from "node:assert/strict";
import { createMemoryBackend, createPersonalStore } from "../miniapp/js/personal_store.js";
import {
  NOTIFICATION_TYPES,
  defaultNotificationPrefs,
  normalizeSettings,
  notificationPrefsFromSettings,
  notificationSummary,
  revokedPersonal,
  toggleNotificationMaster,
  toggleNotificationType,
} from "../miniapp/js/profile_flow.js";
import { parseShellRoute, backTarget } from "../miniapp/js/shell_router.js";
import { defaultSettings, renderShell, shellState } from "../miniapp/js/shell_screens.js";

assert.equal(NOTIFICATION_TYPES.length, 5);
assert.deepEqual(
  NOTIFICATION_TYPES.map((item) => item.id),
  ["new_country", "new_section", "rules_payment", "flight_change", "passport_expiry"],
);

const fresh = defaultSettings();
assert.equal(fresh.notificationPrefs.enabled, true);
assert.equal(fresh.notificationPrefs.channel, "telegram_bot");
assert.equal(fresh.notifications, "Бот в Telegram · 5 из 5");
for (const item of NOTIFICATION_TYPES) assert.equal(fresh.notificationPrefs.types[item.id], true);

const legacyOff = normalizeSettings({ notifications: "Выключены", language: "Русский" });
assert.equal(legacyOff.notificationPrefs.enabled, false);
assert.equal(legacyOff.notifications, "Выключены");
for (const item of NOTIFICATION_TYPES) assert.equal(legacyOff.notificationPrefs.types[item.id], false);

const legacyOn = normalizeSettings({ notifications: "Изменились правила въезда · пришлём уведомление" });
assert.equal(legacyOn.notificationPrefs.enabled, true);
assert.equal(legacyOn.notifications, "Бот в Telegram · 5 из 5");

const storedWins = normalizeSettings({
  notifications: "Выключены",
  notificationPrefs: {
    enabled: true,
    channel: "telegram_bot",
    types: { new_country: true, new_section: false, rules_payment: true, flight_change: false, passport_expiry: true },
  },
});
assert.equal(storedWins.notificationPrefs.enabled, true);
assert.equal(storedWins.notificationPrefs.types.new_section, false);
assert.equal(storedWins.notifications, "Бот в Telegram · 3 из 5");

assert.equal(notificationSummary(defaultNotificationPrefs()), "Бот в Telegram · 5 из 5");
assert.equal(notificationSummary({ enabled: false, types: defaultNotificationPrefs().types }), "Выключены");
assert.equal(notificationSummary({
  enabled: true,
  types: { new_country: false, new_section: false, rules_payment: false, flight_change: false, passport_expiry: false },
}), "Выключены");

let settings = defaultSettings();
settings = toggleNotificationType(settings, "flight_change");
assert.equal(settings.notificationPrefs.types.flight_change, false);
assert.equal(settings.notifications, "Бот в Telegram · 4 из 5");
settings = toggleNotificationType(settings, "new_country");
settings = toggleNotificationType(settings, "new_section");
settings = toggleNotificationType(settings, "rules_payment");
settings = toggleNotificationType(settings, "passport_expiry");
assert.equal(settings.notifications, "Выключены");
assert.equal(settings.notificationPrefs.enabled, true);

settings = toggleNotificationMaster(settings);
assert.equal(settings.notificationPrefs.enabled, false);
assert.equal(settings.notifications, "Выключены");

settings = toggleNotificationMaster(settings);
assert.equal(settings.notificationPrefs.enabled, true);
assert.equal(settings.notifications, "Бот в Telegram · 5 из 5");

settings = toggleNotificationMaster(settings);
assert.equal(settings.notificationPrefs.enabled, false);
assert.equal(settings.notifications, "Выключены");
assert.equal(settings.notificationPrefs.types.new_country, true);

settings = toggleNotificationType(settings, "passport_expiry");
assert.equal(settings.notificationPrefs.enabled, true);
assert.equal(settings.notificationPrefs.types.passport_expiry, true);
assert.equal(settings.notifications, "Бот в Telegram · 5 из 5");

const unknown = toggleNotificationType(defaultSettings(), "email");
assert.equal(unknown.notifications, "Бот в Telegram · 5 из 5");

const revoked = revokedPersonal({
  trips: [{ destination: "Шанхай" }],
  settings: toggleNotificationMaster(defaultSettings()),
});
assert.equal(revoked.settings.consentAt, "");
assert.equal(revoked.settings.notificationPrefs.enabled, false);
assert.equal(revoked.settings.notifications, "Выключены");
assert.equal(revoked.trips[0].destination, "Шанхай");

const persisted = toggleNotificationType(settings, "passport_expiry");
const store = createPersonalStore({ local: createMemoryBackend(), cloud: null });
await store.write("settings", persisted);
const readBack = await store.read("settings");
assert.equal(readBack.notificationPrefs.types.passport_expiry, false);
assert.equal(readBack.notifications, "Бот в Telegram · 4 из 5");
assert.equal(notificationPrefsFromSettings(readBack).channel, "telegram_bot");

const offScreen = renderShell(shellState({
  route: parseShellRoute("#/settings"),
  settings: { notifications: "Выключены" },
}));
assert.match(offScreen, /Выключены/);
assert.equal(offScreen.includes("Бот в Telegram · 5 из 5"), false);

const detail = renderShell(shellState({
  route: parseShellRoute("#/settings/notifications"),
  settings: { notifications: "Выключены" },
}));
assert.match(detail, /data-shell-screen="settings-notifications"/);
assert.match(detail, /aria-pressed="false"/);
assert.equal(backTarget(parseShellRoute("#/settings/notifications")), "/settings");
