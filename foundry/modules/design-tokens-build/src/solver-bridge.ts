// The boundary between design-color-science's palette solver and the build. The solver fills a few contract roles
// plus two roles of its own, `secondary` and `secondary-ink`. Those names are alias names of the contract
// (`--secondary` is `var(--surface-2)`): written as extensions they would overwrite the alias. So solver-only roles
// are renamed here (SOLVER_RENAMES) and every resulting name still passes the reserved-name check; a solver role
// with no rename and a reserved name is refused with a TokenBuildError instead of being written.
import { MODES, isTokenRole, type Mode, type TokenRole } from "../../design-tokens-contract/src/index";
import { PAIR_RULES } from "../../design-color-science/src/index";
import { TokenBuildError, assertExtensionName, checkResolved, modesOf, short, type ExtensionPair, type ResolvedTheme } from "./model";

/** Solver roles that are not contract roles, and the extension names they take. */
export const SOLVER_RENAMES: Readonly<Record<string, string>> = Object.freeze({ secondary: "spot", "secondary-ink": "spot-ink" });

/** One solved role set per mode, as solvePalette returns it in `roles`. */
export type SolvedRoles = Readonly<Partial<Record<Mode, Readonly<Record<string, string>>>>>;

/**
 * Lay solved roles over a base theme (a NEW theme: an authored theme is never replaced by a solved one). Contract
 * roles replace the base value in that mode; solver-only roles become extensions under SOLVER_RENAMES (or `renames`)
 * with the solver's own pair rules for them (an extension no rule names is measured as a 3:1 mark on the canvas). Every declared mode of the base must be solved when an extension is made.
 */
export function withSolvedRoles(base: ResolvedTheme, solved: SolvedRoles, opts: { renames?: Readonly<Record<string, string>> } = {}): ResolvedTheme {
  const t = checkResolved(base);
  const renames = { ...SOLVER_RENAMES, ...(opts.renames ?? {}) };
  const rename = (name: string): string => (isTokenRole(name) ? name : Object.hasOwn(renames, name) ? (renames[name] ?? name) : name);
  const color = Object.fromEntries(Object.entries(t.color).map(([r, v]) => [r, { ...v }])) as Record<TokenRole, Partial<Record<Mode, string>>>;
  const extensions: Record<string, Partial<Record<Mode, string>>> = Object.fromEntries(Object.entries(t.extensions).map(([n, v]) => [n, { ...v }]));
  const made = new Set<string>();
  for (const m of MODES) {
    const set = solved[m];
    if (set === undefined) continue;
    if (t.modes[m] === undefined) throw new TokenBuildError("bad-option", `solved.${m}`, `the base theme does not declare ${m}`);
    for (const [role, value] of Object.entries(set)) {
      if (isTokenRole(role)) {
        color[role][m] = value;
        continue;
      }
      const name = rename(role);
      assertExtensionName(name, `solved.${m}.${role}`);
      if (Object.hasOwn(t.extensions, name)) throw new TokenBuildError("bad-name", `solved.${m}.${role}`, `the base theme already has an extension ${short(name)}`);
      (extensions[name] ??= {})[m] = value;
      made.add(name);
    }
  }
  for (const name of made) {
    const missing = modesOf(t).filter((m) => extensions[name]?.[m] === undefined);
    if (missing.length > 0) throw new TokenBuildError("bad-option", `solved.${missing[0]}`, `extension ${name} has no ${missing.join(" or ")} value: solve every declared mode`);
  }
  const seen = new Set<string>();
  const pairs: ExtensionPair[] = [];
  for (const r of PAIR_RULES) {
    const fg = rename(r.fg);
    const bg = rename(r.bg);
    if (!made.has(fg) || seen.has(`${fg} ${bg}`)) continue;
    seen.add(`${fg} ${bg}`);
    pairs.push({ fg, bg, min: r.min, purpose: r.purpose });
  }
  // A made extension the solver's table never measures (the spot colour itself is kept, not solved) still gets one
  // pair, the non-text minimum on the page, so the gate measures it instead of failing it as uncovered or skipping it.
  for (const name of made) {
    if (pairs.some((p) => p.fg === name || p.bg === name)) continue;
    pairs.push({ fg: name, bg: "canvas", min: 3, purpose: `${name} as a mark or fill edge on the page (non-text 3:1)` });
  }
  return checkResolved({ ...t, color: color, extensions, extensionPairs: [...t.extensionPairs, ...pairs] });
}
