/** Two-page A4 trip memo. The font file is embedded; nothing is sent anywhere from here. */

import { GATHERING_COUNTRY_TEXT } from "./gathering.js";
import { qrMatrix } from "./qr_code.js";

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN_X = 32;
const MARGIN_TOP = 34;
const MARGIN_BOTTOM = 36;
const FACT_SIZE = 8.8;
const FACT_LEAD = 11.4;
const STAMP_SIZE = 7.5;
const STAMP_LEAD = 9.4;
const FACT_GAP = 6;
const SECTION_HEAD = 18;
const SECTION_GAP = 8;
const CARD_PAD_X = 10;
const CARD_PAD_BOTTOM = 8;
const TEXT_INSET = 16;
const COL_GAP = 10;
const VOLUME_TITLES = new Set(["Въезд", "Оплата в стране", "Транспорт"]);

const SECTION_ACCENT = {
  "Въезд": "0.29 0.45 0.72",
  "Оплата в стране": "0.22 0.55 0.42",
  "Связь": "0.45 0.40 0.68",
  "Страховка": "0.28 0.52 0.58",
  "Транспорт": "0.72 0.52 0.28",
};

function tag(view, offset) {
  return String.fromCharCode(view.getUint8(offset), view.getUint8(offset + 1), view.getUint8(offset + 2), view.getUint8(offset + 3));
}

export function parseFont(bytes) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const tables = new Map();
  const count = view.getUint16(4);
  for (let i = 0; i < count; i += 1) {
    const at = 12 + i * 16;
    tables.set(tag(view, at), view.getUint32(at + 8));
  }
  const head = tables.get("head");
  const hhea = tables.get("hhea");
  const maxp = tables.get("maxp");
  const hmtx = tables.get("hmtx");
  const cmap = tables.get("cmap");
  const unitsPerEm = view.getUint16(head + 18);
  const numGlyphs = view.getUint16(maxp + 4);
  const numberOfHMetrics = view.getUint16(hhea + 34);
  const glyphFor = readCmap(view, cmap);
  const widthOf = (gid) => {
    const index = Math.max(0, Math.min(gid, numGlyphs - 1));
    const metric = index < numberOfHMetrics ? index : numberOfHMetrics - 1;
    return view.getUint16(hmtx + metric * 4);
  };
  return { bytes: data, unitsPerEm, glyphFor, widthOf };
}

function readCmap(view, cmap) {
  const subtables = view.getUint16(cmap + 2);
  let format4 = 0;
  for (let i = 0; i < subtables; i += 1) {
    const rec = cmap + 4 + i * 8;
    const platform = view.getUint16(rec);
    const encoding = view.getUint16(rec + 2);
    const offset = cmap + view.getUint32(rec + 4);
    const format = view.getUint16(offset);
    if (format === 4 && (platform === 3 || platform === 0)) format4 = offset;
    if (format === 4 && platform === 3 && encoding === 1) {
      format4 = offset;
      break;
    }
  }
  if (!format4) return () => 0;
  const segCount = view.getUint16(format4 + 6) / 2;
  const endAt = format4 + 14;
  const startAt = endAt + segCount * 2 + 2;
  const deltaAt = startAt + segCount * 2;
  const rangeAt = deltaAt + segCount * 2;
  const ends = [];
  const starts = [];
  const deltas = [];
  const ranges = [];
  for (let i = 0; i < segCount; i += 1) {
    ends.push(view.getUint16(endAt + i * 2));
    starts.push(view.getUint16(startAt + i * 2));
    deltas.push(view.getInt16(deltaAt + i * 2));
    ranges.push(view.getUint16(rangeAt + i * 2));
  }
  return (code) => {
    for (let i = 0; i < segCount; i += 1) {
      if (code > ends[i] || code < starts[i]) continue;
      if (!ranges[i]) return (code + deltas[i]) & 0xffff;
      const index = (rangeAt + i * 2 + ranges[i] + (code - starts[i]) * 2);
      const glyph = view.getUint16(index);
      if (!glyph) return 0;
      return (glyph + deltas[i]) & 0xffff;
    }
    return 0;
  };
}

function asBytes(value) {
  if (!value) return null;
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  return null;
}

function resolveFonts(fontInput) {
  const single = asBytes(fontInput);
  if (single) {
    const regular = parseFont(single);
    return { regular, bold: regular };
  }
  const source = fontInput || {};
  const regularBytes = asBytes(source.regular) || asBytes(source.font);
  if (!regularBytes) throw new Error("font");
  const regular = parseFont(regularBytes);
  const boldBytes = asBytes(source.bold);
  return { regular, bold: boldBytes ? parseFont(boldBytes) : regular };
}

function pdfWidth(font, gid) {
  return Math.round((font.widthOf(gid) * 1000) / font.unitsPerEm);
}

function textWidth(font, text, size) {
  let width = 0;
  for (const char of String(text || "")) {
    const gid = font.glyphFor(char.codePointAt(0));
    if (!gid) continue;
    width += (font.widthOf(gid) * size) / font.unitsPerEm;
  }
  return width;
}

function protectCheckStamp(text) {
  return String(text || "")
    .replace(/(сверено|наш замер|источник от|последняя сверка|По опыту путешественников ·)[ \t\u00A0]+(\d{2}\.\d{2}\.\d{4})/g, "$1\u00A0$2")
    .replace(/[ \t]+—[ \t]+(?=(?:сверено|наш замер|источник от|срок сверки истёк|По опыту путешественников|\d{2}\.\d{2}\.\d{4}))/g, "\u00A0—\u00A0");
}

function wrapText(font, text, size, width) {
  const words = protectCheckStamp(text).split(/[ \t\r\n\f\v]+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (textWidth(font, next, size) <= width) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = word;
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

function factLead(text) {
  const raw = String(text || "");
  const at = raw.indexOf(":");
  if (at <= 0) return { lead: "", rest: raw };
  if (raw.slice(0, at).length > 42) return { lead: "", rest: raw };
  return { lead: raw.slice(0, at + 1), rest: raw.slice(at + 1).trim() };
}

function wrapFact(fonts, text, size, width) {
  const parts = factLead(text);
  const tokens = [];
  if (parts.lead) {
    for (const word of protectCheckStamp(parts.lead).split(/[ \t\r\n\f\v]+/).filter(Boolean)) {
      tokens.push({ word, bold: true });
    }
  }
  if (parts.rest) {
    for (const word of protectCheckStamp(parts.rest).split(/[ \t\r\n\f\v]+/).filter(Boolean)) {
      tokens.push({ word, bold: false });
    }
  }
  const lines = [];
  let current = [];
  let currentW = 0;
  const spaceW = textWidth(fonts.regular, " ", size);
  for (const token of tokens) {
    const font = token.bold ? fonts.bold : fonts.regular;
    const widthOf = textWidth(font, token.word, size);
    const nextW = current.length ? currentW + spaceW + widthOf : widthOf;
    if (current.length && nextW > width) {
      lines.push(current);
      current = [token];
      currentW = widthOf;
      continue;
    }
    current.push(token);
    currentW = nextW;
  }
  if (current.length) lines.push(current);
  return lines.length ? lines : [[]];
}

function hexText(font, text, used) {
  let hex = "";
  for (const char of String(text || "")) {
    const code = char.codePointAt(0);
    const gid = font.glyphFor(code);
    if (!gid) continue;
    used.set(gid, code);
    hex += gid.toString(16).padStart(4, "0");
  }
  return hex;
}

function escapePdf(value) {
  return String(value || "").replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function qrImage(url) {
  const qr = qrMatrix(url);
  if (!qr) return null;
  const quiet = 2;
  const size = qr.size + quiet * 2;
  const rowBytes = Math.ceil(size / 8);
  const bytes = new Uint8Array(rowBytes * size);
  bytes.fill(0xff);
  const setWhite = (x, y, white) => {
    if (white) return;
    const index = y * rowBytes + (x >> 3);
    bytes[index] &= ~(0x80 >> (x & 7));
  };
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const row = y - quiet;
      const col = x - quiet;
      const dark = row >= 0 && col >= 0 && row < qr.size && col < qr.size && qr.modules[row][col];
      setWhite(x, y, !dark);
    }
  }
  return { size, rowBytes, bytes };
}

function sectionFacts(item) {
  if (Array.isArray(item.facts) && item.facts.length) return item.facts;
  return (item.lines || []).map((line) => ({ text: line, stamp: "", zone: "" }));
}

function zoneColor(zone) {
  if (zone === "green") return "0.22 0.62 0.38";
  if (zone === "yellow") return "0.86 0.68 0.18";
  return "";
}

function accentOf(title) {
  return SECTION_ACCENT[title] || "0.62 0.71 0.89";
}

function factBlockHeight(fonts, fact, textW) {
  let height = wrapFact(fonts, fact.text, FACT_SIZE, textW).length * FACT_LEAD;
  if (fact.stamp) height += wrapText(fonts.regular, fact.stamp, STAMP_SIZE, textW).length * STAMP_LEAD;
  return height;
}

function factsAreShort(fonts, facts, cardW) {
  if (facts.length < 2) return false;
  const colW = (cardW - CARD_PAD_X * 2 - COL_GAP) / 2;
  const textW = colW - TEXT_INSET + 4;
  return facts.every((fact) => {
    const lines = wrapFact(fonts, fact.text, FACT_SIZE, textW);
    const stampLines = fact.stamp ? wrapText(fonts.regular, fact.stamp, STAMP_SIZE, textW).length : 0;
    return lines.length <= 2 && stampLines <= 1;
  });
}

function sectionBodyHeight(fonts, item, cardW) {
  const facts = sectionFacts(item);
  const twoCol = factsAreShort(fonts, facts, cardW);
  let height = 8;
  if (twoCol) {
    const colW = (cardW - CARD_PAD_X * 2 - COL_GAP) / 2;
    const textW = colW - TEXT_INSET + 4;
    for (let i = 0; i < facts.length; i += 2) {
      const left = factBlockHeight(fonts, facts[i], textW);
      const right = facts[i + 1] ? factBlockHeight(fonts, facts[i + 1], textW) : 0;
      height += Math.max(left, right);
      if (i + 2 < facts.length) height += FACT_GAP;
    }
  } else {
    const textW = cardW - TEXT_INSET - CARD_PAD_X;
    facts.forEach((fact, index) => {
      height += factBlockHeight(fonts, fact, textW);
      if (index < facts.length - 1) height += FACT_GAP;
    });
  }
  if (item.more) height += 4 + wrapText(fonts.regular, item.more, STAMP_SIZE, cardW - CARD_PAD_X * 2).length * STAMP_LEAD;
  return height + CARD_PAD_BOTTOM;
}

function sectionCardHeight(fonts, item, cardW) {
  return SECTION_HEAD + sectionBodyHeight(fonts, item, cardW);
}

function isCompactSection(item) {
  if (!item || item.kind !== "section") return false;
  if (VOLUME_TITLES.has(item.title)) return false;
  if (item.more) return false;
  const facts = sectionFacts(item);
  if (item.title === "Связь" || item.title === "Страховка") return facts.length <= 2;
  return facts.length <= 2 && facts.every((fact) => String(fact.text || "").length <= 96);
}

function groupSections(sections) {
  const rows = [];
  for (let i = 0; i < sections.length; i += 1) {
    const current = sections[i];
    const next = sections[i + 1];
    if (isCompactSection(current) && isCompactSection(next)) {
      rows.push({ kind: "pair", left: current, right: next });
      i += 1;
    } else {
      rows.push(current);
    }
  }
  return rows;
}

function heroHeight(fonts, item, contentW) {
  const inner = contentW - 20;
  let height = 12;
  height += 12;
  height += wrapText(fonts.bold, item.title, 17, inner).length * 20;
  height += wrapText(fonts.regular, item.meta, 9, inner).length * 12;
  height += 20;
  return height + 8;
}

function warnHeight(fonts, text, contentW) {
  return wrapText(fonts.regular, text, 7.5, contentW - 16).length * 9.5 + 8;
}

function qrsHeight() {
  return 18 + 122 + 10;
}

function sourcesHeight(fonts, item, contentW) {
  const colW = (contentW - 20 - COL_GAP) / 2;
  const left = [];
  for (const row of item.rows) left.push(...wrapText(fonts.regular, `${row.k}: ${row.v}`, 8, colW));
  const right = wrapText(fonts.regular, item.note, 8, colW);
  return 22 + Math.max(left.length, right.length) * 11 + 10;
}

function fillCircle(write, cx, cy, r) {
  const k = 0.5522847498;
  write(`${(cx + r).toFixed(2)} ${cy.toFixed(2)} m\n`);
  write(`${(cx + r).toFixed(2)} ${(cy + k * r).toFixed(2)} ${(cx + k * r).toFixed(2)} ${(cy + r).toFixed(2)} ${cx.toFixed(2)} ${(cy + r).toFixed(2)} c\n`);
  write(`${(cx - k * r).toFixed(2)} ${(cy + r).toFixed(2)} ${(cx - r).toFixed(2)} ${(cy + k * r).toFixed(2)} ${(cx - r).toFixed(2)} ${cy.toFixed(2)} c\n`);
  write(`${(cx - r).toFixed(2)} ${(cy - k * r).toFixed(2)} ${(cx - k * r).toFixed(2)} ${(cy - r).toFixed(2)} ${cx.toFixed(2)} ${(cy - r).toFixed(2)} c\n`);
  write(`${(cx + k * r).toFixed(2)} ${(cy - r).toFixed(2)} ${(cx + r).toFixed(2)} ${(cy - k * r).toFixed(2)} ${(cx + r).toFixed(2)} ${cy.toFixed(2)} c\n`);
  write("f\n");
}

function paintPage(fonts, spec, used) {
  const ops = [];
  const links = [];
  const write = (text) => ops.push(text);
  const color = (rgb) => write(`${rgb} rg\n`);
  const stroke = (rgb) => write(`${rgb} RG\n`);
  const fill = (x, y, w, h) => write(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f\n`);
  const textAt = (x, y, text, size, weight) => {
    const bold = weight === "bold";
    const font = bold ? fonts.bold : fonts.regular;
    const hex = hexText(font, text, bold ? used.bold : used.regular);
    if (!hex) return;
    write("BT\n");
    write(`/${bold ? "F2" : "F1"} ${size.toFixed(2)} Tf\n`);
    write(`1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm\n`);
    write(`<${hex}> Tj\n`);
    write("ET\n");
  };
  const drawMixed = (x, y, tokens, size) => {
    let cursor = x;
    let run = [];
    let runBold = false;
    const flush = () => {
      if (!run.length) return;
      const text = run.join(" ");
      textAt(cursor, y, text, size, runBold ? "bold" : "regular");
      cursor += textWidth(runBold ? fonts.bold : fonts.regular, text, size);
      run = [];
    };
    tokens.forEach((token, index) => {
      if (index && token.bold !== runBold) {
        flush();
        cursor += textWidth(fonts.regular, " ", size);
      }
      if (!run.length) runBold = token.bold;
      run.push(token.word);
    });
    flush();
  };
  color("0.62 0.71 0.89");
  fill(0, PAGE_H - 7, PAGE_W * 0.42, 7);
  color("0.79 0.75 0.89");
  fill(PAGE_W * 0.42, PAGE_H - 7, PAGE_W * 0.28, 7);
  color("0.89 0.84 0.77");
  fill(PAGE_W * 0.7, PAGE_H - 7, PAGE_W * 0.3, 7);
  write("q\n/GS1 gs\n0.42 0.48 0.66 rg\nBT\n/F1 46 Tf\n");
  const radians = (-20 * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  write(`${cos.toFixed(4)} ${sin.toFixed(4)} ${(-sin).toFixed(4)} ${cos.toFixed(4)} 78 470 Tm\n`);
  write(`<${hexText(fonts.regular, "Умный туризм", used.regular)}> Tj\nET\nQ\n`);
  color("0.36 0.40 0.45");
  textAt(MARGIN_X, 18, "Создано в приложении «Умный туризм» · бот @TravelPaymentsGuideBot", 8);
  const botWidth = textWidth(fonts.regular, "@TravelPaymentsGuideBot", 8);
  const botX = MARGIN_X + textWidth(fonts.regular, "Создано в приложении «Умный туризм» · бот ", 8);
  links.push({ x: botX, y: 16, w: botWidth + 2, h: 11, url: spec.botUrl });
  color("0.36 0.40 0.45");
  const pageLabel = `${spec.page} / 2`;
  textAt(PAGE_W - MARGIN_X - textWidth(fonts.regular, pageLabel, 8), 18, pageLabel, 8);
  const drawFact = (x, lineY, fact, textW) => {
    const marker = zoneColor(fact.zone);
    if (marker) {
      color(marker);
      fillCircle(write, x + 8, lineY + 2.4, 2.3);
    }
    const wrapped = wrapFact(fonts, fact.text, FACT_SIZE, textW);
    color("0.10 0.12 0.16");
    let cursor = lineY;
    for (const tokens of wrapped) {
      drawMixed(x + TEXT_INSET - 2, cursor, tokens, FACT_SIZE);
      cursor -= FACT_LEAD;
    }
    if (fact.stamp) {
      color("0.45 0.49 0.54");
      for (const line of wrapText(fonts.regular, fact.stamp, STAMP_SIZE, textW)) {
        textAt(x + TEXT_INSET - 2, cursor + 1.2, line, STAMP_SIZE);
        cursor -= STAMP_LEAD;
      }
    }
    return cursor;
  };
  const paintSection = (item, x, y, cardW, cardH) => {
    const facts = sectionFacts(item);
    color("0.99 0.99 1");
    fill(x, y - cardH, cardW, cardH);
    color("0.96 0.97 0.98");
    fill(x, y - SECTION_HEAD, cardW, SECTION_HEAD);
    color(accentOf(item.title));
    fill(x, y - cardH, 3.2, cardH);
    stroke("0.85 0.87 0.90");
    write("0.7 w\n");
    write(`${x.toFixed(2)} ${(y - cardH).toFixed(2)} ${cardW.toFixed(2)} ${cardH.toFixed(2)} re S\n`);
    color("0.10 0.12 0.16");
    textAt(x + 10, y - 13, item.title, 10.5, "bold");
    if (item.hint && cardW > 220) {
      color("0.45 0.49 0.54");
      textAt(x + cardW - textWidth(fonts.regular, item.hint, 8) - 8, y - 12.5, item.hint, 8);
    }
    const twoCol = factsAreShort(fonts, facts, cardW);
    let lineY = y - SECTION_HEAD - 12;
    if (twoCol) {
      const colW = (cardW - CARD_PAD_X * 2 - COL_GAP) / 2;
      const textW = colW - TEXT_INSET + 4;
      for (let i = 0; i < facts.length; i += 2) {
        const leftH = factBlockHeight(fonts, facts[i], textW);
        const rightH = facts[i + 1] ? factBlockHeight(fonts, facts[i + 1], textW) : 0;
        drawFact(x + CARD_PAD_X - 4, lineY, facts[i], textW);
        if (facts[i + 1]) drawFact(x + CARD_PAD_X + colW + COL_GAP - 4, lineY, facts[i + 1], textW);
        lineY -= Math.max(leftH, rightH);
        if (i + 2 < facts.length) {
          stroke("0.92 0.94 0.96");
          write("0.6 w\n");
          write(`${(x + 8).toFixed(2)} ${(lineY + 3).toFixed(2)} m ${(x + cardW - 8).toFixed(2)} ${(lineY + 3).toFixed(2)} l S\n`);
          lineY -= FACT_GAP;
        }
      }
    } else {
      const textW = cardW - TEXT_INSET - CARD_PAD_X;
      facts.forEach((fact, index) => {
        lineY = drawFact(x, lineY, fact, textW);
        if (index < facts.length - 1) {
          stroke("0.92 0.94 0.96");
          write("0.6 w\n");
          write(`${(x + 8).toFixed(2)} ${(lineY + 2).toFixed(2)} m ${(x + cardW - 8).toFixed(2)} ${(lineY + 2).toFixed(2)} l S\n`);
          lineY -= FACT_GAP;
        }
      });
    }
    if (item.more) {
      lineY -= 2;
      color("0.45 0.49 0.54");
      for (const line of wrapText(fonts.regular, item.more, STAMP_SIZE, cardW - CARD_PAD_X * 2)) {
        textAt(x + CARD_PAD_X, lineY, line, STAMP_SIZE);
        lineY -= STAMP_LEAD;
      }
    }
  };
  let y = PAGE_H - MARGIN_TOP;
  const contentW = PAGE_W - MARGIN_X * 2;
  const colW = (contentW - COL_GAP) / 2;
  for (const item of spec.items) {
    if (item.kind === "brand") {
      color("0.36 0.40 0.45");
      textAt(MARGIN_X, y - 9, item.text, 8);
      y -= 14;
    } else if (item.kind === "hero") {
      const h = heroHeight(fonts, item, contentW);
      color("0.96 0.97 0.99");
      fill(MARGIN_X, y - h, contentW, h);
      stroke("0.85 0.87 0.90");
      write("0.7 w\n");
      write(`${MARGIN_X.toFixed(2)} ${(y - h).toFixed(2)} ${contentW.toFixed(2)} ${h.toFixed(2)} re S\n`);
      color("0.36 0.40 0.45");
      textAt(MARGIN_X + 10, y - 14, item.brand, 8);
      let innerY = y - 32;
      color("0.10 0.12 0.16");
      for (const line of wrapText(fonts.bold, item.title, 17, contentW - 20)) {
        textAt(MARGIN_X + 10, innerY, line, 17, "bold");
        innerY -= 20;
      }
      color("0.29 0.34 0.39");
      for (const line of wrapText(fonts.regular, item.meta, 9, contentW - 20)) {
        textAt(MARGIN_X + 10, innerY, line, 9);
        innerY -= 12;
      }
      let chipX = MARGIN_X + 10;
      for (const chip of item.chips) {
        const w = textWidth(fonts.regular, chip, 8) + 10;
        color("0.90 0.93 0.98");
        fill(chipX, innerY - 12, w, 13);
        color("0.10 0.31 0.59");
        textAt(chipX + 5, innerY - 9, chip, 8);
        chipX += w + 4;
      }
      y -= h + 8;
    } else if (item.kind === "warn") {
      const lines = wrapText(fonts.regular, item.text, 7.5, contentW - 16);
      const h = lines.length * 9.5 + 8;
      color("1 0.97 0.91");
      fill(MARGIN_X, y - h, contentW, h);
      color("0.86 0.68 0.28");
      fill(MARGIN_X, y - h, 3, h);
      color("0.42 0.34 0.16");
      let lineY = y - 11;
      for (const line of lines) {
        textAt(MARGIN_X + 10, lineY, line, 7.5);
        lineY -= 9.5;
      }
      y -= h + 8;
    } else if (item.kind === "section") {
      const h = sectionCardHeight(fonts, item, contentW);
      paintSection(item, MARGIN_X, y, contentW, h);
      y -= h + SECTION_GAP;
    } else if (item.kind === "pair") {
      const h = Math.max(sectionCardHeight(fonts, item.left, colW), sectionCardHeight(fonts, item.right, colW));
      paintSection(item.left, MARGIN_X, y, colW, h);
      paintSection(item.right, MARGIN_X + colW + COL_GAP, y, colW, h);
      y -= h + SECTION_GAP;
    } else if (item.kind === "qrs") {
      color("0.10 0.12 0.16");
      textAt(MARGIN_X, y - 12, item.title || "Официальные ссылки", 10.5, "bold");
      y -= 18;
      const gap = 8;
      const cardW = (contentW - gap * Math.max(0, item.cards.length - 1)) / Math.max(1, item.cards.length);
      const cardH = 122;
      item.cards.forEach((card, index) => {
        const x = MARGIN_X + index * (cardW + gap);
        const image = card.url ? qrImage(card.url) : null;
        const box = 64;
        color("0.96 0.97 0.99");
        fill(x, y - cardH, cardW, cardH);
        stroke("0.85 0.87 0.90");
        write("0.7 w\n");
        write(`${x.toFixed(2)} ${(y - cardH).toFixed(2)} ${cardW.toFixed(2)} ${cardH.toFixed(2)} re S\n`);
        if (image) {
          const name = `Im${spec.images.length}`;
          spec.images.push(image);
          write(`q\n${box} 0 0 ${box} ${(x + (cardW - box) / 2).toFixed(2)} ${(y - 74).toFixed(2)} cm\n/${name} Do\nQ\n`);
          links.push({ x: x + 4, y: y - cardH + 4, w: cardW - 8, h: cardH - 8, url: card.url });
        }
        color("0.10 0.31 0.59");
        const titleLines = wrapText(fonts.regular, card.title, 7.5, cardW - 10).slice(0, 2);
        let titleY = y - 86;
        for (const line of titleLines) {
          textAt(x + 5, titleY, line, 7.5);
          titleY -= 9;
        }
        color("0.45 0.49 0.54");
        textAt(x + 5, y - 112, card.host || "", 7);
      });
      y -= cardH + 10;
    } else if (item.kind === "sources") {
      const colInner = (contentW - 20 - COL_GAP) / 2;
      const left = [];
      for (const row of item.rows) left.push(...wrapText(fonts.regular, `${row.k}: ${row.v}`, 8, colInner));
      const right = wrapText(fonts.regular, item.note, 8, colInner);
      const h = 22 + Math.max(left.length, right.length) * 11 + 10;
      color("0.96 0.97 0.99");
      fill(MARGIN_X, y - h, contentW, h);
      color("0.93 0.95 0.98");
      fill(MARGIN_X, y - 18, contentW, 18);
      stroke("0.85 0.87 0.90");
      write("0.7 w\n");
      write(`${MARGIN_X.toFixed(2)} ${(y - h).toFixed(2)} ${contentW.toFixed(2)} ${h.toFixed(2)} re S\n`);
      color("0.10 0.12 0.16");
      textAt(MARGIN_X + 10, y - 13, item.title, 10.5, "bold");
      let leftY = y - 30;
      color("0.10 0.12 0.16");
      for (const line of left) {
        textAt(MARGIN_X + 10, leftY, line, 8);
        leftY -= 11;
      }
      let rightY = y - 30;
      color("0.45 0.49 0.54");
      for (const line of right) {
        textAt(MARGIN_X + 10 + colInner + COL_GAP, rightY, line, 8);
        rightY -= 11;
      }
      y -= h + 8;
    }
  }
  return { content: ops.join(""), links, images: spec.images };
}

function measureItems(fonts, items) {
  const width = PAGE_W - MARGIN_X * 2;
  const colW = (width - COL_GAP) / 2;
  let height = 0;
  for (const item of items) {
    if (item.kind === "brand") height += 14;
    else if (item.kind === "hero") height += heroHeight(fonts, item, width) + 8;
    else if (item.kind === "warn") height += warnHeight(fonts, item.text, width) + 8;
    else if (item.kind === "section") height += sectionCardHeight(fonts, item, width) + SECTION_GAP;
    else if (item.kind === "pair") {
      height += Math.max(sectionCardHeight(fonts, item.left, colW), sectionCardHeight(fonts, item.right, colW)) + SECTION_GAP;
    } else if (item.kind === "qrs") height += qrsHeight();
    else if (item.kind === "sources") height += sourcesHeight(fonts, item, width) + 8;
  }
  return height;
}

function splitItems(fonts, memo) {
  const header = [
    {
      kind: "hero",
      brand: "Умный туризм · памятка поездки",
      title: memo.title,
      meta: memo.subtitle,
      chips: memo.chips,
    },
    { kind: "warn", text: memo.disclaimer },
  ];
  const sections = groupSections(memo.blocks.map((block) => ({
    kind: "section",
    title: block.title,
    hint: block.hint,
    facts: block.facts,
    more: block.more,
    lines: block.lines,
  })));
  const tail = [];
  if (memo.links.length) {
    tail.push({
      kind: "qrs",
      title: "Официальные ссылки",
      cards: memo.links.slice(0, 4).map((link) => ({
        url: link.url,
        title: link.title,
        host: link.host,
      })),
    });
  } else {
    tail.push({
      kind: "section",
      title: "Полезные сайты",
      hint: "официальные ссылки",
      lines: [GATHERING_COUNTRY_TEXT],
    });
  }
  tail.push({
    kind: "sources",
    title: "Источники и свежесть",
    rows: memo.sourceRows,
    note: memo.footnote,
  });
  const room = PAGE_H - MARGIN_TOP - MARGIN_BOTTOM - 8;
  const first = header.slice();
  const rest = [];
  for (const section of sections) {
    if (measureItems(fonts, first.concat(section)) <= room) first.push(section);
    else rest.push(section);
  }
  const second = [{ kind: "brand", text: "Умный туризм · памятка поездки · лист 2" }].concat(rest, tail);
  if (measureItems(fonts, second) > room) {
    second.splice(1, second.length - 1, {
      kind: "section",
      title: "Состав",
      hint: "",
      lines: ["Подробности не поместились. Откройте источники по ссылкам на этом листе."],
    }, tail[tail.length - 1]);
  }
  return [first, second];
}

function toUnicode(used) {
  const lines = [
    "/CIDInit /ProcSet findresource begin",
    "12 dict begin",
    "begincmap",
    "/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def",
    "/CMapName /Adobe-Identity-UCS def",
    "/CMapType 2 def",
    "1 begincodespacerange",
    "<0000> <FFFF>",
    "endcodespacerange",
  ];
  const pairs = [...used.entries()].sort((a, b) => a[0] - b[0]);
  for (let i = 0; i < pairs.length; i += 100) {
    const chunk = pairs.slice(i, i + 100);
    lines.push(`${chunk.length} beginbfchar`);
    for (const [gid, code] of chunk) {
      lines.push(`<${gid.toString(16).padStart(4, "0")}> <${code.toString(16).padStart(4, "0")}>`);
    }
    lines.push("endbfchar");
  }
  lines.push("endcmap", "CMapName currentdict /CMap defineresource pop", "end", "end");
  return lines.join("\n");
}

function latin1(bytes) {
  let text = "";
  for (let i = 0; i < bytes.length; i += 1) text += String.fromCharCode(bytes[i]);
  return text;
}

function embedFont(add, font, used, baseName, stemV) {
  const widths = [...used.keys()].sort((a, b) => a - b).map((gid) => `${gid} [${pdfWidth(font, gid)}]`).join(" ");
  const fontFile = add(font.bytes);
  const unicode = add(toUnicode(used));
  const descriptor = add(
    `<< /Type /FontDescriptor /FontName /${baseName} /Flags 32 /ItalicAngle 0 /Ascent 928 /Descent -236 /CapHeight 729 /StemV ${stemV} /FontBBox [-1021 -463 1793 1232] /FontFile2 ${fontFile} 0 R >>`,
  );
  const cid = add(
    `<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${baseName} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${descriptor} 0 R /CIDToGIDMap /Identity /DW 500 /W [${widths}] >>`,
  );
  return add(
    `<< /Type /Font /Subtype /Type0 /BaseFont /${baseName} /Encoding /Identity-H /DescendantFonts [${cid} 0 R] /ToUnicode ${unicode} 0 R >>`,
  );
}

async function loadFontFile(name) {
  const url = new URL(`../fonts/${name}`, import.meta.url);
  const response = await fetch(url);
  if (!response.ok) throw new Error("font");
  return new Uint8Array(await response.arrayBuffer());
}

export async function loadMemoFont() {
  const regular = await loadFontFile("DejaVuSans.ttf");
  try {
    const bold = await loadFontFile("DejaVuSans-Bold.ttf");
    return { regular, bold };
  } catch {
    return { regular, bold: regular };
  }
}

export function buildMemoPdf(memo, fontInput) {
  const fonts = resolveFonts(fontInput);
  const used = { regular: new Map(), bold: new Map() };
  const [pageOne, pageTwo] = splitItems(fonts, memo);
  const images = [];
  const painted = [pageOne, pageTwo].map((items, index) => paintPage(fonts, {
    items,
    page: index + 1,
    botUrl: memo.botUrl,
    images,
  }, used));
  const objects = [];
  const add = (body) => {
    objects.push(body);
    return objects.length;
  };
  const type0 = embedFont(add, fonts.regular, used.regular, "DejaVuSans", 80);
  const boldName = fonts.bold === fonts.regular ? "DejaVuSans" : "DejaVuSans-Bold";
  const type0Bold = embedFont(add, fonts.bold, used.bold, boldName, 120);
  const imageIds = images.map((image) => add(image));
  const ext = add("<< /Type /ExtGState /ca 0.055 /CA 0.055 >>");
  const pageIds = [];
  painted.forEach((page, index) => {
    const resources = [`/Font << /F1 ${type0} 0 R /F2 ${type0Bold} 0 R >>`, `/ExtGState << /GS1 ${ext} 0 R >>`];
    if (index === 1 && imageIds.length) {
      const names = imageIds.map((id, imageIndex) => `/Im${imageIndex} ${id} 0 R`).join(" ");
      resources.push(`/XObject << ${names} >>`);
    }
    const content = add(page.content);
    const annots = page.links.map((link) => (
      `<< /Type /Annot /Subtype /Link /Rect [${link.x.toFixed(2)} ${link.y.toFixed(2)} ${(link.x + link.w).toFixed(2)} ${(link.y + link.h).toFixed(2)}] /Border [0 0 0] /A << /S /URI /URI (${escapePdf(link.url)}) >> >>`
    )).join(" ");
    pageIds.push(add(
      `<< /Type /Page /Parent PAGES 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << ${resources.join(" ")} >> /Contents ${content} 0 R /Annots [${annots}] >>`,
    ));
  });
  const pagesId = add(`<< /Type /Pages /Count ${pageIds.length} /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] >>`);
  const catalog = add(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);
  objects[pagesId - 1] = objects[pagesId - 1].replace("PAGES 0 R", `${pagesId} 0 R`);
  pageIds.forEach((id) => {
    objects[id - 1] = objects[id - 1].replace("PAGES 0 R", `${pagesId} 0 R`);
  });
  const chunks = [];
  const offsets = [0];
  const push = (part) => {
    const bytes = typeof part === "string" ? new TextEncoder().encode(part) : part;
    chunks.push(bytes);
  };
  push("%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n");
  objects.forEach((body, index) => {
    offsets.push(chunks.reduce((sum, chunk) => sum + chunk.length, 0));
    const id = index + 1;
    if (body instanceof Uint8Array) {
      push(`${id} 0 obj\n<< /Length ${body.length} >>\nstream\n`);
      push(body);
      push("\nendstream\nendobj\n");
      return;
    }
    if (typeof body === "object" && body.bytes) {
      push(`${id} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${body.size} /Height ${body.size} /ColorSpace /DeviceGray /BitsPerComponent 1 /Length ${body.bytes.length} >>\nstream\n`);
      push(body.bytes);
      push("\nendstream\nendobj\n");
      return;
    }
    const stream = body.startsWith("<<") ? null : body;
    if (stream != null && !body.startsWith("<<")) {
      const raw = new TextEncoder().encode(stream);
      push(`${id} 0 obj\n<< /Length ${raw.length} >>\nstream\n`);
      push(raw);
      push("\nendstream\nendobj\n");
      return;
    }
    push(`${id} 0 obj\n${body}\nendobj\n`);
  });
  const xref = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  let xrefText = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i += 1) xrefText += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  xrefText += `trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  push(xrefText);
  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const out = new Uint8Array(total);
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.length;
  }
  return out;
}

function decodeHex(hex) {
  const chars = [];
  for (let i = 0; i + 1 < hex.length; i += 2) chars.push(parseInt(hex.slice(i, i + 2), 16));
  return chars;
}

function parseCmapBlock(block) {
  const cmap = new Map();
  const bf = /<([0-9A-Fa-f]{4})> <([0-9A-Fa-f]{4})>/g;
  let pair = bf.exec(block);
  while (pair) {
    cmap.set(parseInt(pair[1], 16), parseInt(pair[2], 16));
    pair = bf.exec(block);
  }
  return cmap;
}

export function readMemoPdf(bytes) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const text = latin1(data);
  const pages = (text.match(/\/Type \/Page(?!s)/g) || []).length;
  const links = [];
  const uri = /\/URI \((?:\\\)|[^)])*\)/g;
  let match = uri.exec(text);
  while (match) {
    const raw = match[0].slice(6, -1).replace(/\\([()\\])/g, "$1");
    links.push(raw);
    match = uri.exec(text);
  }
  const cmaps = [];
  const blocks = text.split("begincmap");
  for (let i = 1; i < blocks.length; i += 1) cmaps.push(parseCmapBlock(blocks[i]));
  const fontMaps = {
    F1: cmaps[0] || new Map(),
    F2: cmaps[1] || cmaps[0] || new Map(),
  };
  let visible = "";
  let current = "F1";
  const tokens = /\/(F[12])\s+[\d.]+\s+Tf|<([0-9A-Fa-f]+)>\s*Tj/g;
  let token = tokens.exec(text);
  while (token) {
    if (token[1]) current = token[1];
    else if (token[2]) {
      const cmap = fontMaps[current] || fontMaps.F1;
      const codes = decodeHex(token[2]);
      for (let i = 0; i + 1 < codes.length; i += 2) {
        const gid = (codes[i] << 8) | codes[i + 1];
        const code = cmap.get(gid);
        if (code) visible += String.fromCharCode(code);
      }
      visible += "\n";
    }
    token = tokens.exec(text);
  }
  return { pages, links: [...new Set(links)], text: visible };
}
