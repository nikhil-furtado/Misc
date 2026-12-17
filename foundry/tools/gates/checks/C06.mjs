// C06 Env discipline (FRAMEWORK-SPEC 4.5): env is read only in the module's env file (src/env.ts; env.py or
// settings.py for Python) and never in foundation code; every name read is declared (env or uses_env); a name is
// owned once per manifest and per composition (the owner table ENV-OWNERS.json of the synthesis decides who may own
// it, and lists the cross-track pairs that may both own one); a secret has no default.
import { join } from "node:path";
import { readFileSync } from "node:fs";
import { isFile } from "../../cli/src/index.mjs";
import { applyAllows, checkMain, finding, lineOf } from "../lib/findings.mjs";
import { codeFiles, envReadsOf, isTestFile, readText, stripComments } from "../lib/source.mjs";
import { moduleClosure } from "../lib/context.mjs";

export const meta = { id: "C06", title: "Env discipline", fast: true, minScanned: 1, applies: (s) => (codeFiles(s.dir).length > 0 ? true : "no code files") };

const SECRET_SHAPE = /(?:^|_)(?:SECRET|PASSWORD|PASSWD|PASSPHRASE|TOKEN|APIKEY|KEY|HASH|SALT|CREDENTIALS?)$/;

function isEnvFile(ctx, rel) {
  const { js, py } = ctx.rules.envFile;
  return rel.endsWith(".py") ? py.some((n) => rel === n || rel.endsWith(`/${n}`)) : js.includes(rel);
}

export function check(subject, ctx) {
  const files = codeFiles(subject.dir).filter((f) => !isTestFile(f));
  const out = [];
  const m = subject.manifest;
  if (subject.type === "unit" || ["tooling", "process", "template"].includes(subject.layer)) {
    // Tools read their own environment where they run; only the secret-default rule (C12) applies to them.
    return { findings: [], scanned: files.length, notes: ["tooling layer: env reads are not restricted"] };
  }
  const owned = (m.env ?? []).map((e) => e.name);
  const used = m.uses_env ?? [];
  const declared = new Set([...owned, ...used]);
  const manifestText = isFile(join(subject.dir, "module.json")) ? readFileSync(join(subject.dir, "module.json"), "utf8") : "";
  for (const rel of files) {
    const kind = rel.endsWith(".py") ? "py" : "js";
    const text = readText(join(subject.dir, rel));
    const envFile = isEnvFile(ctx, rel);
    const reads = envReadsOf(text, kind);
    for (const r of reads) {
      if (subject.layer === "foundation") out.push(finding("C06.foundation-env", rel, r.line, "foundation code never reads the environment; take the value as a parameter"));
      else if (!envFile) out.push(finding("C06.env-outside-spec", rel, r.line, `the environment is read outside ${ctx.rules.envFile.js[0]}${r.name ? ` (${r.name})` : ""}`));
      if (r.computed && subject.layer !== "foundation") out.push(finding("C06.env-computed", rel, r.line, "an env name computed at run time cannot be checked against the manifest; read each variable by its literal name"));
      if (r.name && !declared.has(r.name)) out.push(finding("C06.undeclared", rel, r.line, `${r.name} is read but neither owned (env) nor declared in uses_env`));
    }
    if (envFile) {
      // Names in the typed env spec are string keys; each must be declared too.
      const code = stripComments(text, kind);
      for (const mm of code.matchAll(/["'`]([A-Z][A-Z0-9_]{2,})["'`]/g)) if (!declared.has(mm[1])) out.push(finding("C06.undeclared", rel, code.slice(0, mm.index).split("\n").length, `${mm[1]} appears in the env spec but is not declared in the manifest`));
    }
  }
  const seen = new Set();
  for (const n of owned) {
    if (seen.has(n)) out.push(finding("C06.owned-twice", "module.json", lineOf(manifestText, `"${n}"`), `${n} is declared twice in env`));
    seen.add(n);
    if (used.includes(n)) out.push(finding("C06.owned-and-used", "module.json", lineOf(manifestText, `"${n}"`), `${n} is both owned (env) and listed in uses_env`));
  }
  for (const e of m.env ?? []) {
    if (e.secret && e.dev_default !== null && e.dev_default !== undefined) out.push(finding("C06.secret-default", "module.json", lineOf(manifestText, `"${e.name}"`), `secret ${e.name} has a dev_default; a secret has no default anywhere`));
    if (!e.secret && SECRET_SHAPE.test(e.name) && e.dev_default) out.push(finding("C06.secret-shaped-default", "module.json", lineOf(manifestText, `"${e.name}"`), `${e.name} looks like a secret but is declared secret: false with a default`, "warning"));
  }
  const table = ctx.envOwners;
  if (table) {
    for (const n of owned) {
      const row = table[n];
      if (!row) out.push(finding("C06.owner-unknown", "module.json", lineOf(manifestText, `"${n}"`), `${n} is not in the owner table (ENV-OWNERS.json)`, "warning"));
      else if (!row.owners.includes(subject.id)) out.push(finding("C06.not-owner", "module.json", lineOf(manifestText, `"${n}"`), `${n} is owned by ${row.owners.join(", ")} per the owner table; declare it in uses_env`));
    }
  }
  // One owner per name inside the composition this module brings (its requires closure).
  const owners = new Map();
  for (const id of moduleClosure(ctx, subject.id)) {
    const man = id === subject.id ? m : ctx.modules.get(id)?.manifest;
    for (const e of man?.env ?? []) owners.set(e.name, [...new Set([...(owners.get(e.name) ?? []), id])]);
  }
  for (const [name, ids] of owners) {
    if (ids.length < 2 || !ids.includes(subject.id)) continue;
    const listed = table?.[name]?.owners ?? [];
    if (!ids.every((id) => listed.includes(id))) out.push(finding("C06.two-owners", "module.json", lineOf(manifestText, `"${name}"`), `${name} is owned by ${ids.join(" and ")} inside one composition`));
  }
  return { findings: applyAllows("C06", out, subject.dir, { allowable: ctx.rules.allowable }), scanned: files.length };
}

await checkMain(meta, import.meta.url);
