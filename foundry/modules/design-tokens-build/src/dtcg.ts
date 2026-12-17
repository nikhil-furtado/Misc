// DTCG (Design Tokens Community Group, format 2025.10) interchange. `toDtcg` writes a resolved theme as a document:
// the default mode in `$value`, other modes in `$extensions.mode.<mode>`, colours as 2025.10 colour objects, the
// authored CSS literal kept in `$extensions.foundry.css` so a round trip returns the theme unchanged. `readDtcg`
// reads it back (and documents other tools wrote): aliases `{group.token}` resolve per mode with a depth guard of 8
// and a cycle check, a group `$type` is inherited by its tokens (the older form), and a colour may be an object or a
// CSS string. Every token directly under `color` is a contract role or an extension; extensions obey the reserved
// names, so a `color.secondary` from another tool is refused instead of overwriting the `--secondary` alias.
import { MODES, PAIRS, TOKEN_ROLES, isTokenRole, type Mode, type TokenRole } from "../../design-tokens-contract/src/index";
import { fromDtcgColor, sameColor, toDtcgColor } from "./color";
import { COLOR_VALUE, TokenBuildError, assertExtensionName, checkResolved, defaultMode, modesOf, short, type ExtensionPair, type ModeFlags, type ModeValues, type ResolvedTheme, type ThemeFonts } from "./model";

type Node = Record<string, unknown>;
const isNode = (v: unknown): v is Node => typeof v === "object" && v !== null && !Array.isArray(v);

/** The deepest alias chain `readDtcg` follows; one more hop is a TokenBuildError with code "alias-depth". */
export const MAX_ALIAS_DEPTH = 8;

function tokenNode(t: ResolvedTheme, values: ModeValues, path: string, foundry: Node): Node {
  const [first, ...rest] = modesOf(t);
  const mode: Node = {};
  for (const m of rest) mode[m] = toDtcgColor(values[m] ?? "", `${path}.${m}`);
  const css: Node = {};
  for (const m of modesOf(t)) css[m] = values[m];
  return {
    $value: toDtcgColor(values[first ?? "light"] ?? "", `${path}.${first}`),
    $extensions: { ...(rest.length > 0 ? { mode } : {}), foundry: { ...foundry, css } },
  };
}

/**
 * A resolved theme as a DTCG 2025.10 document. Roles carry `$extensions.foundry.required` and the contract pairs they
 * are the foreground of; extensions carry `extension: true` and their own pairs.
 */
export function toDtcg(theme: ResolvedTheme): Node {
  const t = checkResolved(theme);
  const color: Node = { $type: "color" };
  for (const role of TOKEN_ROLES) {
    const pairs = PAIRS.filter((p) => p.fg === role).map((p) => ({ bg: p.bg, min: p.min, purpose: p.purpose }));
    color[role] = tokenNode(t, t.color[role], `color.${role}`, { required: true, ...(pairs.length > 0 ? { pairs } : {}) });
  }
  for (const [name, values] of Object.entries(t.extensions)) {
    const pairs = t.extensionPairs.filter((p) => p.fg === name).map((p) => ({ bg: p.bg, min: p.min, purpose: p.purpose }));
    color[name] = tokenNode(t, values, `color.${name}`, { extension: true, ...(pairs.length > 0 ? { pairs } : {}) });
  }
  const doc: Node = {
    $description: `Theme ${t.id} (token contract v1)`,
    $extensions: { foundry: { id: t.id, contract: 1, modes: t.modes } },
    color,
  };
  if (t.fonts) {
    const font: Node = { $type: "fontFamily" };
    for (const k of ["ui", "display", "mono"] as const) if (t.fonts[k] !== undefined) font[k] = { $value: t.fonts[k] };
    doc["font"] = font;
  }
  return doc;
}

interface Token {
  readonly type: string | undefined;
  readonly node: Node;
}

/** Every token of the document by dotted path, with its `$type` (own, or inherited from the nearest group). */
function collect(doc: Node): Map<string, Token> {
  const out = new Map<string, Token>();
  const walk = (node: Node, path: string[], inherited: string | undefined, depth: number): void => {
    if (depth > 32) throw new TokenBuildError("bad-document", path.join("."), "the document nests deeper than 32 groups");
    const type = typeof node["$type"] === "string" ? node["$type"] : inherited;
    if (Object.hasOwn(node, "$value")) {
      out.set(path.join("."), { type, node });
      return;
    }
    for (const [k, v] of Object.entries(node)) {
      if (k.startsWith("$") || k === "__proto__" || !isNode(v)) continue;
      walk(v, [...path, k], type, depth + 1);
    }
  };
  walk(doc, [], undefined, 0);
  return out;
}

const ALIAS = /^\{([^{}]+)\}$/;

/** The raw value of a token in a mode: `$extensions.mode.<mode>` when present, else `$value`. */
function rawIn(tok: Token, mode: Mode, fallbackMode: Mode): unknown {
  const ext = isNode(tok.node["$extensions"]) ? tok.node["$extensions"] : {};
  const modes = isNode(ext["mode"]) ? ext["mode"] : {};
  return mode !== fallbackMode && Object.hasOwn(modes, mode) ? modes[mode] : tok.node["$value"];
}

/** Resolve aliases for one mode; throws alias-cycle, alias-depth or alias-missing. */
function resolveIn(tokens: Map<string, Token>, path: string, mode: Mode, def: Mode): string {
  const seen: string[] = [path];
  let tok = tokens.get(path);
  if (!tok) throw new TokenBuildError("alias-missing", path, `token ${short(path)} does not exist`);
  let raw = rawIn(tok, mode, def);
  for (let hops = 0; typeof raw === "string" && ALIAS.test(raw); hops++) {
    const target = (ALIAS.exec(raw)?.[1] ?? "").trim();
    if (hops >= MAX_ALIAS_DEPTH) throw new TokenBuildError("alias-depth", path, `alias chain from ${short(path)} is deeper than ${MAX_ALIAS_DEPTH}`);
    if (seen.includes(target)) throw new TokenBuildError("alias-cycle", path, `alias cycle: ${[...seen, target].map((p) => p.slice(0, 40)).join(" -> ")}`);
    tok = tokens.get(target);
    if (!tok) throw new TokenBuildError("alias-missing", path, `${short(path)} refers to ${short(target)}, which does not exist`);
    seen.push(target);
    raw = rawIn(tok, mode, def);
  }
  if (tok.type !== undefined && tok.type !== "color") throw new TokenBuildError("bad-value", path, `${short(path)} resolves to a ${short(tok.type)} token, not a colour`);
  const css = fromDtcgColor(raw);
  if (css === null || !COLOR_VALUE.test(css)) throw new TokenBuildError("bad-value", path, `${short(path)} in ${mode} is not a colour (${short(typeof raw === "string" ? raw : JSON.stringify(raw))})`);
  return css;
}

/** The authored literal kept by toDtcg, used only when it reads as the same colour as the resolved value. */
function authored(tok: Token | undefined, mode: Mode, resolved: string): string {
  const ext = tok && isNode(tok.node["$extensions"]) ? tok.node["$extensions"] : {};
  const f = isNode(ext["foundry"]) ? ext["foundry"] : {};
  const css = isNode(f["css"]) ? f["css"][mode] : undefined;
  return typeof css === "string" && COLOR_VALUE.test(css) && sameColor(css, resolved) ? css : resolved;
}

function readModes(meta: Node, tokens: Map<string, Token>): Partial<Record<Mode, ModeFlags>> {
  if (isNode(meta["modes"])) {
    const out: Partial<Record<Mode, ModeFlags>> = {};
    for (const [k, v] of Object.entries(meta["modes"])) {
      if (!(MODES as readonly string[]).includes(k) || !isNode(v)) throw new TokenBuildError("bad-document", `modes.${k}`, `unknown mode ${short(k)}`);
      out[k as Mode] = { ...(v["default"] === true ? { default: true } : {}), ...(v["forced"] === true ? { forced: true } : {}) };
    }
    const defaults = Object.values(out).filter((f) => f?.default === true).length;
    if (defaults !== 1) throw new TokenBuildError("bad-document", "modes", `exactly one mode must be the default (found ${defaults})`);
    return out;
  }
  // No foundry metadata: light is the default; dark exists when any token carries a dark value.
  const dark = [...tokens.values()].some((t) => isNode(t.node["$extensions"]) && isNode(t.node["$extensions"]["mode"]) && Object.hasOwn(t.node["$extensions"]["mode"], "dark"));
  return dark ? { light: { default: true }, dark: {} } : { light: { default: true } };
}

function readPairs(name: string, tok: Token): ExtensionPair[] {
  const ext = isNode(tok.node["$extensions"]) ? tok.node["$extensions"] : {};
  const f = isNode(ext["foundry"]) ? ext["foundry"] : {};
  if (!Array.isArray(f["pairs"])) return [];
  return f["pairs"].map((p: unknown, i): ExtensionPair => {
    if (!isNode(p) || typeof p["bg"] !== "string" || typeof p["min"] !== "number") throw new TokenBuildError("bad-document", `color.${name}.pairs.${i}`, "a pair needs bg and min");
    return { fg: name, bg: p["bg"], min: p["min"], purpose: typeof p["purpose"] === "string" ? p["purpose"] : `${name} on ${p["bg"]}` };
  });
}

function readFonts(doc: Node): ThemeFonts | undefined {
  const font = isNode(doc["font"]) ? doc["font"] : null;
  if (!font) return undefined;
  const out: { ui?: string; display?: string; mono?: string } = {};
  for (const k of ["ui", "display", "mono"] as const) {
    const n = font[k];
    const v = isNode(n) ? n["$value"] : undefined;
    const s: unknown = Array.isArray(v) ? (v as unknown[])[0] : v;
    if (typeof s === "string" && s.trim() !== "") out[k] = s;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * A DTCG document as a ResolvedTheme. Every contract role must exist as `color.<role>`; every other token directly
 * under `color` is an extension and must have a free name (an alias name such as `secondary` is refused). Tokens in
 * other groups (ramps, primitives) are alias targets only. Throws TokenBuildError (code says which rule) or, for
 * a missing role, a TokenBuildError with code "bad-document".
 */
export function readDtcg(json: unknown, opts: { id?: string } = {}): ResolvedTheme {
  const doc = typeof json === "string" ? (JSON.parse(json) as unknown) : json;
  if (!isNode(doc)) throw new TokenBuildError("bad-document", "", "a DTCG document is a JSON object");
  const ext = isNode(doc["$extensions"]) ? doc["$extensions"] : {};
  const meta = isNode(ext["foundry"]) ? ext["foundry"] : {};
  const tokens = collect(doc);
  const modes = readModes(meta, tokens);
  const def = defaultMode({ modes });
  const declared = modesOf({ modes });
  const valuesOf = (path: string): ModeValues => {
    const out: Partial<Record<Mode, string>> = {};
    for (const m of declared) out[m] = authored(tokens.get(path), m, resolveIn(tokens, path, m, def));
    return out;
  };
  const missing = TOKEN_ROLES.filter((r) => !tokens.has(`color.${r}`));
  if (missing.length > 0) throw new TokenBuildError("bad-document", "color", `the document lacks ${missing.length} contract role(s): ${missing.slice(0, 6).join(", ")}${missing.length > 6 ? " ..." : ""}`);
  const color = {} as Record<TokenRole, ModeValues>;
  for (const role of TOKEN_ROLES) color[role] = valuesOf(`color.${role}`);
  const extensions: Record<string, ModeValues> = {};
  const extensionPairs: ExtensionPair[] = [];
  for (const [path, tok] of tokens) {
    const parts = path.split(".");
    if (parts.length !== 2 || parts[0] !== "color" || isTokenRole(parts[1])) continue;
    const name = parts[1] ?? "";
    assertExtensionName(name, path);
    extensions[name] = valuesOf(path);
    extensionPairs.push(...readPairs(name, tok));
  }
  const id = typeof meta["id"] === "string" ? meta["id"] : (opts.id ?? "imported");
  if (!/^[a-z][a-z0-9-]*$/.test(id)) throw new TokenBuildError("bad-document", "id", `theme id ${short(id)} must be a lower-case slug`);
  const fonts = readFonts(doc);
  return checkResolved({ id, contract: 1, modes, color, extensions, extensionPairs, ...(fonts ? { fonts } : {}) });
}
