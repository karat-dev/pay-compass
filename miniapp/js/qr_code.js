/** Byte-mode QR Code, error level M, versions 1–10. Mask can be fixed for tests. */

const ALIGN = {
  1: [],
  2: [6, 18],
  3: [6, 22],
  4: [6, 26],
  5: [6, 30],
  6: [6, 34],
  7: [6, 22, 38],
  8: [6, 24, 42],
  9: [6, 26, 46],
  10: [6, 28, 50],
};

const REMAINDER = { 1: 0, 2: 7, 3: 7, 4: 7, 5: 7, 6: 7, 7: 0, 8: 0, 9: 0, 10: 0 };

const ECC_M = {
  1: [{ count: 1, total: 26, data: 16 }],
  2: [{ count: 1, total: 44, data: 28 }],
  3: [{ count: 1, total: 70, data: 44 }],
  4: [{ count: 2, total: 50, data: 32 }],
  5: [{ count: 2, total: 67, data: 43 }],
  6: [{ count: 4, total: 43, data: 27 }],
  7: [{ count: 4, total: 49, data: 31 }],
  8: [{ count: 2, total: 60, data: 38 }, { count: 2, total: 61, data: 39 }],
  9: [{ count: 3, total: 58, data: 36 }, { count: 2, total: 59, data: 37 }],
  10: [{ count: 4, total: 69, data: 43 }, { count: 1, total: 70, data: 44 }],
};

const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) EXP[i] = EXP[i - 255];
})();

function gfMul(a, b) {
  if (!a || !b) return 0;
  return EXP[LOG[a] + LOG[b]];
}

const GENERATORS = new Map();

function rsGenerator(nsym) {
  if (GENERATORS.has(nsym)) return GENERATORS.get(nsym);
  let gen = [1];
  for (let i = 0; i < nsym; i += 1) {
    const next = new Array(gen.length + 1).fill(0);
    for (let j = 0; j < gen.length; j += 1) {
      next[j] ^= gen[j];
      next[j + 1] ^= gfMul(gen[j], EXP[i]);
    }
    gen = next;
  }
  GENERATORS.set(nsym, gen);
  return gen;
}

function rsRemainder(data, nsym) {
  const gen = rsGenerator(nsym);
  const res = new Uint8Array(data.length + nsym);
  res.set(data);
  for (let i = 0; i < data.length; i += 1) {
    const coef = res[i];
    if (!coef) continue;
    for (let j = 1; j < gen.length; j += 1) res[i + j] ^= gfMul(gen[j], coef);
  }
  return res.slice(data.length);
}

function dataCapacity(version) {
  return ECC_M[version].reduce((sum, group) => sum + group.count * group.data, 0);
}

function chooseVersion(length) {
  for (let version = 1; version <= 10; version += 1) {
    const countBits = version >= 10 ? 16 : 8;
    const bits = 4 + countBits + length * 8;
    if (Math.ceil(bits / 8) <= dataCapacity(version)) return version;
  }
  return 0;
}

function pushBits(bits, value, length) {
  for (let i = length - 1; i >= 0; i -= 1) bits.push((value >>> i) & 1);
}

function dataCodewords(bytes, version) {
  const bits = [];
  const countBits = version >= 10 ? 16 : 8;
  pushBits(bits, 0x4, 4);
  pushBits(bits, bytes.length, countBits);
  for (const byte of bytes) pushBits(bits, byte, 8);
  const capacity = dataCapacity(version) * 8;
  const terminator = Math.min(4, capacity - bits.length);
  for (let i = 0; i < terminator; i += 1) bits.push(0);
  while (bits.length % 8) bits.push(0);
  const words = [];
  for (let i = 0; i < bits.length; i += 8) {
    let value = 0;
    for (let bit = 0; bit < 8; bit += 1) value = (value << 1) | bits[i + bit];
    words.push(value);
  }
  const pads = [0xec, 0x11];
  let pad = 0;
  while (words.length < dataCapacity(version)) {
    words.push(pads[pad]);
    pad ^= 1;
  }
  return words;
}

function interleave(version, words) {
  const groups = ECC_M[version];
  const blocks = [];
  let offset = 0;
  for (const group of groups) {
    for (let i = 0; i < group.count; i += 1) {
      const data = Uint8Array.from(words.slice(offset, offset + group.data));
      offset += group.data;
      blocks.push({ data, ecc: rsRemainder(data, group.total - group.data) });
    }
  }
  const out = [];
  const maxData = Math.max(...blocks.map((block) => block.data.length));
  for (let i = 0; i < maxData; i += 1) {
    for (const block of blocks) if (i < block.data.length) out.push(block.data[i]);
  }
  const maxEcc = Math.max(...blocks.map((block) => block.ecc.length));
  for (let i = 0; i < maxEcc; i += 1) {
    for (const block of blocks) if (i < block.ecc.length) out.push(block.ecc[i]);
  }
  const bits = [];
  for (const word of out) pushBits(bits, word, 8);
  for (let i = 0; i < REMAINDER[version]; i += 1) bits.push(0);
  return bits;
}

function sizeOf(version) {
  return 17 + 4 * version;
}

function createGrid(version) {
  const size = sizeOf(version);
  const dark = Array.from({ length: size }, () => Array(size).fill(0));
  const reserved = Array.from({ length: size }, () => Array(size).fill(false));
  const set = (row, col, value) => {
    if (row < 0 || col < 0 || row >= size || col >= size) return;
    dark[row][col] = value ? 1 : 0;
    reserved[row][col] = true;
  };
  const finder = (top, left) => {
    for (let row = -1; row <= 7; row += 1) {
      for (let col = -1; col <= 7; col += 1) {
        const on = row >= 0 && row <= 6 && col >= 0 && col <= 6
          && (row === 0 || row === 6 || col === 0 || col === 6 || (row >= 2 && row <= 4 && col >= 2 && col <= 4));
        set(top + row, left + col, on);
      }
    }
  };
  finder(0, 0);
  finder(0, size - 7);
  finder(size - 7, 0);
  const centers = ALIGN[version];
  for (const row of centers) {
    for (const col of centers) {
      if (reserved[row][col]) continue;
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const edge = Math.max(Math.abs(dr), Math.abs(dc));
          set(row + dr, col + dc, edge !== 1);
        }
      }
    }
  }
  for (let i = 0; i < size; i += 1) {
    if (!reserved[6][i]) set(6, i, i % 2 === 0);
    if (!reserved[i][6]) set(i, 6, i % 2 === 0);
  }
  set(size - 8, 8, 1);
  for (let i = 0; i < 9; i += 1) {
    if (!reserved[8][i]) reserved[8][i] = true;
    if (!reserved[i][8]) reserved[i][8] = true;
  }
  for (let i = 0; i < 8; i += 1) {
    reserved[8][size - 1 - i] = true;
    reserved[size - 1 - i][8] = true;
  }
  if (version >= 7) {
    for (let i = 0; i < 6; i += 1) {
      for (let j = 0; j < 3; j += 1) {
        reserved[i][size - 11 + j] = true;
        reserved[size - 11 + j][i] = true;
      }
    }
  }
  return { dark, reserved, size };
}

function masked(row, col, mask) {
  if (mask === 0) return (row + col) % 2 === 0;
  if (mask === 1) return row % 2 === 0;
  if (mask === 2) return col % 3 === 0;
  if (mask === 3) return (row + col) % 3 === 0;
  if (mask === 4) return (Math.floor(row / 2) + Math.floor(col / 3)) % 2 === 0;
  if (mask === 5) return ((row * col) % 2) + ((row * col) % 3) === 0;
  if (mask === 6) return (((row * col) % 2) + ((row * col) % 3)) % 2 === 0;
  return (((row + col) % 2) + ((row * col) % 3)) % 2 === 0;
}

function placeData(grid, bits, mask) {
  const { dark, reserved, size } = grid;
  let index = 0;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col = 5;
    for (let vert = 0; vert < size; vert += 1) {
      for (let shift = 0; shift < 2; shift += 1) {
        const useCol = col - shift;
        const upward = ((size - 1 - col) / 2 | 0) % 2 === 0;
        const row = upward ? size - 1 - vert : vert;
        if (reserved[row][useCol]) continue;
        let bit = index < bits.length ? bits[index] : 0;
        index += 1;
        if (masked(row, useCol, mask)) bit ^= 1;
        dark[row][useCol] = bit;
      }
    }
  }
}

function formatBits(mask) {
  let bits = (mask & 7) << 10;
  const poly = 0x537;
  for (let i = 14; i >= 10; i -= 1) {
    if ((bits >> i) & 1) bits ^= poly << (i - 10);
  }
  return (((mask & 7) << 10) | (bits & 0x3ff)) ^ 0x5412;
}

function writeFormat(grid, mask) {
  const bits = formatBits(mask);
  const { dark, size } = grid;
  const on = (index) => (bits >> index) & 1;
  for (let i = 0; i < 15; i += 1) {
    const bit = on(i);
    if (i < 6) dark[i][8] = bit;
    else if (i < 8) dark[i + 1][8] = bit;
    else dark[size - 15 + i][8] = bit;
  }
  for (let i = 0; i < 15; i += 1) {
    const bit = on(i);
    if (i < 8) dark[8][size - i - 1] = bit;
    else if (i < 9) dark[8][7] = bit;
    else dark[8][15 - i - 1] = bit;
  }
  dark[size - 8][8] = 1;
}

function versionBits(version) {
  let bits = version << 12;
  const poly = 0x1f25;
  for (let i = 17; i >= 12; i -= 1) {
    if ((bits >> i) & 1) bits ^= poly << (i - 12);
  }
  return ((version << 12) | bits) & 0x3ffff;
}

function writeVersion(grid, version) {
  if (version < 7) return;
  const bits = versionBits(version);
  const { dark, size } = grid;
  for (let i = 0; i < 18; i += 1) {
    const on = (bits >> i) & 1;
    const row = Math.floor(i / 3);
    const col = i % 3;
    dark[row][size - 11 + col] = on;
    dark[size - 11 + col][row] = on;
  }
}

function penalty(grid) {
  const { dark, size } = grid;
  let score = 0;
  const run = (get) => {
    for (let i = 0; i < size; i += 1) {
      let last = -1;
      let count = 0;
      for (let j = 0; j < size; j += 1) {
        const value = get(i, j);
        if (value === last) count += 1;
        else {
          if (count >= 5) score += 3 + (count - 5);
          last = value;
          count = 1;
        }
      }
      if (count >= 5) score += 3 + (count - 5);
    }
  };
  run((row, col) => dark[row][col]);
  run((col, row) => dark[row][col]);
  for (let row = 0; row < size - 1; row += 1) {
    for (let col = 0; col < size - 1; col += 1) {
      const value = dark[row][col];
      if (value === dark[row][col + 1] && value === dark[row + 1][col] && value === dark[row + 1][col + 1]) score += 3;
    }
  }
  const pattern = (cells) => {
    const a = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
    const b = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
    const same = (needle) => needle.every((bit, index) => bit === cells[index]);
    return same(a) || same(b);
  };
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col <= size - 11; col += 1) {
      const horiz = [];
      const vert = [];
      for (let k = 0; k < 11; k += 1) {
        horiz.push(dark[row][col + k]);
        vert.push(dark[col + k][row]);
      }
      if (pattern(horiz)) score += 40;
      if (pattern(vert)) score += 40;
    }
  }
  let darkCount = 0;
  for (const row of dark) for (const cell of row) darkCount += cell;
  const percent = (darkCount * 100) / (size * size);
  score += Math.floor(Math.abs(percent - 50) / 5) * 10;
  return score;
}

function build(version, bits, mask) {
  const grid = createGrid(version);
  placeData(grid, bits, mask);
  writeFormat(grid, mask);
  writeVersion(grid, version);
  return grid;
}

export function qrMatrix(text, options = {}) {
  const bytes = Array.from(new TextEncoder().encode(String(text || "")));
  if (!bytes.length || bytes.length > 180) return null;
  const version = chooseVersion(bytes.length);
  if (!version) return null;
  const bits = interleave(version, dataCodewords(bytes, version));
  const fixed = Number.isInteger(options.mask) ? options.mask : null;
  let best = null;
  let bestScore = Infinity;
  let bestMask = 0;
  const masks = fixed == null ? [0, 1, 2, 3, 4, 5, 6, 7] : [fixed & 7];
  for (const mask of masks) {
    const grid = build(version, bits, mask);
    const score = penalty(grid);
    if (score < bestScore) {
      best = grid;
      bestScore = score;
      bestMask = mask;
    }
  }
  return {
    version,
    mask: bestMask,
    size: best.size,
    modules: best.dark.map((row) => row.slice()),
  };
}
