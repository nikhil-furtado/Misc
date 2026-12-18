// Test helpers. Tax identifiers are assembled here from their parts at run time, so no source file holds one whole.
import { isAppError } from "../../core-errors/src";

const CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** The GSTIN check character, written out again here so the module's own copy is checked, not trusted. */
export function checkCharOf(body14: string): string {
  let total = 0;
  Array.from(body14).forEach((ch, i) => {
    const v = CHARS.indexOf(ch) * (i % 2 === 0 ? 1 : 2);
    total += Math.floor(v / 36) + (v % 36);
  });
  return CHARS.charAt((36 - (total % 36)) % 36);
}

/** A synthetic PAN: three letters, the holder-type letter, a letter, four digits and a letter. */
export const panOf = (first3: string, holder: string, fifth: string, digits: string, last: string): string =>
  `${first3}${holder}${fifth}${digits}${last}`;

/** A synthetic GSTIN: state code, PAN, entity number, the fixed Z and a correct check character. */
export function gstinOf(state: string, pan: string, entity = "1"): string {
  const body = `${state}${pan}${entity}Z`;
  return `${body}${checkCharOf(body)}`;
}

/** A synthetic tax deductor's GSTIN: state, TAN (four letters, five digits, a letter), entity, D, check. */
export function tdsGstinOf(state: string, tan: string, entity = "1"): string {
  const body = `${state}${tan}${entity}D`;
  return `${body}${checkCharOf(body)}`;
}

/** The AppError reason a call throws, "no-throw" if it returns, or the constructor name of anything else thrown. */
export function reasonOf(fn: () => unknown): string {
  try {
    fn();
    return "no-throw";
  } catch (err) {
    return isAppError(err) ? err.reason ?? err.code : (err as Error).constructor.name;
  }
}

/** A small deterministic generator (mulberry32) for sweeps that must be the same on every run. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
