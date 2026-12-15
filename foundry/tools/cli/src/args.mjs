// Argument parsing with a spec per command: unknown flags are errors (FND-E002), values are typed, and the
// command's --help text is generated from the same spec.
import { fail, usage } from "./errors.mjs";

const COMMON = { json: { type: "boolean", doc: "machine-readable output on stdout" }, help: { type: "boolean", doc: "print this help" } };

/**
 * spec: { name, usage, summary, positionals: { min, max, names }, flags: { name: { type, doc, default } } }
 * types: boolean | string | number | list (repeatable, comma separated). Returns { positionals, flags }.
 */
export function parseArgs(argv, spec) {
  const defs = { ...COMMON, ...(spec.flags ?? {}) };
  const flags = Object.create(null);
  for (const [name, def] of Object.entries(defs)) if (def.default !== undefined) flags[name] = def.default;
  const positionals = [];
  let i = 0;
  const value = (name, inline) => {
    if (inline !== undefined) return inline;
    const next = argv[i + 1];
    if (next === undefined || (next.startsWith("--") && next.length > 2)) usage(`flag --${name} needs a value`);
    i += 1;
    return next;
  };
  for (; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--") {
      positionals.push(...argv.slice(i + 1));
      break;
    }
    if (arg === "-h") {
      flags.help = true;
      continue;
    }
    if (!arg.startsWith("-") || arg === "-") {
      positionals.push(arg);
      continue;
    }
    if (!arg.startsWith("--")) fail("FND-E002", { name: arg });
    const eq = arg.indexOf("=");
    const raw = eq === -1 ? arg.slice(2) : arg.slice(2, eq);
    const inline = eq === -1 ? undefined : arg.slice(eq + 1);
    const negated = raw.startsWith("no-") && !Object.hasOwn(defs, raw) && Object.hasOwn(defs, raw.slice(3));
    const name = negated ? raw.slice(3) : raw;
    if (!Object.hasOwn(defs, name)) fail("FND-E002", { name: `--${raw}` });
    const def = defs[name];
    if (def.type === "boolean") {
      if (inline !== undefined && !["true", "false"].includes(inline)) usage(`flag --${name} takes no value`);
      flags[name] = negated ? false : inline !== "false";
    } else if (negated) {
      fail("FND-E002", { name: `--${raw}` });
    } else if (def.type === "number") {
      const text = value(name, inline);
      if (!/^\d+$/.test(text)) usage(`flag --${name} needs a whole number`);
      flags[name] = Number(text);
    } else if (def.type === "list") {
      const items = value(name, inline).split(",").map((s) => s.trim()).filter(Boolean);
      flags[name] = [...(flags[name] ?? []), ...items];
    } else {
      flags[name] = value(name, inline);
    }
  }
  const { min = 0, max = min, names = [] } = spec.positionals ?? {};
  if (!flags.help) {
    if (positionals.length < min) usage(`missing argument <${names[positionals.length] ?? "value"}>`);
    if (positionals.length > max) usage(`unexpected argument "${positionals[max]}"`);
  }
  return { positionals, flags };
}

/** Generated help for one command: usage line, summary, flags. */
export function helpFor(spec) {
  const defs = { ...(spec.flags ?? {}), ...COMMON };
  const lines = [`usage: foundry ${spec.usage}`, spec.summary, ""];
  for (const [name, def] of Object.entries(defs)) {
    const arg = def.type === "boolean" ? "" : ` <${def.type === "list" ? "a,b" : def.type}>`;
    lines.push(`  --${name}${arg}  ${def.doc ?? ""}${def.default !== undefined ? ` (default ${def.default})` : ""}`.trimEnd());
  }
  return lines;
}
