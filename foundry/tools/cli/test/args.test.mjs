import test from "node:test";
import assert from "node:assert/strict";
import { helpFor, parseArgs } from "../src/args.mjs";
import { FoundryError } from "../src/errors.mjs";

const spec = {
  name: "demo", usage: "demo <id> [--limit N]", summary: "Demo command.",
  positionals: { min: 1, max: 2, names: ["id", "other"] },
  flags: { limit: { type: "number", default: 10, doc: "how many" }, tag: { type: "list", doc: "tags" }, name: { type: "string" }, loud: { type: "boolean" } },
};
const code = (fn) => { try { fn(); } catch (e) { assert.ok(e instanceof FoundryError, String(e)); return e.code; } return "none"; };

test("parses positionals, typed flags, defaults and --flag=value", () => {
  const { positionals, flags } = parseArgs(["a", "--limit", "3", "--tag=x,y", "--tag", "z", "--name=q r", "--loud", "b"], spec);
  assert.deepEqual(positionals, ["a", "b"]);
  assert.equal(flags.limit, 3);
  assert.deepEqual(flags.tag, ["x", "y", "z"]);
  assert.equal(flags.name, "q r");
  assert.equal(flags.loud, true);
  assert.equal(parseArgs(["a"], spec).flags.limit, 10);
});

test("an unknown flag is FND-E002 and a flag that looks like a prototype key is unknown too", () => {
  assert.equal(code(() => parseArgs(["a", "--nope"], spec)), "FND-E002");
  assert.equal(code(() => parseArgs(["a", "--__proto__=1"], spec)), "FND-E002");
  assert.equal(code(() => parseArgs(["a", "--constructor"], spec)), "FND-E002");
  assert.equal(code(() => parseArgs(["a", "-x"], spec)), "FND-E002");
  assert.equal({}.polluted, undefined);
});

test("missing and extra positionals, missing values and bad numbers are usage errors", () => {
  assert.equal(code(() => parseArgs([], spec)), "FND-E001");
  assert.equal(code(() => parseArgs(["a", "b", "c"], spec)), "FND-E001");
  assert.equal(code(() => parseArgs(["a", "--limit"], spec)), "FND-E001");
  assert.equal(code(() => parseArgs(["a", "--limit", "many"], spec)), "FND-E001");
  assert.equal(code(() => parseArgs(["a", "--loud=maybe"], spec)), "FND-E001");
});

test("-- ends flag parsing, a lone dash is a positional, --no-flag negates a boolean", () => {
  assert.deepEqual(parseArgs(["--", "--limit", "-"], spec).positionals, ["--limit", "-"]);
  assert.deepEqual(parseArgs(["-", "x"], spec).positionals, ["-", "x"]);
  assert.equal(parseArgs(["a", "--no-loud"], spec).flags.loud, false);
  assert.equal(code(() => parseArgs(["a", "--no-name"], spec)), "FND-E002");
});

test("--help skips positional validation and the help text is generated from the spec", () => {
  assert.equal(parseArgs(["--help"], spec).flags.help, true);
  assert.equal(parseArgs(["-h"], spec).flags.help, true);
  const text = helpFor(spec).join("\n");
  assert.match(text, /usage: foundry demo <id> \[--limit N\]/);
  assert.match(text, /--limit <number> {2}how many \(default 10\)/);
  assert.match(text, /--json/);
});
