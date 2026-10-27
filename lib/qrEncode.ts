/**
 * Minimal QR Code encoder (ISO/IEC 18004): byte mode, error-correction level M, versions 1-6 (up to 106 ASCII bytes).
 * Exists because the Expo app has no QR-generating dependency and adding one could not be verified against the installed
 * SDK. Used only to DISPLAY a payment-request code; the code holds no amount or instruction. Returns the module matrix
 * (true = dark) without the quiet zone. Verified by decoding its output with an independent decoder (see tests/qrEncode.test.mjs).
 */

// version -> [data codewords per block, EC codewords per block, number of blocks] for level M
const M_TABLE: Record<number, [number, number, number]> = {
  1: [16, 10, 1], 2: [28, 16, 1], 3: [44, 26, 1], 4: [32, 18, 2], 5: [43, 24, 2], 6: [27, 16, 4],
};
const ALIGN: Record<number, number[]> = { 1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34] };

const EXP = new Array<number>(512);
const LOG = new Array<number>(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
})();

function gfMul(a: number, b: number): number {
  return a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]];
}

function rsGenerator(degree: number): number[] {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array<number>(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], EXP[i]);
    }
    poly = next;
  }
  return poly;
}

function rsRemainder(data: number[], ecLen: number): number[] {
  const gen = rsGenerator(ecLen);
  const rem = new Array<number>(ecLen).fill(0);
  for (const byte of data) {
    const factor = byte ^ rem[0];
    rem.shift();
    rem.push(0);
    for (let i = 0; i < ecLen; i++) rem[i] ^= gfMul(gen[i + 1], factor);
  }
  return rem;
}

function formatBits(mask: number): number {
  const data = (0 << 3) | mask; // level M = 00
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  return ((data << 10) | rem) ^ 0x5412;
}

export function encodeQr(text: string): boolean[][] {
  const bytes: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c > 127) throw new Error('qrEncode supports ASCII only');
    bytes.push(c);
  }
  let version = 0;
  for (let v = 1; v <= 6; v++) {
    const [dpb, , blocks] = M_TABLE[v];
    if (4 + 8 + 8 * bytes.length <= 8 * dpb * blocks) { version = v; break; }
  }
  if (!version) throw new Error('Text too long for the built-in QR encoder');
  const [dpb, ecpb, nBlocks] = M_TABLE[version];
  const totalData = dpb * nBlocks;

  // ---- data bits
  const bits: number[] = [];
  const push = (value: number, len: number) => { for (let i = len - 1; i >= 0; i--) bits.push((value >>> i) & 1); };
  push(0b0100, 4);
  push(bytes.length, 8);
  for (const b of bytes) push(b, 8);
  push(0, Math.min(4, totalData * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
    data.push(b);
  }
  for (let pad = 0xec; data.length < totalData; pad ^= 0xec ^ 0x11) data.push(pad);

  // ---- blocks, EC, interleave
  const blocks: number[][] = [];
  const ecs: number[][] = [];
  for (let b = 0; b < nBlocks; b++) {
    const chunk = data.slice(b * dpb, (b + 1) * dpb);
    blocks.push(chunk);
    ecs.push(rsRemainder(chunk, ecpb));
  }
  const codewords: number[] = [];
  for (let i = 0; i < dpb; i++) for (const blk of blocks) codewords.push(blk[i]);
  for (let i = 0; i < ecpb; i++) for (const ec of ecs) codewords.push(ec[i]);
  const stream: number[] = [];
  for (const cw of codewords) for (let i = 7; i >= 0; i--) stream.push((cw >>> i) & 1);
  if (version >= 2) for (let i = 0; i < 7; i++) stream.push(0); // remainder bits

  // ---- function patterns
  const size = 17 + 4 * version;
  const modules: boolean[][] = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const isFunction: boolean[][] = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const set = (r: number, c: number, dark: boolean) => { modules[r][c] = dark; isFunction[r][c] = true; };

  const finder = (top: number, left: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr, c = left + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const inside = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const dark = inside && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        set(r, c, dark);
      }
    }
  };
  finder(0, 0); finder(0, size - 7); finder(size - 7, 0);
  for (let i = 8; i < size - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  const centers = ALIGN[version];
  for (const cr of centers) {
    for (const cc of centers) {
      if (isFunction[cr][cc]) continue; // overlaps a finder
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
        set(cr + dr, cc + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
      }
    }
  }
  // reserve format areas (values written per mask below) and the dark module
  for (let i = 0; i < 9; i++) { if (!isFunction[8][i]) set(8, i, false); if (!isFunction[i][8]) set(i, 8, false); }
  for (let i = 0; i < 8; i++) { if (!isFunction[8][size - 1 - i]) set(8, size - 1 - i, false); if (!isFunction[size - 1 - i][8]) set(size - 1 - i, 8, false); }
  set(size - 8, 8, true);

  // ---- place data (zigzag, right to left, skipping the timing column)
  const placed: boolean[][] = modules.map((row) => row.slice());
  let bitIndex = 0;
  let upward = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let n = 0; n < size; n++) {
      const r = upward ? size - 1 - n : n;
      for (let dc = 0; dc < 2; dc++) {
        const c = right - dc;
        if (isFunction[r][c]) continue;
        placed[r][c] = bitIndex < stream.length ? stream[bitIndex] === 1 : false;
        bitIndex++;
      }
    }
    upward = !upward;
  }

  const maskFn = [
    (r: number, c: number) => (r + c) % 2 === 0,
    (r: number) => r % 2 === 0,
    (_r: number, c: number) => c % 3 === 0,
    (r: number, c: number) => (r + c) % 3 === 0,
    (r: number, c: number) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r: number, c: number) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r: number, c: number) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (r: number, c: number) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
  ];

  function build(mask: number): boolean[][] {
    const m = placed.map((row) => row.slice());
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (!isFunction[r][c] && maskFn[mask](r, c)) m[r][c] = !m[r][c];
    const f = formatBits(mask);
    const bit = (i: number) => ((f >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) m[i][8] = bit(i);
    m[7][8] = bit(6); m[8][8] = bit(7); m[8][7] = bit(8);
    for (let i = 9; i < 15; i++) m[8][14 - i] = bit(i);
    for (let i = 0; i < 8; i++) m[8][size - 1 - i] = bit(i);
    for (let i = 8; i < 15; i++) m[size - 15 + i][8] = bit(i);
    m[size - 8][8] = true;
    return m;
  }

  function penalty(m: boolean[][]): number {
    let score = 0;
    const lines = (get: (i: number, j: number) => boolean) => {
      for (let i = 0; i < size; i++) {
        let run = 1;
        for (let j = 1; j < size; j++) {
          if (get(i, j) === get(i, j - 1)) { run++; if (run === 5) score += 3; else if (run > 5) score++; } else run = 1;
        }
      }
    };
    lines((i, j) => m[i][j]);
    lines((i, j) => m[j][i]);
    for (let r = 0; r < size - 1; r++) for (let c = 0; c < size - 1; c++) {
      const v = m[r][c];
      if (v === m[r][c + 1] && v === m[r + 1][c] && v === m[r + 1][c + 1]) score += 3;
    }
    const pat = [true, false, true, true, true, false, true, false, false, false, false];
    const rev = pat.slice().reverse();
    const match = (get: (k: number) => boolean, p: boolean[]) => p.every((v, k) => get(k) === v);
    for (let i = 0; i < size; i++) for (let j = 0; j <= size - 11; j++) {
      if (match((k) => m[i][j + k], pat) || match((k) => m[i][j + k], rev)) score += 40;
      if (match((k) => m[j + k][i], pat) || match((k) => m[j + k][i], rev)) score += 40;
    }
    let dark = 0;
    for (const row of m) for (const v of row) if (v) dark++;
    score += Math.floor(Math.abs((dark * 100) / (size * size) - 50) / 5) * 10;
    return score;
  }

  let best = build(0);
  let bestScore = penalty(best);
  for (let mask = 1; mask < 8; mask++) {
    const candidate = build(mask);
    const s = penalty(candidate);
    if (s < bestScore) { best = candidate; bestScore = s; }
  }
  return best;
}
