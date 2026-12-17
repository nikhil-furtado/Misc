// QR code symbol (ISO/IEC 18004 model 2): function patterns, codeword placement, the eight masks chosen by the
// standard's penalty rules, and an SVG renderer. Checked module for module against a reference encoder in the tests.
import {
  ECC_FORMAT_BITS,
  ECC_ORDER,
  QrCapacityError,
  dataCodewords,
  dataCodewordsFor,
  interleaveWithEcc,
  makeSegment,
  modeFor,
  segmentBitLength,
  type QrEcc,
  type QrMode,
} from "./qr-codewords";

export { QrCapacityError, type QrEcc, type QrMode } from "./qr-codewords";

export interface QrCode {
  version: number;
  ecc: QrEcc;
  mode: QrMode;
  /** The mask pattern applied, 0 to 7. */
  mask: number;
  /** Modules per side: 17 + 4 x version. */
  size: number;
  /** `modules[y][x]`, true for a dark module. The quiet zone is not included. */
  modules: boolean[][];
}

export interface QrOptions {
  /** Error-correction level. Default M (about 15% of the symbol may be damaged). */
  ecc?: QrEcc;
  minVersion?: number;
  maxVersion?: number;
  /** Force a mask 0-7. By default the lowest-penalty mask is chosen. */
  mask?: number;
  /** Raise the level when the chosen version has room for it. */
  boostEcc?: boolean;
}

/** The 15 format bits (level and mask, BCH-protected, masked with 0x5412). */
export function formatBits(ecc: QrEcc, mask: number): number {
  const data = (ECC_FORMAT_BITS[ecc] << 3) | mask;
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  return ((data << 10) | rem) ^ 0x5412;
}

/** The 18 version bits carried by versions 7 and up. */
export function versionBits(version: number): number {
  let rem = version;
  for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
  return (version << 12) | rem;
}

/** Centre coordinates of the alignment patterns, on both axes. */
export function alignmentPositions(version: number): number[] {
  if (version === 1) return [];
  const count = Math.floor(version / 7) + 2;
  const step = Math.floor((version * 8 + count * 3 + 5) / (count * 4 - 4)) * 2;
  const result = [6];
  for (let pos = version * 4 + 17 - 7; result.length < count; pos -= step) result.splice(1, 0, pos);
  return result;
}

const bit = (value: number, i: number): boolean => ((value >>> i) & 1) !== 0;

/** A square of modules plus a "function pattern" flag per module, both flat row-major. */
class Grid {
  readonly dark: Uint8Array;
  readonly reserved: Uint8Array;
  constructor(readonly size: number) {
    this.dark = new Uint8Array(size * size);
    this.reserved = new Uint8Array(size * size);
  }
  set(x: number, y: number, dark: boolean): void {
    this.dark[y * this.size + x] = dark ? 1 : 0;
    this.reserved[y * this.size + x] = 1;
  }
  isDark(x: number, y: number): boolean {
    return this.dark[y * this.size + x] === 1;
  }
  rows(): boolean[][] {
    return Array.from({ length: this.size }, (_, y) => Array.from({ length: this.size }, (_, x) => this.isDark(x, y)));
  }
}

function drawFormat(grid: Grid, ecc: QrEcc, mask: number): void {
  const bits = formatBits(ecc, mask);
  const size = grid.size;
  for (let i = 0; i <= 5; i++) grid.set(8, i, bit(bits, i));
  grid.set(8, 7, bit(bits, 6));
  grid.set(8, 8, bit(bits, 7));
  grid.set(7, 8, bit(bits, 8));
  for (let i = 9; i < 15; i++) grid.set(14 - i, 8, bit(bits, i));
  for (let i = 0; i < 8; i++) grid.set(size - 1 - i, 8, bit(bits, i));
  for (let i = 8; i < 15; i++) grid.set(8, size - 15 + i, bit(bits, i));
  grid.set(8, size - 8, true); // the module that is always dark
}

function drawFunctionPatterns(grid: Grid, version: number, ecc: QrEcc): void {
  const size = grid.size;
  for (let i = 0; i < size; i++) {
    grid.set(6, i, i % 2 === 0);
    grid.set(i, 6, i % 2 === 0);
  }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]] as const) {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        const x = cx + dx;
        const y = cy + dy;
        if (x >= 0 && x < size && y >= 0 && y < size) grid.set(x, y, d !== 2 && d !== 4);
      }
    }
  }
  const pos = alignmentPositions(version);
  const last = pos.length - 1;
  pos.forEach((py, i) => {
    pos.forEach((px, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) grid.set(px + dx, py + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
    });
  });
  drawFormat(grid, ecc, 0); // reserve the area; the real bits go on once the mask is known
  if (version >= 7) {
    const bits = versionBits(version);
    for (let i = 0; i < 18; i++) {
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      grid.set(a, b, bit(bits, i));
      grid.set(b, a, bit(bits, i));
    }
  }
}

function drawCodewords(grid: Grid, codewords: readonly number[]): void {
  const size = grid.size;
  let i = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5; // skip the vertical timing column
    for (let vertical = 0; vertical < size; vertical++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const y = ((right + 1) & 2) === 0 ? size - 1 - vertical : vertical;
        if (grid.reserved[y * size + x] !== 1 && i < codewords.length * 8) {
          grid.dark[y * size + x] = bit(codewords[i >>> 3] ?? 0, 7 - (i & 7)) ? 1 : 0;
          i++;
        }
      }
    }
  }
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

/** XOR a mask over every data module. Applying it twice undoes it. */
function applyMask(grid: Grid, mask: number): void {
  const applies = MASKS[mask];
  if (!applies) throw new RangeError(`a QR mask is 0 to 7; got ${mask}`);
  for (let y = 0; y < grid.size; y++) {
    for (let x = 0; x < grid.size; x++) {
      const k = y * grid.size + x;
      if (grid.reserved[k] !== 1 && applies(x, y)) grid.dark[k] = grid.dark[k] === 1 ? 0 : 1;
    }
  }
}

/** The penalty of a symbol (ISO 18004 section 7.8.3): runs, 2x2 blocks, finder-like patterns, dark balance. */
export function penaltyScore(modules: readonly (readonly boolean[])[]): number {
  const size = modules.length;
  const cell = (y: number, x: number): boolean => modules[y]?.[x] === true;
  let result = 0;
  const push = (run: number, h: number[]): void => {
    if (h[0] === 0) run += size; // the light border before the first run
    h.pop();
    h.unshift(run);
  };
  const finderLike = (h: readonly number[]): number => {
    const n = h[1] ?? 0;
    const core = n > 0 && h[2] === n && h[3] === n * 3 && h[4] === n && h[5] === n;
    const left = h[0] ?? 0;
    const right = h[6] ?? 0;
    return (core && left >= n * 4 && right >= n ? 1 : 0) + (core && right >= n * 4 && left >= n ? 1 : 0);
  };
  for (let pass = 0; pass < 2; pass++) {
    for (let a = 0; a < size; a++) {
      let dark = false;
      let run = 0;
      const h = [0, 0, 0, 0, 0, 0, 0];
      for (let b = 0; b < size; b++) {
        const c = pass === 0 ? cell(a, b) : cell(b, a);
        if (c === dark) {
          run++;
          if (run === 5) result += 3;
          else if (run > 5) result++;
        } else {
          push(run, h);
          if (!dark) result += finderLike(h) * 40;
          dark = c;
          run = 1;
        }
      }
      if (dark) {
        push(run, h);
        run = 0;
      }
      push(run + size, h); // the light border after the last run
      result += finderLike(h) * 40;
    }
  }
  for (let y = 0; y < size - 1; y++) {
    for (let x = 0; x < size - 1; x++) {
      const c = cell(y, x);
      if (c === cell(y, x + 1) && c === cell(y + 1, x) && c === cell(y + 1, x + 1)) result += 3;
    }
  }
  let darkCount = 0;
  for (const row of modules) for (const m of row) if (m) darkCount++;
  const total = size * size;
  return result + (Math.ceil(Math.abs(darkCount * 20 - total * 10) / total) - 1) * 10;
}

/** Encode text as a QR code in the smallest version that holds it. Throws QrCapacityError rather than truncating. */
export function encodeQr(text: string, options: QrOptions = {}): QrCode {
  const minVersion = options.minVersion ?? 1;
  const maxVersion = options.maxVersion ?? 40;
  let ecc: QrEcc = options.ecc ?? "M";
  if (!ECC_ORDER.includes(ecc)) throw new RangeError(`a QR level is L, M, Q or H; got ${String(ecc)}`);
  if (!Number.isInteger(minVersion) || !Number.isInteger(maxVersion) || minVersion < 1 || maxVersion > 40 || minVersion > maxVersion) {
    throw new RangeError(`QR versions run 1 to 40; got ${minVersion} to ${maxVersion}`);
  }
  if (options.mask !== undefined && !(Number.isInteger(options.mask) && options.mask >= 0 && options.mask <= 7)) {
    throw new RangeError(`a QR mask is 0 to 7; got ${options.mask}`);
  }
  if (typeof text !== "string") throw new TypeError("encodeQr takes text");
  // 7089 digits is the most any symbol holds: refuse longer text before building one array element per bit.
  if (text.length > 7089) throw new QrCapacityError(text.length, ecc, maxVersion);
  if (LONE_SURROGATE.test(text)) throw new RangeError("the text has a lone UTF-16 surrogate; it would not decode to the same string");
  const mode = modeFor(text);
  const segment = makeSegment(text, mode);
  let version = minVersion;
  let used = segmentBitLength(segment, version);
  while (used === null || used > dataCodewords(version, ecc) * 8) {
    if (version >= maxVersion) throw new QrCapacityError(text.length, ecc, maxVersion);
    version++;
    used = segmentBitLength(segment, version);
  }
  if (options.boostEcc) {
    for (const higher of ECC_ORDER.slice(ECC_ORDER.indexOf(ecc) + 1)) if (used <= dataCodewords(version, higher) * 8) ecc = higher;
  }
  const grid = new Grid(version * 4 + 17);
  drawFunctionPatterns(grid, version, ecc);
  drawCodewords(grid, interleaveWithEcc(dataCodewordsFor(text, version, ecc, mode), version, ecc));
  let mask = options.mask ?? -1;
  if (mask < 0) {
    let best = Number.POSITIVE_INFINITY;
    for (let candidate = 0; candidate < 8; candidate++) {
      applyMask(grid, candidate);
      drawFormat(grid, ecc, candidate);
      const score = penaltyScore(grid.rows());
      if (score < best) {
        best = score;
        mask = candidate;
      }
      applyMask(grid, candidate);
    }
  }
  applyMask(grid, mask);
  drawFormat(grid, ecc, mask);
  return { version, ecc, mode, mask, size: grid.size, modules: grid.rows() };
}

export interface QrSvgOptions {
  /** Rendered width and height in CSS pixels. Default: one pixel per module times 8. */
  size?: number;
  /** Quiet zone in modules. Default 4, the standard's minimum. */
  margin?: number;
  /** Dark colour: a hex colour (#rgb, #rrggbb), "currentColor" or a CSS colour keyword. Default #000000. */
  fg?: string;
  /** Light colour, as fg, or "transparent". Default #ffffff. */
  bg?: string;
  /** Accessible name; becomes the SVG title. */
  title?: string;
}

const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
const COLOUR = /^(?:#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}|currentColor|transparent|[a-z]{3,20})$/;
const xmlText = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** One SVG path of the dark modules, in module units, offset by the quiet zone. */
export function qrSvgPath(code: QrCode, margin = 4): string {
  const parts: string[] = [];
  code.modules.forEach((row, y) => {
    for (let x = 0; x < code.size; ) {
      if (row[x] !== true) {
        x++;
        continue;
      }
      let run = 1;
      while (x + run < code.size && row[x + run] === true) run++;
      parts.push(`M${x + margin} ${y + margin}h${run}v1h-${run}z`);
      x += run;
    }
  });
  return parts.join("");
}

/** Throws RangeError unless `code` is a well-formed symbol (it may not come from encodeQr: JSON, a cache, by hand). */
function assertSymbol(code: QrCode): void {
  const { version, size, modules } = code;
  const ok =
    Number.isInteger(version) && version >= 1 && version <= 40 && size === 17 + 4 * version && Array.isArray(modules) && modules.length === size &&
    modules.every((row) => Array.isArray(row) && row.length === size && row.every((m) => typeof m === "boolean"));
  if (!ok) throw new RangeError("not a QR symbol: version 1-40, size 17 + 4 x version, size x size booleans");
}

/** A complete, standalone SVG document for a QR code. The symbol and every option are validated; nothing is interpolated raw. */
export function qrToSvg(code: QrCode, options: QrSvgOptions = {}): string {
  assertSymbol(code);
  const margin = options.margin ?? 4;
  const fg = options.fg ?? "#000000";
  const bg = options.bg ?? "#ffffff";
  if (!Number.isInteger(margin) || margin < 0 || margin > 64) throw new RangeError("margin must be an integer from 0 to 64 modules");
  if (!COLOUR.test(fg) || !COLOUR.test(bg)) throw new RangeError("fg and bg must be a hex colour, currentColor, transparent or a colour keyword");
  const side = code.size + margin * 2;
  const px = options.size ?? side * 8;
  if (!Number.isInteger(px) || px < 1 || px > 8192) throw new RangeError("size must be an integer from 1 to 8192 pixels");
  if (options.title !== undefined && typeof options.title !== "string") throw new RangeError("title must be text");
  const title = options.title === undefined ? "" : `<title>${xmlText(options.title)}</title>`;
  const fill = bg === "transparent" ? "" : `<rect width="${side}" height="${side}" fill="${bg}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}" width="${px}" height="${px}" shape-rendering="crispEdges" role="img">${title}${fill}<path d="${qrSvgPath(code, margin)}" fill="${fg}"/></svg>`;
}
