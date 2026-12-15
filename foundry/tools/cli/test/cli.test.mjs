// Process-level contract: exit codes, error format, stdout versus stderr, Foundry home resolution.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, FoundryError } from "../src/errors.mjs";
import { isFoundryHome, resolveHome } from "../src/home.mjs";
import { BIN, FIXTURE_HOME, FOUNDRY, cli, copyHome, inProc, tmp, write } from "./helpers.mjs";

const twoLines = (stderr) => {
  const lines = stderr.split("\n").filter((l) => l !== "");
  return lines.length === 2 && /^FND-E\d{3} \S/.test(lines[0]) && /^Fix: \S/.test(lines[1]);
};

test("[INV-foundry-cli-core-6] exit codes: 0 ok, 1 verification failed, 2 usage, 3 conflict, 4 environment, each distinct", async () => {
  assert.equal((await inProc(["search", "rate limit"])).code, 0);
  const broken = copyHome();
  write(broken, "modules/broken-one/module.json", { id: "broken-one" });
  assert.equal((await inProc(["index", "--check"], { home: broken })).code, 1, "an invalid manifest fails the index");
  assert.equal((await inProc(["search", "x", "--nope"])).code, 2, "usage error");
  assert.equal((await inProc(["bogus-command"])).code, 2);
  assert.equal((await inProc(["plan", "auth-sessions", "auth-sessions-alt"])).code, 3, "exclusive capability conflict");
  assert.equal((await inProc(["search", "x"], { home: join(tmp(), "missing") })).code, 4, "no Foundry checkout");
  assert.equal((await inProc(["verify", "x"])).code, 4, "a command whose unit is not installed is an environment problem");
});

test("[INV-foundry-cli-core-12] every error path prints FND-Exxx, one cause line and one Fix line, and nothing on stdout", async () => {
  const bigHome = copyHome();
  write(bigHome, "BUILD-PLAN.json", { version: 1, units: "not a list" });
  const cases = [
    [[]], [["bogus"]], [["search"]], [["search", "x", "--nope"]], [["show", "nothing-here"]], [["show", "template:nothing"]], [["plan", "nothing-here"]],
    [["plan", "template:fixture-app", "--option", "nope=1"]], [["plan", "template:fixture-app", "--option", "billing=zzz"]], [["plan", "template:fixture-app", "--option", "tenancy=rls"]],
    [["plan", "auth-sessions", "auth-sessions-alt"]], [["plan", "needs-newer-core"]], [["brief", "no-such-unit"]], [["new-module", "x-y"]], [["new-module", "core-errors", "--layer", "platform", "--track", "node"]],
    [["pins"]], [["pins", "bogus"]], [["pins", "add", "left-pad@^1.0.0", "--reason", "r", "--module", "core-errors"]], [["pins", "install", "no-such"]], [["explain", "nope"]], [["help", "nope"]],
    [["verify", "core-errors"]], [["brief", "u-auth"], bigHome], [["build-queue", "--tier", "Z"]],
  ];
  for (const [args, home] of cases) {
    const r = await inProc(args, home ? { home } : {});
    assert.notEqual(r.code, 0, `${args.join(" ")} should fail`);
    assert.ok(twoLines(r.stderr), `${args.join(" ")}: stderr was ${JSON.stringify(r.stderr)}`);
    if (!(args[0] === "plan" && r.code === 3)) assert.equal(r.stdout, "", `${args.join(" ")}: stdout must stay empty on an error (only a conflicted plan prints its report)`);
  }
});

test("an unexpected exception is reported as FND-E090 in two lines, never as a stack trace", () => {
  for (const err of [new TypeError("boom\nsecond line"), Object.assign(new Error("x"), { code: "EACCES", syscall: "open" }), "a thrown string", null]) {
    const { lines, exit } = describe(err);
    assert.equal(lines.length, 2);
    assert.match(lines[0], /^FND-E090 /);
    assert.match(lines[1], /^Fix: /);
    assert.equal(exit, 4);
    assert.ok(lines.every((l) => !l.includes("\n") && !l.includes("file://") && !l.includes("node:internal")), "no stack frames and no embedded newline");
  }
  assert.ok(describe(new FoundryError("FND-E001", { detail: "a\nb" })).lines.every((l) => !l.includes("\n")));
});

test("[INV-foundry-cli-core-5] data goes to stdout and diagnostics to stderr, so --json stays parseable beside a warning", async () => {
  const home = copyHome();
  write(home, "modules/broken-one/module.json", { id: "broken-one", nope: true });
  const r = await inProc(["search", "rate limit", "--json"], { home });
  assert.equal(r.code, 0);
  assert.equal(JSON.parse(r.stdout).fit, true);
  assert.match(r.stderr, /warning: 1 manifest\(s\) skipped as invalid: broken-one/);
  const q = await inProc(["build-queue"]);
  assert.ok(q.lines.every((l) => /^[a-z0-9-]+ {2}tier /.test(l)), "stdout carries unit lines only");
  assert.match(q.stderr, /ready; \d+ of \d+ units verified/);
  const e = await inProc(["show", "nothing-here", "--json"]);
  assert.equal(e.stdout, "", "an error prints nothing on stdout even with --json");
});

test("[INV-foundry-cli-core-13] Foundry home is FOUNDRY_HOME or the checkout of the CLI file, a bad value is FND-E093 and exit 4", () => {
  const empty = tmp();
  const bad = cli(["search", "x"], { env: { FOUNDRY_HOME: empty } });
  assert.equal(bad.status, 4);
  assert.match(bad.stderr, /^FND-E093 /);
  assert.ok(twoLines(bad.stderr));
  assert.equal(cli(["search", "x"], { env: { FOUNDRY_HOME: join(empty, "does-not-exist") } }).status, 4);
  const fallback = cli(["brief", "foundry-cli-core"], { cwd: empty });
  assert.equal(fallback.status, 0, "without FOUNDRY_HOME the CLI uses its own checkout");
  assert.match(fallback.stdout, /^# Brief: foundry-cli-core$/m);
  assert.equal(isFoundryHome(FIXTURE_HOME), true);
  assert.equal(isFoundryHome(empty), false);
  assert.equal(resolveHome({ env: { FOUNDRY_HOME: "  " }, ownHome: FOUNDRY }), FOUNDRY, "a blank value is unset");
  assert.throws(() => resolveHome({ env: { FOUNDRY_HOME: empty }, ownHome: FOUNDRY }), (e) => e.code === "FND-E093");
});

test("home is never read from an app lock or the current directory", () => {
  const app = tmp();
  writeFileSync(join(app, "foundry.lock.json"), JSON.stringify({ foundry: { schema: 1, kit: "0.1.0", home: FIXTURE_HOME }, home: FIXTURE_HOME }));
  mkdirSync(join(app, "modules"), { recursive: true });
  const r = cli(["brief", "foundry-cli-core"], { cwd: app });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^# Brief: foundry-cli-core/m, "the real plan answered, not the fixture named in the lock or the modules dir in the cwd");
});

test("help works from an empty directory with FOUNDRY_HOME set, and an unknown home is not needed for help", () => {
  const r = cli(["help"], { cwd: tmp(), env: { FOUNDRY_HOME: FOUNDRY } });
  assert.equal(r.status, 0);
  assert.match(r.stdout, /^Find:/m);
  const noHome = cli(["help"], { cwd: tmp(), env: { FOUNDRY_HOME: tmp() } });
  assert.equal(noHome.status, 0, "help needs no checkout");
});

test("a reader that closes the pipe early ends the process with exit 0 and no error text", { skip: process.platform === "win32" }, () => {
  const script = 'node_bin="$1"; "$2" "$node_bin" help --json | (exec 0<&-; sleep 0.5); echo "exit=${PIPESTATUS[0]}"';
  const r = spawnSync("bash", ["-c", script, "bash", BIN, process.execPath], { encoding: "utf8", env: { ...process.env, FOUNDRY_HOME: FOUNDRY }, timeout: 60000 });
  assert.match(r.stdout, /^exit=0$/m, r.stderr);
  assert.equal(r.stderr, "");
});
