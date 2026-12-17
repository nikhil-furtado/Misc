// 200 random payloads: every symbol is compared module for module with the pinned reference encoder (same text,
// mode, version, level and mask), then, when the decoder is installed, rasterised and read back by jsQR.
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { encodeQr, type QrCode } from "../src/index";

interface RefMatrix {
  size: number;
  get(row: number, col: number): number | boolean;
}
interface RefEncoder {
  create(segments: { data: string | Uint8Array; mode: string }[], opts: { errorCorrectionLevel: string; version: number; maskPattern: number }): { modules: RefMatrix };
}
type Decoder = (data: Uint8ClampedArray, width: number, height: number) => { data: string } | null;

const require = createRequire(import.meta.url);
function optional<T>(name: string): T | undefined {
  try {
    return require(name) as T;
  } catch {
    return undefined;
  }
}
const reference = optional<RefEncoder>("qrcode");
const jsqrModule = optional<Decoder | { default: Decoder }>("jsqr");
const jsQR: Decoder | undefined = typeof jsqrModule === "function" ? jsqrModule : jsqrModule?.default;

/** Seeded payloads (xorshift32): numeric, alphanumeric, ASCII and multi-byte UTF-8, 1 to 300 characters. */
function payloads(count: number, seed: number): { text: string; ecc: "L" | "M" | "Q" | "H" }[] {
  let s = seed;
  const next = (n: number): number => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) % n;
  };
  const sets = ["0123456789", "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:", "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_.~/?=&", "aé€ßक्षि😀Ω漢字 "];
  return Array.from({ length: count }, () => {
    const chars = [...(sets[next(sets.length)] ?? "x")];
    const length = 1 + next(next(4) === 0 ? 300 : 60);
    let text = "";
    for (let i = 0; i < length; i++) text += chars[next(chars.length)] ?? "x";
    return { text, ecc: (["L", "M", "Q", "H"] as const)[next(4)] ?? "M" };
  });
}
const CASES = payloads(200, 0x5eed);

function referenceRows(code: QrCode, text: string): boolean[][] {
  if (!reference) throw new Error("reference encoder missing");
  const data = code.mode === "byte" ? new TextEncoder().encode(text) : text;
  const m = reference.create([{ data, mode: code.mode }], { errorCorrectionLevel: code.ecc, version: code.version, maskPattern: code.mask }).modules;
  return Array.from({ length: m.size }, (_, y) => Array.from({ length: m.size }, (_, x) => Boolean(m.get(y, x))));
}

/** Four pixels per module, a four-module quiet zone, RGBA. */
function raster(code: QrCode): { data: Uint8ClampedArray; side: number } {
  const scale = 4;
  const side = (code.size + 8) * scale;
  const data = new Uint8ClampedArray(side * side * 4).fill(255);
  code.modules.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (!dark) return;
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const i = (((y + 4) * scale + dy) * side + (x + 4) * scale + dx) * 4;
          data[i] = 0;
          data[i + 1] = 0;
          data[i + 2] = 0;
        }
      }
    }),
  );
  return { data, side };
}

describe.skipIf(!reference)(`QR against the pinned reference encoder${reference ? "" : " (skipped: qrcode is not installed; run foundry pins install)"}`, () => {
  it("200 random payloads: every symbol equals the reference module for module", () => {
    const versions = new Set<number>();
    for (const { text, ecc } of CASES) {
      const code = encodeQr(text, { ecc });
      versions.add(code.version);
      expect(code.modules, `${ecc} ${code.mode} v${code.version} mask ${code.mask}: ${JSON.stringify(text.slice(0, 40))}`).toEqual(referenceRows(code, text));
    }
    expect(versions.size).toBeGreaterThan(5);
  });

  it("forced masks 0-7 and versions past 7 (version bits) equal the reference too", () => {
    const text = "https://sample.example/check-in/0123456789abcdef0123456789abcdef";
    for (let mask = 0; mask < 8; mask++) {
      const code = encodeQr(text, { ecc: "Q", minVersion: 8, mask });
      expect(code.version).toBe(8);
      expect(code.modules).toEqual(referenceRows(code, text));
    }
  });
});

describe.skipIf(!jsQR)(`QR decode round trip${jsQR ? "" : " (skipped: jsqr is not in pins.json yet; see PINS-REQUEST.json)"}`, () => {
  it("200 random payloads decode back to their text with jsQR", () => {
    for (const { text, ecc } of CASES) {
      const code = encodeQr(text, { ecc });
      const { data, side } = raster(code);
      expect(jsQR?.(data, side, side)?.data, JSON.stringify(text.slice(0, 40))).toBe(text);
    }
  });
});
