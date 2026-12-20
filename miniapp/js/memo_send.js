/** Send a finished PDF to the signed-in Telegram chat. The file is not stored. */

function bytesToBase64(bytes) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function telegramInitData() {
  const tg = globalThis.Telegram && globalThis.Telegram.WebApp;
  return tg && typeof tg.initData === "string" ? tg.initData : "";
}

export async function sendMemoPdf(bytes) {
  const initData = telegramInitData();
  if (!initData) return { delivered: false, reason: "local" };
  const response = await fetch("/api/miniapp/memo", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Telegram-Init-Data": initData,
    },
    body: JSON.stringify({ pdf: bytesToBase64(bytes) }),
  });
  let payload = {};
  try {
    payload = await response.json();
  } catch {
    payload = {};
  }
  if (!response.ok || !payload.delivered) {
    return { delivered: false, reason: payload.reason || "chat" };
  }
  return { delivered: true, reason: "chat" };
}

function feedbackInitData() {
  const initData = telegramInitData();
  if (initData) return initData;
  const host = globalThis.location && globalThis.location.hostname;
  if (host === "localhost" || host === "127.0.0.1") return "dev:1001";
  return "";
}

export async function sendMemoFeedback(payload) {
  const initData = feedbackInitData();
  if (!initData) return { saved: false, error: "Откройте приложение из Telegram, чтобы отправить отзыв." };
  const response = await fetch("/api/miniapp/memo-feedback", {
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
    return { saved: false, error: body.error || "Не удалось отправить отзыв. Попробуйте ещё раз." };
  }
  return { saved: true };
}

export function downloadPdf(bytes, filename) {
  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename || "pamyatka.pdf";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
