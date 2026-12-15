// search, show and plan: bounded output, the no-match protocol, safe printing and the dry-run guarantee.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { copyHome, inProc, readJ, snapshot, tmp, write, cli, FIXTURE_HOME } from "./helpers.mjs";
import { clean } from "../src/output.mjs";

const NO_FIT = "no module fits: build it in the app, do not bend a near-miss.";
const bulkHome = (count) => {
  const home = copyHome();
  const base = readJ(home, "modules/sec-rate-limit/module.json");
  for (let i = 0; i < count; i += 1) {
    const id = `rate-limit-${String(i).padStart(2, "0")}`;
    write(home, `modules/${id}/module.json`, { ...base, id, title: `Rate limiter ${i}`, lessons: [] });
  }
  return home;
};

test("search 'rate limit' --json exits 0 with a parseable result list", async () => {
  const r = await inProc(["search", "rate limit", "--json"]);
  assert.equal(r.code, 0);
  const j = JSON.parse(r.stdout);
  assert.equal(j.fit, true);
  assert.equal(j.results[0].id, "sec-rate-limit");
  const child = cli(["search", "rate limit", "--json"], { env: { FOUNDRY_HOME: FIXTURE_HOME } });
  assert.equal(child.status, 0);
  assert.equal(JSON.parse(child.stdout).results[0].id, "sec-rate-limit");
});

test("search text output is at most 12 lines however many modules match", async () => {
  const home = bulkHome(40);
  for (const query of ["rate limit", "rate limiter", "limiter", "fixed window budgets", "rate"]) {
    const r = await inProc(["search", query], { home });
    assert.equal(r.code, 0);
    assert.ok(r.lines.length <= 12, `${query}: ${r.lines.length} lines`);
  }
  const many = await inProc(["search", "rate limit", "--limit", "500"], { home });
  assert.ok(many.lines.length <= 12, "--limit cannot lift the line cap");
  assert.match(many.lines.at(-2), /more match/, "truncation is announced");
  assert.match(many.lines.at(-1), /^next: foundry show /);
});

test("search finds modules by intent words, synonyms and capability names", async () => {
  const ids = async (q) => JSON.parse((await inProc(["search", q, "--json"])).stdout).results.map((x) => x.id);
  assert.ok((await ids("login")).includes("auth-sessions"));
  assert.ok((await ids("payments")).includes("pay-gateway"));
  assert.ok((await ids("chart")).includes("ui-charts"));
  assert.deepEqual((await ids("auth.session")).slice(0, 2).sort(), ["auth-sessions", "auth-sessions-alt"]);
  assert.equal((await ids("sec-rate-limit"))[0], "sec-rate-limit", "an exact id ranks first");
});

test("[INV-foundry-cli-core-16] a query nothing fits prints nearest capabilities and the no-match line, exit 0", async () => {
  for (const q of ["gantt chart", "dark mode", "quantum teleporter"]) {
    const r = await inProc(["search", q]);
    assert.equal(r.code, 0, q);
    assert.ok(r.lines.includes(NO_FIT), `${q}: ${r.stdout}`);
    assert.ok(r.lines.length <= 12);
    const j = JSON.parse((await inProc(["search", q, "--json"])).stdout);
    assert.equal(j.fit, false);
  }
  const g = await inProc(["search", "gantt chart"]);
  assert.match(g.stdout, /nearest capabilities: .*ui\.chart \(ui-charts\)/);
  assert.match(g.stdout, /not built/, "a capability with no module says so");
  const hit = await inProc(["search", "rate limit"]);
  assert.ok(!hit.stdout.includes(NO_FIT), "a fitting module never prints the no-match line");
});

test("search with an empty or flag-only query is a usage error, never a full listing", async () => {
  assert.equal((await inProc(["search"])).code, 2);
  assert.equal((await inProc(["search", "   "])).code, 2);
});

test("[INV-foundry-cli-core-8] text from queries, manifests and AGENT.md cannot inject terminal control sequences", async () => {
  const esc = String.fromCharCode(27);
  const hostile = `${esc}]0;owned\u0007${esc}[31mred\u202e\r\nFND-E999 fake`;
  assert.ok(!/[\u0000-\u0008\u000b-\u001f\u007f\u202e]/.test(clean(hostile)));
  assert.ok(!clean(hostile).includes("\n"));
  const home = copyHome();
  writeFileSync(join(home, "modules/sec-rate-limit/AGENT.md"), `## Use when\n${hostile}\n${"x".repeat(5000)}\n`);
  const outputs = [
    await inProc(["search", hostile], { home }),
    await inProc(["show", "sec-rate-limit"], { home }),
    await inProc(["show", hostile], { home }),
    await inProc(["plan", hostile], { home }),
    await inProc(["brief", hostile], { home }),
    await inProc(["explain", hostile], { home }),
  ];
  for (const [i, o] of outputs.entries()) {
    const text = o.stdout + o.stderr;
    assert.ok(!/[\u0000-\u0008\u000b-\u001f\u007f\u202e]/.test(text.replaceAll("\n", "")), `raw control characters in: ${text.slice(0, 120)}`);
    if (i !== 1) assert.ok(!/^FND-E999/m.test(text), "an injected line cannot pose as an error code");
  }
});

test("show prints facts, requires closure and leading AGENT.md sections, at most 80 lines", async () => {
  const r = await inProc(["show", "sec-rate-limit"]);
  assert.equal(r.code, 0);
  assert.match(r.lines[0], /^sec-rate-limit 0\.1\.0 \(api 1\)/);
  assert.ok(r.lines.some((l) => l.startsWith("requires: core-errors@1")));
  assert.ok(r.lines.some((l) => l === "## Use when"));
  const alias = await inProc(["show", "auth-session"]);
  assert.equal(alias.code, 0, "an alias shows the module it points to");
  assert.match(alias.stdout, /auth-sessions 0\.1\.0/);
  const tpl = await inProc(["show", "template:fixture-app"]);
  assert.match(tpl.stdout, /^options: profile=saas\|ops/m);
});

test("show never prints more than 80 lines, even for a huge AGENT.md or many sections", async () => {
  const home = copyHome();
  const body = Array.from({ length: 300 }, (_, i) => `## Section ${i}\n${"line\n".repeat(40)}`).join("\n");
  writeFileSync(join(home, "modules/sec-rate-limit/AGENT.md"), body);
  for (const extra of [[], ["--sections", "99"], ["--sections", "0"]]) {
    const r = await inProc(["show", "sec-rate-limit", ...extra], { home });
    assert.equal(r.code, 0);
    assert.ok(r.lines.length <= 80, `${extra.join(" ")}: ${r.lines.length}`);
  }
  const capped = await inProc(["show", "sec-rate-limit", "--sections", "99"], { home });
  assert.match(capped.lines.at(-1), /^\.\.\. \d+ more lines/);
  const json = JSON.parse((await inProc(["show", "sec-rate-limit", "--json"], { home })).stdout);
  assert.equal(json.kind, "module");
});

test("show reports a module without AGENT.md instead of failing", async () => {
  const r = await inProc(["show", "core-errors"]);
  assert.equal(r.code, 0);
  assert.ok(r.lines.length <= 80);
});

test("[INV-foundry-cli-core-10] plan writes nothing: the directory listing and every byte stay as they were", async () => {
  const home = copyHome();
  const cwd = tmp();
  mkdirSync(join(cwd, "app"));
  writeFileSync(join(cwd, "app", "keep.txt"), "x");
  const before = { home: snapshot(home), cwd: snapshot(cwd) };
  const runs = [["plan", "auth-sessions"], ["plan", "auth-sessions", "--full"], ["plan", "template:fixture-app", "--option", "billing=gateway"], ["plan", "auth-sessions", "auth-sessions-alt"], ["plan", "auth-sessions", "--json"], ["plan", "sec-rate-limit", "--no-tests", "--with-optional"], ["plan", "no-such"]];
  for (const args of runs) await inProc(args, { home, cwd });
  assert.deepEqual(snapshot(home), before.home);
  assert.deepEqual(snapshot(cwd), before.cwd);
  assert.ok(!readFileSync(join(home, "package.json"), "utf8").includes("left-pad"));
});

test("plan prints modules, env, tables and conflicts, within 40 lines unless --full", async () => {
  const r = await inProc(["plan", "auth-sessions"]);
  assert.equal(r.code, 0);
  assert.match(r.stdout, /^modules 4: core-errors, core-config-env, db-client, auth-sessions$/m);
  assert.match(r.stdout, /env 3 \(3 required in production\)/);
  assert.match(r.stdout, /tables 2/);
  assert.match(r.stdout, /conflicts none/);
  assert.match(r.stdout, /^next: foundry add auth-sessions$/m);
  assert.ok(r.lines.length <= 40);
  const j = JSON.parse((await inProc(["plan", "auth-sessions", "--json"])).stdout);
  assert.deepEqual(j.modules.map((m) => m.id), ["core-errors", "core-config-env", "db-client", "auth-sessions"]);
  assert.deepEqual(j.env.map((e) => e.name), ["APP_ENV", "DATABASE_URL", "SESSION_SECRET"]);
  assert.deepEqual(j.tables.map((t) => t.name), ["auth_sessions", "auth_reset_tokens"]);
  assert.deepEqual(j.conflicts, []);
});

test("[INV-foundry-cli-core-11] plan output stays within 40 lines when a plan has many conflicts, and --full lifts the cap", async () => {
  const home = bulkHome(0);
  const base = readJ(home, "modules/core-errors/module.json");
  const ids = Array.from({ length: 40 }, (_, i) => `twin-${String(i).padStart(2, "0")}`);
  for (const id of ids) write(home, `modules/${id}/module.json`, { ...base, id, provides: ["auth.session"], requires: [], env: [], db: undefined, status: "draft", lessons: [] });
  const capped = await inProc(["plan", ...ids], { home });
  assert.equal(capped.code, 3);
  assert.equal(capped.lines.length, 40, `${capped.lines.length} lines`);
  assert.match(capped.lines.at(-1), /^\.\.\. \d+ more lines \(use --full or --json\)$/);
  const full = await inProc(["plan", ...ids, "--full"], { home });
  assert.ok(full.lines.length > 80, `${full.lines.length} lines`);
  assert.ok(full.stdout.includes("twin-39"));
  assert.ok(JSON.parse((await inProc(["plan", ...ids, "--json"], { home })).stdout).conflicts.length >= 39);
});

test("plan keeps long id lists short: a header names at most 8 modules unless --full", async () => {
  const home = bulkHome(0);
  const base = readJ(home, "modules/core-errors/module.json");
  const ids = Array.from({ length: 30 }, (_, i) => `bulk-${String(i).padStart(2, "0")}`);
  for (const id of ids) write(home, `modules/${id}/module.json`, { ...base, id, provides: [], requires: [], env: [], db: undefined, status: "draft", lessons: [] });
  const r = await inProc(["plan", ...ids], { home });
  assert.equal(r.code, 0);
  assert.ok(r.lines[0].length < 200, r.lines[0].length);
  assert.match(r.lines[0], /and 22 more$/);
  assert.match(r.stdout, /bulk-29 is draft|and \d+ more \(--full\)/);
  assert.match((await inProc(["plan", ...ids, "--full"], { home })).lines[0], /bulk-29$/);
});

test("plan lists conflicts on stdout and as FND blocks on stderr, exit 3 for a dependency or capability conflict", async () => {
  const r = await inProc(["plan", "auth-sessions", "auth-sessions-alt"]);
  assert.equal(r.code, 3);
  assert.match(r.stdout, /conflict FND-E012/);
  assert.match(r.stderr, /^FND-E012 /m);
  assert.match(r.stderr, /^Fix: /m);
  assert.equal((await inProc(["plan", "needs-newer-core"])).code, 3);
});

test("plan warns about an unpinned package and a draft module, and --with-optional adds optional modules", async () => {
  const r = await inProc(["plan", "auth-sessions"]);
  assert.match(r.stdout, /left-pad-fixture is used by auth-sessions but is not in pins\.json \(FND-E073/);
  assert.match(r.stdout, /auth-sessions is draft/);
  const home = copyHome();
  const m = readJ(home, "modules/sec-rate-limit/module.json");
  write(home, "modules/sec-rate-limit/module.json", { ...m, optional: ["pay-gateway@1"] });
  assert.ok(!(await inProc(["plan", "sec-rate-limit"], { home })).stdout.includes("pay-gateway"));
  assert.match((await inProc(["plan", "sec-rate-limit", "--with-optional"], { home })).stdout, /pay-gateway/);
});

test("plan of a template applies --option, lists hidden options and refuses a hidden value", async () => {
  const r = await inProc(["plan", "template:fixture-app", "--option", "billing=gateway", "--option", "profile=ops"]);
  assert.equal(r.code, 0);
  assert.match(r.stdout, /^template fixture-app 0\.1\.0/);
  assert.match(r.stdout, /pay-gateway/);
  assert.ok(!/modules \d+:.*sec-rate-limit/.test(r.stdout));
  assert.match(r.stdout, /hidden options: billing=billing \(pay-billing is not built/);
  assert.equal((await inProc(["plan", "template:fixture-app", "--option", "tenancy=rls"])).code, 2);
  assert.equal((await inProc(["plan", "auth-sessions", "--option", "x=1"])).code, 2, "options need a template");
});
