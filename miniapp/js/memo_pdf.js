/** Two-page A4 trip memo. The font file is embedded; nothing is sent anywhere from here. */

import { GATHERING_COUNTRY_TEXT } from "./gathering.js";
import { qrMatrix } from "./qr_code.js";

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN_X = 32;
const MARGIN_TOP = 34;
const MARGIN_BOTTOM = 36;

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
    .replace(/(сверено|наш замер|источник от|последняя сверка|По опыту путешественников ·)[ \t]+(\d{2}\.\d{2}\.\d{4})/g, "$1\u00A0$2")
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

function paintPage(font, spec, used) {
  const ops = [];
  const links = [];
  const write = (text) => ops.push(text);
  const color = (rgb) => write(`${rgb} rg\n`);
  const fill = (x, y, w, h) => write(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f\n`);
  const textAt = (x, y, text, size) => {
    const hex = hexText(font, text, used);
    if (!hex) return;
    write("BT\n");
    write(`/F1 ${size.toFixed(2)} Tf\n`);
    write(`1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm\n`);
    write(`<${hex}> Tj\n`);
    write("ET\n");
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
  write(`<${hexText(font, "Умный туризм", used)}> Tj\nET\nQ\n`);
  color("0.36 0.40 0.45");
  textAt(MARGIN_X, 18, "Создано в приложении «Умный туризм» · бот @TravelPaymentsGuideBot", 8);
  const botWidth = textWidth(font, "@TravelPaymentsGuideBot", 8);
  const botX = MARGIN_X + textWidth(font, "Создано в приложении «Умный туризм» · бот ", 8);
  links.push({ x: botX, y: 16, w: botWidth + 2, h: 11, url: spec.botUrl });
  color("0.36 0.40 0.45");
  const pageLabel = `${spec.page} / 2`;
  textAt(PAGE_W - MARGIN_X - textWidth(font, pageLabel, 8), 18, pageLabel, 8);
  let y = PAGE_H - MARGIN_TOP;
  const contentW = PAGE_W - MARGIN_X * 2;
  for (const item of spec.items) {
    if (item.kind === "brand") {
      color("0.36 0.40 0.45");
      textAt(MARGIN_X, y - 9, item.text, 8);
      y -= 14;
    } else if (item.kind === "title") {
      color("0.10 0.12 0.16");
      textAt(MARGIN_X, y - 16, item.text, 15);
      y -= 20;
    } else if (item.kind === "meta") {
      color("0.29 0.34 0.39");
      for (const line of wrapText(font, item.text, 9, contentW)) {
        textAt(MARGIN_X, y - 11, line, 9);
        y -= 12;
      }
    } else if (item.kind === "chips") {
      let x = MARGIN_X;
      for (const chip of item.chips) {
        const w = textWidth(font, chip, 8) + 10;
        color("0.93 0.95 0.99");
        fill(x, y - 14, w, 13);
        color("0.10 0.31 0.59");
        textAt(x + 5, y - 11, chip, 8);
        x += w + 4;
      }
      y -= 20;
    } else if (item.kind === "warn") {
      const lines = wrapText(font, item.text, 8, contentW - 12);
      const h = lines.length * 11 + 8;
      color("1 0.97 0.91");
      fill(MARGIN_X, y - h, contentW, h);
      color("0.29 0.24 0.13");
      let lineY = y - 14;
      for (const line of lines) {
        textAt(MARGIN_X + 6, lineY, line, 8);
        lineY -= 11;
      }
      y -= h + 6;
    } else if (item.kind === "section") {
      const body = [];
      for (const line of item.lines) body.push(...wrapText(font, line, 9, contentW - 12));
      const h = 16 + body.length * 12 + 6;
      color("0.93 0.95 0.98");
      fill(MARGIN_X, y - 16, contentW, 16);
      color("0.62 0.71 0.89");
      fill(MARGIN_X, y - 16, 3, 16);
      color("0.10 0.12 0.16");
      textAt(MARGIN_X + 8, y - 12, item.title, 10);
      if (item.hint) {
        color("0.36 0.40 0.45");
        textAt(PAGE_W - MARGIN_X - textWidth(font, item.hint, 8) - 6, y - 11, item.hint, 8);
      }
      color("0.77 0.79 0.83");
      write(`${MARGIN_X.toFixed(2)} ${(y - h).toFixed(2)} ${contentW.toFixed(2)} ${h.toFixed(2)} re S\n`);
      let lineY = y - 28;
      color("0.10 0.12 0.16");
      for (const line of body) {
        textAt(MARGIN_X + 8, lineY, line, 9);
        lineY -= 12;
      }
      y -= h + 6;
    } else if (item.kind === "qrs") {
      const cardW = (contentW - 12) / Math.max(1, item.cards.length);
      item.cards.forEach((card, index) => {
        const x = MARGIN_X + index * (cardW + 4);
        const image = card.url ? qrImage(card.url) : null;
        const box = 62;
        color("1 1 1");
        fill(x, y - 108, cardW, 108);
        color("0.77 0.79 0.83");
        write(`${x.toFixed(2)} ${(y - 108).toFixed(2)} ${cardW.toFixed(2)} 108 re S\n`);
        if (image) {
          const name = `Im${spec.images.length}`;
          spec.images.push(image);
          write(`q\n${box} 0 0 ${box} ${(x + (cardW - box) / 2).toFixed(2)} ${(y - 70).toFixed(2)} cm\n/${name} Do\nQ\n`);
          links.push({ x: x + 4, y: y - 104, w: cardW - 8, h: 96, url: card.url });
        }
        color("0.10 0.31 0.59");
        const titleLines = wrapText(font, card.title, 7.5, cardW - 8).slice(0, 2);
        let titleY = y - 80;
        for (const line of titleLines) {
          textAt(x + 4, titleY, line, 7.5);
          titleY -= 9;
        }
        color("0.36 0.40 0.45");
        textAt(x + 4, y - 100, card.host || "", 7);
      });
      y -= 114;
    } else if (item.kind === "sources") {
      color("0.10 0.12 0.16");
      textAt(MARGIN_X, y - 12, item.title, 10);
      y -= 18;
      for (const row of item.rows) {
        const line = `${row.k}: ${row.v}`;
        color("0.10 0.12 0.16");
        for (const part of wrapText(font, line, 8, contentW)) {
          textAt(MARGIN_X, y - 10, part, 8);
          y -= 11;
        }
      }
      color("0.36 0.40 0.45");
      for (const line of wrapText(font, item.note, 8, contentW)) {
        textAt(MARGIN_X, y - 10, line, 8);
        y -= 11;
      }
    }
  }
  return { content: ops.join(""), links, images: spec.images };
}

function measureItems(font, items) {
  const width = PAGE_W - MARGIN_X * 2;
  let height = 0;
  for (const item of items) {
    if (item.kind === "brand") height += 14;
    else if (item.kind === "title") height += 20;
    else if (item.kind === "meta") height += wrapText(font, item.text, 9, width).length * 12;
    else if (item.kind === "chips") height += 20;
    else if (item.kind === "warn") height += wrapText(font, item.text, 8, width - 12).length * 11 + 14;
    else if (item.kind === "section") {
      let lines = 0;
      for (const line of item.lines) lines += wrapText(font, line, 9, width - 12).length;
      height += 16 + lines * 12 + 12;
    } else if (item.kind === "qrs") height += 114;
    else if (item.kind === "sources") {
      height += 18;
      for (const row of item.rows) height += wrapText(font, `${row.k}: ${row.v}`, 8, width).length * 11;
      height += wrapText(font, item.note, 8, width).length * 11;
    }
  }
  return height;
}

function splitItems(font, memo) {
  const header = [
    { kind: "brand", text: "Умный туризм · памятка поездки" },
    { kind: "title", text: memo.title },
    { kind: "meta", text: memo.subtitle },
    { kind: "chips", chips: memo.chips },
    { kind: "warn", text: memo.disclaimer },
  ];
  const sections = memo.blocks.map((block) => ({
    kind: "section",
    title: block.title,
    hint: block.hint,
    lines: block.lines,
  }));
  const tail = [];
  if (memo.links.length) {
    tail.push({
      kind: "qrs",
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
    if (measureItems(font, first.concat(section)) <= room) first.push(section);
    else rest.push(section);
  }
  const second = [{ kind: "brand", text: "Умный туризм · памятка поездки · лист 2" }].concat(rest, tail);
  while (measureItems(font, second) > room && rest.length) {
    const block = rest[rest.length - 1];
    if (block.lines.length > 1) block.lines = block.lines.slice(0, -1);
    else rest.pop();
  }
  if (measureItems(font, second) > room) {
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

export async function loadMemoFont() {
  const url = new URL("../fonts/DejaVuSans.ttf", import.meta.url);
  const response = await fetch(url);
  if (!response.ok) throw new Error("font");
  return new Uint8Array(await response.arrayBuffer());
}

export function buildMemoPdf(memo, fontBytes) {
  const font = parseFont(fontBytes);
  const used = new Map();
  const [pageOne, pageTwo] = splitItems(font, memo);
  const images = [];
  const painted = [pageOne, pageTwo].map((items, index) => paintPage(font, {
    items,
    page: index + 1,
    botUrl: memo.botUrl,
    images,
  }, used));
  const widths = [...used.keys()].sort((a, b) => a - b).map((gid) => `${gid} [${pdfWidth(font, gid)}]`).join(" ");
  const objects = [];
  const add = (body) => {
    objects.push(body);
    return objects.length;
  };
  const fontFile = add(font.bytes);
  const unicode = add(toUnicode(used));
  const descriptor = add(
    `<< /Type /FontDescriptor /FontName /DejaVuSans /Flags 32 /ItalicAngle 0 /Ascent 928 /Descent -236 /CapHeight 729 /StemV 80 /FontBBox [-1021 -463 1793 1232] /FontFile2 ${fontFile} 0 R >>`,
  );
  const cid = add(
    `<< /Type /Font /Subtype /CIDFontType2 /BaseFont /DejaVuSans /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${descriptor} 0 R /CIDToGIDMap /Identity /DW 500 /W [${widths}] >>`,
  );
  const type0 = add(
    `<< /Type /Font /Subtype /Type0 /BaseFont /DejaVuSans /Encoding /Identity-H /DescendantFonts [${cid} 0 R] /ToUnicode ${unicode} 0 R >>`,
  );
  const imageIds = images.map((image) => add(image));
  const ext = add("<< /Type /ExtGState /ca 0.055 /CA 0.055 >>");
  const pageIds = [];
  painted.forEach((page, index) => {
    const resources = [`/Font << /F1 ${type0} 0 R >>`, `/ExtGState << /GS1 ${ext} 0 R >>`];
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
  const cmap = new Map();
  const bf = /<([0-9A-Fa-f]{4})> <([0-9A-Fa-f]{4})>/g;
  let pair = bf.exec(text);
  while (pair) {
    cmap.set(parseInt(pair[1], 16), parseInt(pair[2], 16));
    pair = bf.exec(text);
  }
  let visible = "";
  const shown = /<([0-9A-Fa-f]+)> Tj/g;
  let glyph = shown.exec(text);
  while (glyph) {
    const codes = decodeHex(glyph[1]);
    for (let i = 0; i + 1 < codes.length; i += 2) {
      const gid = (codes[i] << 8) | codes[i + 1];
      const code = cmap.get(gid);
      if (code) visible += String.fromCharCode(code);
    }
    visible += "\n";
    glyph = shown.exec(text);
  }
  return { pages, links: [...new Set(links)], text: visible };
}
