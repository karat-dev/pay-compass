/** Compact inline airline marks for the Mini App. No remote images: CSP-safe and works offline.
 *  Unknown or empty IATA falls back to a styled 2-letter badge.
 */

import { programInitials } from "./loyalty_catalog.js";
import { esc } from "./ui.js";

const MARKS = {
  TK: { bg: "#C70A0C", fg: "#fff", svg: `<svg viewBox="0 0 40 40" aria-hidden="true"><path fill="#fff" d="M8 22c6-1 11-6 14-12 1 4 1 8-1 12 4-1 8-1 11 1-5 2-9 3-13 3-4 3-8 5-12 6 2-3 3-6 1-10z"/></svg>` },
  VF: { bg: "#E31C23", fg: "#fff", svg: `<svg viewBox="0 0 40 40" aria-hidden="true"><path fill="#fff" d="M10 26 20 10l10 16h-5l-5-8-5 8z"/></svg>` },
  PC: { bg: "#F5C400", fg: "#1a1a1a", svg: `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="9" fill="#1a1a1a"/><path fill="#F5C400" d="M20 13.5 22.2 18h4.6l-3.7 2.8 1.4 4.5L20 22.8 15.5 25.3l1.4-4.5L13.2 18h4.6z"/></svg>` },
  EK: { bg: "#D71921", fg: "#fff", svg: `<svg viewBox="0 0 40 40" aria-hidden="true"><path fill="#fff" d="M8 24c8-10 16-12 24-8-6 1-10 4-13 8 4 0 8 1 11 3-8 1-15 0-22-3z"/></svg>` },
  FZ: { bg: "#00A0DF", fg: "#fff", svg: `<svg viewBox="0 0 40 40" aria-hidden="true"><path fill="#fff" d="M9 21h16l6-6v4l-5 5H9z"/><path fill="#fff" d="M14 25h12l-2 4H12z"/></svg>` },
  QR: { bg: "#5C0632", fg: "#fff", svg: `<svg viewBox="0 0 40 40" aria-hidden="true"><path fill="#fff" d="M20 8c6 4 10 9 10 14 0 5-4 9-10 10-6-1-10-5-10-10 0-5 4-10 10-14zm0 6c-3 2-5 5-5 8s2 5 5 6c3-1 5-3 5-6s-2-6-5-8z"/></svg>` },
  EY: { bg: "#BD8B13", fg: "#fff", svg: `<svg viewBox="0 0 40 40" aria-hidden="true"><path fill="#fff" d="M20 8 24 18h10l-8 6 3 10-9-6-9 6 3-10-8-6h10z"/></svg>` },
  G9: { bg: "#E31C23", fg: "#fff", svg: `<svg viewBox="0 0 40 40" aria-hidden="true"><path fill="#fff" d="M8 22c7-8 17-10 24-6-5 1-8 3-10 6h8l-3 5H12c-2-1-3-3-4-5z"/></svg>` },
  CA: { bg: "#E4002B", fg: "#fff", svg: `<svg viewBox="0 0 40 40" aria-hidden="true"><path fill="#fff" d="M20 7c2 5 3 8 8 10-4 1-6 3-8 7-2-4-4-6-8-7 5-2 6-5 8-10zm-9 18c3 1 6 3 9 7 3-4 6-6 9-7-2 4-3 7-3 10H14c0-3-1-6-3-10z"/></svg>` },
  CZ: { bg: "#009FE3", fg: "#fff", svg: `<svg viewBox="0 0 40 40" aria-hidden="true"><path fill="#fff" d="M7 23c8-2 14-8 17-14 1 5 0 9-2 12 5 0 9 1 12 3-6 3-12 3-17 2-3 3-7 5-11 5 2-3 2-5 1-8z"/></svg>` },
  MU: { bg: "#D0121A", fg: "#fff", svg: `<svg viewBox="0 0 40 40" aria-hidden="true"><path fill="#fff" d="M8 24c6-9 14-13 24-12-6 3-9 7-10 12 4-1 8 0 11 2-7 2-14 1-20-1-2 2-4 3-7 3 1-1 2-3 2-4z"/></svg>` },
  HU: { bg: "#D32F2F", fg: "#fff", svg: `<svg viewBox="0 0 40 40" aria-hidden="true"><path fill="#F6C445" d="M20 8c7 3 11 8 11 14 0 6-5 10-11 11-6-1-11-5-11-11 0-6 4-11 11-14z"/><path fill="#D32F2F" d="M20 13c4 2 6 5 6 9s-2 6-6 7c-4-1-6-3-6-7s2-7 6-9z"/></svg>` },
  SU: { bg: "#002569", fg: "#fff", svg: `<svg viewBox="0 0 40 40" aria-hidden="true"><path fill="#fff" d="M8 21h18l6-7v5l-4 5H8z"/><path fill="#EF3E42" d="M12 26h14l-2 4H10z"/></svg>` },
  TG: { bg: "#4B2E83", fg: "#fff", svg: `<svg viewBox="0 0 40 40" aria-hidden="true"><path fill="#F4C430" d="M20 8c1 4 4 6 8 7-3 2-4 5-4 9 3-1 6 0 8 2-5 2-9 2-12 0-3 2-7 2-12 0 2-2 5-3 8-2 0-4-1-7-4-9 4-1 7-3 8-7z"/></svg>` },
  AK: { bg: "#E31C23", fg: "#fff", svg: `<svg viewBox="0 0 40 40" aria-hidden="true"><path fill="#fff" d="M9 25c5-10 12-14 22-15-5 4-7 8-7 13 4-1 8 0 10 2-6 2-12 2-17 0-2 2-5 3-8 3 1-1 1-2 0-3z"/></svg>` },
  FD: { bg: "#E31C23", fg: "#fff", svg: `<svg viewBox="0 0 40 40" aria-hidden="true"><path fill="#fff" d="M9 25c5-10 12-14 22-15-5 4-7 8-7 13 4-1 8 0 10 2-6 2-12 2-17 0-2 2-5 3-8 3 1-1 1-2 0-3z"/></svg>` },
  CX: { bg: "#006564", fg: "#fff", svg: `<svg viewBox="0 0 40 40" aria-hidden="true"><path fill="#fff" d="M8 22c7-1 12-6 15-12 1 4 0 8-2 11 5 0 9 1 12 3-6 2-11 2-16 1-3 3-6 5-10 5 2-3 2-5 1-8z"/></svg>` },
  W5: { bg: "#1F4E79", fg: "#fff", svg: `<svg viewBox="0 0 40 40" aria-hidden="true"><path fill="#fff" d="M8 23c7-8 16-11 24-8-5 2-8 5-9 9 4 0 8 1 10 3-7 1-13 0-18-2-2 2-5 3-8 3 1-2 1-3 1-5z"/></svg>` },
};

function firstCode(iata) {
  return String(iata || "").toUpperCase().split("/")[0].trim();
}

export function airlineLogoKnown(iata) {
  return Boolean(MARKS[firstCode(iata)]);
}

/** Uniform circular mark. Inline SVG when we have a bundled drawing; otherwise a 2-letter badge. */
export function renderAirlineMark(iata, color) {
  const code = firstCode(iata);
  const initials = programInitials(iata);
  const mark = MARKS[code];
  if (mark) {
    return `<span class="ut-air-mark" data-airline-logo="${esc(code)}" style="background:${esc(mark.bg)};color:${esc(mark.fg)}">${mark.svg}<span class="ut-air-fallback">${esc(initials)}</span></span>`;
  }
  const bg = color || "#5b6475";
  return `<span class="ut-air-mark is-fallback" data-airline-logo="fallback" style="background:${esc(bg)}"><span class="ut-air-fallback is-shown">${esc(initials)}</span></span>`;
}
