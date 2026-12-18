// `foundry doctor [--ci|--prod [--url U]]`: app diagnostics (lock integrity, drift, generated set, env, outdated,
// advisories, unused modules, re-implemented capabilities, secrets scan, contrast) and, with --prod, the first-deploy
// preflight. Any fail exits 1 (FND-E050); warnings never fail. --ci also fails on an advisory unapplied for over 14 days
// or with no release date.
import { EXIT } from "../../cli/src/index.mjs";
import { formatFndError } from "../../cli/src/contract.mjs";
import { appModel } from "../../apply/src/index.mjs";
import { appFindings } from "./doctor-checks.mjs";
import { appContext, installedRows, readRel, textOf } from "./lib.mjs";
import { prodFindings, urlFindings } from "./preflight.mjs";
import { appTextFiles } from "./stage.mjs";

export const spec = {
  name: "doctor",
  usage: "doctor [--ci] [--prod [--url <url>] [--health <path>]]",
  summary: "App diagnostics; --prod adds the first-deploy preflight (env, database, bypasses, scheduler, health, headers)",
  positionals: { min: 0, max: 0 },
  flags: {
    ci: { type: "boolean", doc: "also fail on a security advisory unapplied for over 14 days (or undated)" },
    prod: { type: "boolean", doc: "the first-deploy preflight, judged against this process's environment" },
    url: { type: "string", doc: "with --prod: the deployed app's base URL (http or https)" },
    health: { type: "string", default: "/api/health", doc: "with --url: the health route" },
  },
};

const ORDER = { fail: 0, warn: 1, info: 2 };

export async function run(ctx) {
  if (ctx.flags.url !== undefined && !ctx.flags.prod) ctx.out.log("--url is read only with --prod");
  const { appDir, lock } = appContext(ctx);
  const findings = await appFindings(ctx, appDir, lock, { ci: Boolean(ctx.flags.ci) });
  if (ctx.flags.prod) {
    const installed = new Set(installedRows(lock).map((r) => r.id));
    const appTexts = appTextFiles(appDir, lock).map((rel) => textOf(readRel(appDir, rel))).filter((t) => t !== null);
    findings.push(...prodFindings(appModel(appDir, lock), ctx.env, { installed, appTexts, jobsText: textOf(readRel(appDir, `${lock.dest}/registry/jobs.ts`)) }));
    if (ctx.flags.url !== undefined) findings.push(...(await urlFindings(ctx.flags.url, ctx.flags.health)));
  }
  findings.sort((a, b) => ORDER[a.level] - ORDER[b.level]);
  const fails = findings.filter((x) => x.level === "fail");
  const lines = findings.map((x) => `${x.level.toUpperCase().padEnd(4)} ${x.check}: ${x.text}`);
  lines.push(`doctor${ctx.flags.prod ? " --prod" : ""}: ${fails.length} failure(s), ${findings.filter((x) => x.level === "warn").length} warning(s)`);
  if (ctx.flags.prod && fails.length === 0) lines.push("next: deploy, then read the logs the morning after (first scheduled tick ran, no dead handler, no 5xx cluster)");
  ctx.out.respond({ ok: fails.length === 0, findings }, lines, { cap: 120 });
  if (fails.length > 0) {
    const checks = [...new Set(fails.map((x) => x.check))].join(", ");
    ctx.out.errorLines(formatFndError("FND-E050", { module: "the app", check: `doctor (${checks})` }).lines);
    return EXIT.verify;
  }
  return EXIT.ok;
}
