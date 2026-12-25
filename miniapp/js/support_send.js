/** Send a Mini App support request. Draft text stays on the device until the server accepts it. */

export const SUPPORT_DRAFT_KEY = "ut.support.draft";
export const SUPPORT_SEEN_KEY = "ut.support.seen";
export const SUPPORT_MAX_CHARS = 2000;
export const SUPPORT_MAX_SCREENSHOT_BYTES = 2 * 1024 * 1024;
export const SUPPORT_MAX_PDF_BYTES = 3 * 1024 * 1024;
export const SUPPORT_MAX_FILES = 4;
export const SUPPORT_SCREENSHOT_TYPES = ["image/png", "image/jpeg", "image/webp"];
export const SUPPORT_PDF_TYPE = "application/pdf";
export const SUPPORT_FILE_ACCEPT = "image/*,application/pdf";

export function telegramInitData() {
  const tg = globalThis.Telegram && globalThis.Telegram.WebApp;
  return tg && typeof tg.initData === "string" ? tg.initData : "";
}

function supportInitData() {
  const initData = telegramInitData();
  if (initData) return initData;
  const host = globalThis.location && globalThis.location.hostname;
  if (host === "localhost" || host === "127.0.0.1") return "dev:1001";
  return "";
}

export function readSupportDraft(storage) {
  try {
    const value = (storage || globalThis.localStorage).getItem(SUPPORT_DRAFT_KEY);
    return typeof value === "string" ? value.slice(0, SUPPORT_MAX_CHARS) : "";
  } catch {
    return "";
  }
}

export function writeSupportDraft(text, storage) {
  const value = String(text || "").slice(0, SUPPORT_MAX_CHARS);
  try {
    const box = storage || globalThis.localStorage;
    if (value) box.setItem(SUPPORT_DRAFT_KEY, value);
    else box.removeItem(SUPPORT_DRAFT_KEY);
  } catch {
    /* the draft is optional in private mode */
  }
  return value;
}

export function clearSupportDraft(storage) {
  writeSupportDraft("", storage);
}

function supportStorage(storage) {
  return storage || globalThis.localStorage;
}

export function readSupportSeen(storage) {
  try {
    const raw = supportStorage(storage).getItem(SUPPORT_SEEN_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function writeSupportSeen(map, storage) {
  try {
    supportStorage(storage).setItem(SUPPORT_SEEN_KEY, JSON.stringify(map && typeof map === "object" ? map : {}));
  } catch {
    /* seen marks are optional in private mode */
  }
  return map;
}

export function markSupportTicketSeen(ticketId, stamp, storage) {
  const id = String(ticketId || "");
  if (!id) return readSupportSeen(storage);
  const map = { ...readSupportSeen(storage) };
  map[id] = {
    at: stamp && stamp.at ? String(stamp.at) : "",
    id: stamp && stamp.id != null ? String(stamp.id) : "",
  };
  return writeSupportSeen(map, storage);
}

function stampMs(value) {
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? time : 0;
}

export function supportTicketUnread(ticket, seen) {
  if (!ticket || !ticket.id) return false;
  const mark = seen && typeof seen === "object" ? seen[String(ticket.id)] : null;
  const adminAt = ticket.last_admin_message_at || "";
  const adminId = ticket.last_admin_message_id;
  if (!adminAt && (adminId == null || adminId === "")) {
    return ticket.status === "waiting_user" && !mark;
  }
  if (!mark) return true;
  if (adminId != null && adminId !== "" && mark.id && String(adminId) !== String(mark.id)) {
    return stampMs(adminAt) >= stampMs(mark.at);
  }
  return stampMs(adminAt) > stampMs(mark.at);
}

export function unreadSupportCount(tickets, seen) {
  return (Array.isArray(tickets) ? tickets : []).filter((ticket) => supportTicketUnread(ticket, seen)).length;
}

export function latestSupportStamp(messages) {
  const list = Array.isArray(messages) ? messages : [];
  const last = list[list.length - 1] || {};
  return { at: last.created_at || "", id: last.id };
}

function fileKind(file) {
  const type = String(file && file.type || "").toLowerCase();
  const name = String(file && file.name || "").toLowerCase();
  if (type === SUPPORT_PDF_TYPE || name.endsWith(".pdf")) return "pdf";
  if (SUPPORT_SCREENSHOT_TYPES.includes(type) || /\.(png|jpe?g|webp)$/.test(name)) return "image";
  return "";
}

export function screenshotError(file) {
  if (!file) return "";
  const kind = fileKind(file);
  if (kind === "pdf") {
    if (Number(file.size) > SUPPORT_MAX_PDF_BYTES) {
      return "PDF слишком большой. Прикрепите файл до 3 МБ.";
    }
    return "";
  }
  if (kind !== "image") {
    return "Прикрепите изображение PNG, JPEG, WebP или PDF.";
  }
  if (Number(file.size) > SUPPORT_MAX_SCREENSHOT_BYTES) {
    return "Скриншот слишком большой. Прикрепите файл до 2 МБ.";
  }
  return "";
}

export function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("read"));
    reader.readAsDataURL(file);
  });
}

function dataUrlBytes(dataUrl) {
  const comma = String(dataUrl || "").indexOf(",");
  if (comma < 0) return 0;
  const encoded = dataUrl.slice(comma + 1).replace(/\s+/g, "");
  return Math.floor((encoded.length * 3) / 4);
}

export async function compressScreenshot(file) {
  const kind = fileKind(file);
  const problem = screenshotError(file);
  if (!file) return { error: "Прикрепите изображение PNG, JPEG, WebP или PDF." };
  if (kind === "pdf") {
    if (problem) return { error: problem };
    const dataUrl = await readFileAsDataUrl(file);
    if (dataUrlBytes(dataUrl) > SUPPORT_MAX_PDF_BYTES) {
      return { error: "PDF слишком большой. Прикрепите файл до 3 МБ." };
    }
    const typed = dataUrl.startsWith("data:application/pdf")
      ? dataUrl
      : `data:application/pdf;base64,${dataUrl.split(",")[1] || ""}`;
    return { dataUrl: typed, name: file.name || "document.pdf", type: SUPPORT_PDF_TYPE };
  }
  if (problem && kind !== "image") {
    return { error: problem };
  }
  if (Number(file.size) <= SUPPORT_MAX_SCREENSHOT_BYTES) {
    const dataUrl = await readFileAsDataUrl(file);
    if (dataUrlBytes(dataUrl) > SUPPORT_MAX_SCREENSHOT_BYTES) {
      return { error: "Скриншот слишком большой. Прикрепите файл до 2 МБ." };
    }
    return { dataUrl, name: file.name || "screenshot", type: file.type || "image/jpeg" };
  }
  if (typeof document === "undefined" || typeof Image === "undefined") {
    return { error: "Скриншот слишком большой. Прикрепите файл до 2 МБ." };
  }
  const source = await readFileAsDataUrl(file);
  const image = await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("image"));
    img.src = source;
  }).catch(() => null);
  if (!image) return { error: "Не удалось прочитать скриншот. Попробуйте другой файл." };
  const canvas = document.createElement("canvas");
  const maxSide = 1600;
  const scale = Math.min(1, maxSide / Math.max(image.width || 1, image.height || 1));
  canvas.width = Math.max(1, Math.round((image.width || 1) * scale));
  canvas.height = Math.max(1, Math.round((image.height || 1) * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return { error: "Скриншот слишком большой. Прикрепите файл до 2 МБ." };
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  let quality = 0.82;
  let dataUrl = canvas.toDataURL("image/jpeg", quality);
  while (dataUrlBytes(dataUrl) > SUPPORT_MAX_SCREENSHOT_BYTES && quality > 0.45) {
    quality -= 0.12;
    dataUrl = canvas.toDataURL("image/jpeg", quality);
  }
  if (dataUrlBytes(dataUrl) > SUPPORT_MAX_SCREENSHOT_BYTES) {
    return { error: "Скриншот слишком большой. Прикрепите файл до 2 МБ." };
  }
  const base = String(file.name || "screenshot").replace(/\.[^.]+$/, "");
  return { dataUrl, name: `${base || "screenshot"}.jpg`, type: "image/jpeg" };
}

export function supportTextError(text) {
  const value = String(text || "").trim();
  if (!value) return "Напишите, что случилось.";
  if (value.length > SUPPORT_MAX_CHARS) return "Сократите обращение до 2000 символов.";
  return "";
}

export function supportAttachmentsPayload(files) {
  const list = Array.isArray(files) ? files.filter((item) => item && item.dataUrl) : [];
  const attachments = list.slice(0, SUPPORT_MAX_FILES).map((item) => ({
    data_url: item.dataUrl,
    name: item.name || "file",
  }));
  const payload = {};
  if (attachments.length) {
    payload.attachments = attachments;
    payload.screenshot_data_url = attachments[0].data_url;
    payload.screenshot_name = attachments[0].name;
  }
  return payload;
}

export async function sendSupportRequest(payload) {
  const initData = supportInitData();
  if (!initData) {
    return { saved: false, error: "Откройте приложение из Telegram, чтобы отправить обращение." };
  }
  const response = await fetch("/api/miniapp/support", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Telegram-Init-Data": initData,
    },
    body: JSON.stringify(payload || {}),
  });
  let body = {};
  try {
    body = await response.json();
  } catch {
    body = {};
  }
  if (!response.ok) {
    return { saved: false, error: body.error || "Не удалось отправить обращение. Попробуйте ещё раз." };
  }
  return { saved: true, support: body.support || null };
}

async function supportFetch(path, options) {
  const initData = supportInitData();
  if (!initData) {
    return { ok: false, error: "Откройте приложение из Telegram, чтобы открыть переписку." };
  }
  const headers = {
    "X-Telegram-Init-Data": initData,
    ...(options && options.headers ? options.headers : {}),
  };
  const response = await fetch(path, { ...(options || {}), headers });
  const type = String(response.headers.get("Content-Type") || "");
  if (type.startsWith("image/") || type.startsWith("application/pdf")) {
    if (!response.ok) return { ok: false, error: "Не удалось загрузить файл." };
    const blob = await response.blob();
    return { ok: true, blob, mime: type };
  }
  let body = {};
  try {
    body = await response.json();
  } catch {
    body = {};
  }
  if (!response.ok) {
    return { ok: false, error: body.error || "Не удалось выполнить запрос. Попробуйте ещё раз." };
  }
  return { ok: true, body };
}

export async function fetchSupportList() {
  return supportFetch("/api/miniapp/support-list", { method: "GET" });
}

export async function fetchSupportThread(id) {
  const ticketId = encodeURIComponent(String(id || ""));
  return supportFetch(`/api/miniapp/support-thread?id=${ticketId}`, { method: "GET" });
}

export async function sendSupportReply(payload) {
  return supportFetch("/api/miniapp/support-reply", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload || {}),
  });
}

export async function closeSupportTicket(id) {
  return supportFetch("/api/miniapp/support-close", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id }),
  });
}

export async function reopenSupportTicket(id) {
  return supportFetch("/api/miniapp/support-reopen", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id }),
  });
}

const supportMediaCache = new Map();
const supportMediaPending = new Map();

export function cachedSupportMediaUrl(messageId) {
  return supportMediaCache.get(String(messageId || "")) || "";
}

export async function fetchSupportMedia(messageId) {
  const key = String(messageId || "");
  const cached = supportMediaCache.get(key);
  if (cached) return { ok: true, url: cached, cached: true };
  if (supportMediaPending.has(key)) return supportMediaPending.get(key);
  const pending = (async () => {
    const id = encodeURIComponent(key);
    const result = await supportFetch(`/api/miniapp/support-media?message_id=${id}`, { method: "GET" });
    if (result.ok && result.blob) {
      const url = URL.createObjectURL(result.blob);
      supportMediaCache.set(key, url);
      return { ok: true, url, blob: result.blob, mime: result.mime || "" };
    }
    return result;
  })();
  supportMediaPending.set(key, pending);
  try {
    return await pending;
  } finally {
    supportMediaPending.delete(key);
  }
}

export async function downloadSupportPdf(messageId) {
  const result = await fetchSupportMedia(messageId);
  if (!result.ok) return result;
  const blob = result.blob || (result.url ? await fetch(result.url).then((item) => item.blob()) : null);
  if (!blob) return { ok: false, error: "Не удалось скачать PDF." };
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "document.pdf";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { ok: true };
}
