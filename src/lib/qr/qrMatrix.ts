/**
 * Tiny QR encoder for short links (the live quiz join link). Byte mode, error
 * correction level M, versions 1–5 (up to 84 bytes) — enough for
 * https://app.learnrithm.com/live/<code> with room to spare. No dependency:
 * the matrix is drawn with react-native-svg (components/QrCode).
 */

/** [version, data codewords per block, ec codewords per block, blocks] at level M. */
const VERSIONS: readonly (readonly [number, number, number, number])[] = [
  [1, 16, 10, 1],
  [2, 28, 16, 1],
  [3, 44, 26, 1],
  [4, 32, 18, 2],
  [5, 43, 24, 2],
];

export const QR_MAX_BYTES = 84;

function utf8(text: string): number[] {
  const out: number[] = [];
  for (const ch of unescape(encodeURIComponent(text))) out.push(ch.charCodeAt(0));
  return out;
}

function gfMul(x: number, y: number): number {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z & 0xff;
}

function rsDivisor(degree: number): number[] {
  const result = new Array<number>(degree).fill(0);
  result[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      result[j] = gfMul(result[j], root);
      if (j + 1 < degree) result[j] ^= result[j + 1];
    }
    root = gfMul(root, 2);
  }
  return result;
}

function rsRemainder(data: number[], divisor: number[]): number[] {
  const result = divisor.map(() => 0);
  for (const b of data) {
    const factor = b ^ (result.shift() as number);
    result.push(0);
    divisor.forEach((coef, i) => {
      result[i] ^= gfMul(coef, factor);
    });
  }
  return result;
}

const MASKS: readonly ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

/** Lower is better (ISO 18004 rules 1, 2 and 4; rule 3 is skipped — any mask scans). */
function penalty(m: boolean[][]): number {
  const size = m.length;
  let score = 0;
  let dark = 0;
  for (let a = 0; a < size; a++) {
    for (const row of [true, false]) {
      let run = 1;
      for (let b = 1; b < size; b++) {
        const cur = row ? m[a][b] : m[b][a];
        const prev = row ? m[a][b - 1] : m[b - 1][a];
        if (cur === prev) {
          run++;
          if (run === 5) score += 3;
          else if (run > 5) score++;
        } else run = 1;
      }
    }
    for (let b = 0; b < size; b++) {
      if (m[a][b]) dark++;
      if (a + 1 < size && b + 1 < size && m[a][b] === m[a][b + 1] && m[a][b] === m[a + 1][b] && m[a][b] === m[a + 1][b + 1]) {
        score += 3;
      }
    }
  }
  score += Math.floor(Math.abs((dark * 20) / (size * size) - 10)) * 10;
  return score;
}

/**
 * The QR matrix for `text` (true = dark module), `[y][x]`, without the quiet
 * zone. Null when the text is empty or longer than QR_MAX_BYTES.
 * `forceMask` is a test seam.
 */
export function qrMatrix(text: string, forceMask?: number): boolean[][] | null {
  const bytes = utf8(text);
  if (bytes.length === 0) return null;
  const spec = VERSIONS.find(([, data, , blocks]) => bytes.length <= data * blocks - 2);
  if (!spec) return null;
  const [version, blockData, blockEc, blocks] = spec;
  const size = version * 4 + 17;
  const capacity = blockData * blocks;

  // ── data codewords: mode 0100, 8-bit length, bytes, terminator, padding
  const bits: number[] = [];
  const push = (value: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((value >>> i) & 1);
  };
  push(4, 4);
  push(bytes.length, 8);
  for (const b of bytes) push(b, 8);
  push(0, Math.min(4, capacity * 8 - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);
  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((acc, bit) => (acc << 1) | bit, 0));
  for (let pad = 0xec; data.length < capacity; pad ^= 0xec ^ 0x11) data.push(pad);

  // ── error correction, blocks interleaved
  const divisor = rsDivisor(blockEc);
  const parts = Array.from({ length: blocks }, (_, b) => {
    const chunk = data.slice(b * blockData, (b + 1) * blockData);
    return { chunk, ec: rsRemainder(chunk, divisor) };
  });
  const codewords: number[] = [];
  for (let i = 0; i < blockData; i++) for (const p of parts) codewords.push(p.chunk[i]);
  for (let i = 0; i < blockEc; i++) for (const p of parts) codewords.push(p.ec[i]);

  // ── function patterns
  const modules = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const reserved = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const setFn = (x: number, y: number, dark: boolean) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    modules[y][x] = dark;
    reserved[y][x] = true;
  };
  for (let i = 0; i < size; i++) {
    setFn(6, i, i % 2 === 0);
    setFn(i, 6, i % 2 === 0);
  }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const dist = Math.max(Math.abs(dx), Math.abs(dy));
        setFn(cx + dx, cy + dy, dist !== 2 && dist !== 4);
      }
    }
  }
  if (version >= 2) {
    const c = size - 7;
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) setFn(c + dx, c + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
  }
  const drawFormat = (target: (x: number, y: number, dark: boolean) => void, mask: number) => {
    const fmt = mask; // level M = 00
    let rem = fmt;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const word = ((fmt << 10) | rem) ^ 0x5412;
    const bit = (i: number) => ((word >>> i) & 1) !== 0;
    for (let i = 0; i <= 5; i++) target(8, i, bit(i));
    target(8, 7, bit(6));
    target(8, 8, bit(7));
    target(7, 8, bit(8));
    for (let i = 9; i < 15; i++) target(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) target(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) target(8, size - 15 + i, bit(i));
    target(8, size - 8, true);
  };
  drawFormat(setFn, 0);

  // ── codewords in the zigzag
  let i = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (!reserved[y][x] && i < codewords.length * 8) {
          modules[y][x] = ((codewords[i >>> 3] >>> (7 - (i & 7))) & 1) !== 0;
          i++;
        }
      }
    }
  }

  // ── mask
  const apply = (mask: number): boolean[][] => {
    const out = modules.map((row) => row.slice());
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) if (!reserved[y][x] && MASKS[mask](x, y)) out[y][x] = !out[y][x];
    }
    drawFormat((x, y, dark) => {
      out[y][x] = dark;
    }, mask);
    return out;
  };
  if (forceMask != null && forceMask >= 0 && forceMask < 8) return apply(forceMask);
  let best: boolean[][] | null = null;
  let bestScore = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    const candidate = apply(mask);
    const score = penalty(candidate);
    if (score < bestScore) {
      best = candidate;
      bestScore = score;
    }
  }
  return best;
}

/** One SVG path (unit squares, with a `quiet`-module margin) for a matrix. */
export function qrPath(matrix: boolean[][], quiet = 2): { d: string; size: number } {
  let d = '';
  matrix.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      if (!row[x]) {
        x++;
        continue;
      }
      let run = 1;
      while (x + run < row.length && row[x + run]) run++;
      d += `M${x + quiet} ${y + quiet}h${run}v1h-${run}z`;
      x += run;
    }
  });
  return { d, size: matrix.length + quiet * 2 };
}
