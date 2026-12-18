// QR code data path (ISO/IEC 18004 model 2): capacity tables, segments, Reed-Solomon over GF(2^8) and block
// interleaving. Pure and dependency-free; the symbol itself (patterns, masks, penalty) is in ./qr.

export type QrEcc = "L" | "M" | "Q" | "H";
export type QrMode = "numeric" | "alphanumeric" | "byte";

export const ECC_ORDER: readonly QrEcc[] = ["L", "M", "Q", "H"];

/** The two format bits per level, in the standard's own order (not L-M-Q-H). */
export const ECC_FORMAT_BITS: Readonly<Record<QrEcc, number>> = { L: 1, M: 0, Q: 3, H: 2 };

/** Error-correction codewords per block, by level then version (index 0 unused). */
const ECC_PER_BLOCK: Readonly<Record<QrEcc, readonly number[]>> = {
  L: [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  M: [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  Q: [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  H: [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
};

/** Error-correction blocks, by level then version (index 0 unused). */
const ECC_BLOCKS: Readonly<Record<QrEcc, readonly number[]>> = {
  L: [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  M: [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  Q: [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  H: [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
};

const ALNUM = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:";
const MODE_INDICATOR: Readonly<Record<QrMode, number>> = { numeric: 0x1, alphanumeric: 0x2, byte: 0x4 };
/** Character-count field widths for versions 1-9, 10-26 and 27-40. */
const COUNT_BITS: Readonly<Record<QrMode, readonly [number, number, number]>> = {
  numeric: [10, 12, 14],
  alphanumeric: [9, 11, 13],
  byte: [8, 16, 16],
};

export class QrCapacityError extends Error {
  constructor(length: number, ecc: QrEcc, maxVersion: number) {
    super(`${length} characters do not fit in a QR code up to version ${maxVersion} at level ${ecc}`);
    this.name = "QrCapacityError";
  }
}

const at = (list: readonly number[], i: number): number => list[i] ?? 0;

/** Modules left for data and error correction once every function pattern is drawn. */
export function rawDataModules(version: number): number {
  let result = (16 * version + 128) * version + 64;
  if (version >= 2) {
    const align = Math.floor(version / 7) + 2;
    result -= (25 * align - 10) * align - 55;
    if (version >= 7) result -= 36;
  }
  return result;
}

/** Data codewords (bytes) a version carries at a level. */
export function dataCodewords(version: number, ecc: QrEcc): number {
  return Math.floor(rawDataModules(version) / 8) - at(ECC_PER_BLOCK[ecc], version) * at(ECC_BLOCKS[ecc], version);
}

function countBits(mode: QrMode, version: number): number {
  const w = COUNT_BITS[mode];
  return version <= 9 ? w[0] : version <= 26 ? w[1] : w[2];
}

/** The narrowest single mode that holds the whole text (byte mode is UTF-8, no ECI header). */
export function modeFor(text: string): QrMode {
  if (/^[0-9]*$/.test(text)) return "numeric";
  if ([...text].every((ch) => ALNUM.includes(ch))) return "alphanumeric";
  return "byte";
}

export interface Segment {
  mode: QrMode;
  /** Characters for numeric and alphanumeric, bytes for byte mode. */
  count: number;
  bits: number[];
}

function appendBits(into: number[], value: number, length: number): void {
  for (let i = length - 1; i >= 0; i--) into.push((value >>> i) & 1);
}

export function makeSegment(text: string, mode: QrMode): Segment {
  const bits: number[] = [];
  if (mode === "numeric") {
    for (let i = 0; i < text.length; i += 3) {
      const chunk = text.slice(i, i + 3);
      appendBits(bits, Number.parseInt(chunk, 10), chunk.length * 3 + 1);
    }
    return { mode, count: text.length, bits };
  }
  if (mode === "alphanumeric") {
    const idx = (i: number): number => ALNUM.indexOf(text.charAt(i));
    for (let i = 0; i + 1 < text.length; i += 2) appendBits(bits, idx(i) * 45 + idx(i + 1), 11);
    if (text.length % 2 === 1) appendBits(bits, idx(text.length - 1), 6);
    return { mode, count: text.length, bits };
  }
  const bytes = new TextEncoder().encode(text);
  for (const b of bytes) appendBits(bits, b, 8);
  return { mode, count: bytes.length, bits };
}

/** Bits the segment needs at a version, or null when its count does not fit the count field. */
export function segmentBitLength(segment: Segment, version: number): number | null {
  const width = countBits(segment.mode, version);
  if (segment.count >= 1 << width) return null;
  return 4 + width + segment.bits.length;
}

/** GF(2^8) multiplication modulo x^8 + x^4 + x^3 + x^2 + 1. */
export function gfMultiply(x: number, y: number): number {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z & 0xff;
}

/** The generator polynomial for `degree` error-correction codewords, highest term dropped. */
export function reedSolomonDivisor(degree: number): number[] {
  const result: number[] = new Array<number>(degree - 1).fill(0);
  result.push(1);
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < result.length; j++) {
      result[j] = gfMultiply(at(result, j), root) ^ (j + 1 < result.length ? at(result, j + 1) : 0);
    }
    root = gfMultiply(root, 0x02);
  }
  return result;
}

/** The error-correction codewords of one block. */
export function reedSolomonRemainder(data: readonly number[], divisor: readonly number[]): number[] {
  const result: number[] = divisor.map(() => 0);
  for (const b of data) {
    const factor = b ^ (result.shift() ?? 0);
    result.push(0);
    divisor.forEach((coefficient, i) => {
      result[i] = at(result, i) ^ gfMultiply(coefficient, factor);
    });
  }
  return result;
}

/** Mode, count, data, terminator and padding, as the version's data codewords. */
export function dataCodewordsFor(text: string, version: number, ecc: QrEcc, mode: QrMode = modeFor(text)): number[] {
  const segment = makeSegment(text, mode);
  const capacity = dataCodewords(version, ecc) * 8;
  const bits: number[] = [];
  appendBits(bits, MODE_INDICATOR[segment.mode], 4);
  appendBits(bits, segment.count, countBits(segment.mode, version));
  bits.push(...segment.bits);
  if (bits.length > capacity) throw new QrCapacityError(text.length, ecc, version);
  appendBits(bits, 0, Math.min(4, capacity - bits.length));
  appendBits(bits, 0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < capacity; pad ^= 0xec ^ 0x11) appendBits(bits, pad, 8);
  const bytes: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let value = 0;
    for (let j = 0; j < 8; j++) value = (value << 1) | at(bits, i + j);
    bytes.push(value);
  }
  return bytes;
}

/** Split into blocks, append each block's error correction, and interleave. */
export function interleaveWithEcc(data: readonly number[], version: number, ecc: QrEcc): number[] {
  const blockCount = at(ECC_BLOCKS[ecc], version);
  const eccLength = at(ECC_PER_BLOCK[ecc], version);
  const raw = Math.floor(rawDataModules(version) / 8);
  const shortBlocks = blockCount - (raw % blockCount);
  const shortLength = Math.floor(raw / blockCount);
  const divisor = reedSolomonDivisor(eccLength);
  const blocks: number[][] = [];
  for (let i = 0, k = 0; i < blockCount; i++) {
    const chunk = data.slice(k, k + shortLength - eccLength + (i < shortBlocks ? 0 : 1));
    k += chunk.length;
    const block = [...chunk];
    if (i < shortBlocks) block.push(0); // placeholder so every block has the same length; never transmitted
    blocks.push(block.concat(reedSolomonRemainder(chunk, divisor)));
  }
  const result: number[] = [];
  const width = blocks[0]?.length ?? 0;
  for (let i = 0; i < width; i++) {
    blocks.forEach((block, j) => {
      if (i !== shortLength - eccLength || j >= shortBlocks) result.push(at(block, i));
    });
  }
  return result;
}
