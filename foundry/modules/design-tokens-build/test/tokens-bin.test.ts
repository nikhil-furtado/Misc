// bin/tokens.mjs end to end, as `foundry tokens build` runs it: plain Node 22 (no loader), any working directory,
// the files written only when the gate passes, exit codes 0 / 1 / 2 / 4 as the CLI's contract reads them.
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { FOUNDRY_PLAIN } from "../../design-tokens-contract/src/index";
import { buildTokens, resolveSource } from "../src/index";
import { modulePath, variant } from "./helpers/fixture";

const dir = mkdtempSync(join(tmpdir(), "dtb-bin-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const bin = modulePath("bin/tokens.mjs");
const foundry = modulePath("../../bin/foundry.mjs"); // present in a Foundry checkout, not in an app's copy
const run = (file: string, args: string[]) => spawnSync(process.execPath, [file, ...args], { cwd: dir, encoding: "utf8", env: { ...process.env, NODE_OPTIONS: "" } });

describe("tokens build (bin/tokens.mjs)", () => {
  it("builds the reference theme for Dart in the working directory, and check mode then finds no drift", () => {
    const r = run(bin, ["build", "--target", "dart", "--out", "dart"]);
    expect(r.status, r.stderr).toBe(0);
    const expected = buildTokens(resolveSource(FOUNDRY_PLAIN), { targets: ["dart"] }).files["tokens.g.dart"];
    expect(readFileSync(join(dir, "dart", "tokens.g.dart"), "utf8")).toBe(expected);
    expect(JSON.parse(run(bin, ["build", "--target", "dart", "--out", "dart", "--check", "--json"]).stdout)).toMatchObject({ ok: true, drift: [] });
    writeFileSync(join(dir, "dart", "tokens.g.dart"), "// hand edit\n");
    expect(run(bin, ["build", "--target", "dart", "--out", "dart", "--check"]).status).toBe(1);
  });
  it.runIf(existsSync(foundry))("`foundry tokens build --target dart --out <dir>` reaches it", () => {
    const r = run(foundry, ["tokens", "build", "--target", "dart", "--out", "via-cli"]);
    expect(r.status, r.stderr + r.stdout).toBe(0);
    expect(readFileSync(join(dir, "via-cli", "tokens.g.dart"), "utf8")).toContain("class AppTokens");
  });
  it("a theme that fails its own gate exits 1 and writes nothing; usage errors exit 2, an unreadable input 4", () => {
    writeFileSync(join(dir, "low.theme.json"), JSON.stringify(variant(FOUNDRY_PLAIN, { "ink-3": { light: "#9a9a9a" } }, "low-contrast")));
    const r = run(bin, ["build", "--input", "low.theme.json", "--target", "css", "--out", "low"]);
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/light: ink-3 on /);
    expect(existsSync(join(dir, "low"))).toBe(false);
    expect(run(bin, ["build", "--target", "pdf"]).status).toBe(2);
    expect(run(bin, ["build", "--theme", "Not A Theme"]).status).toBe(2);
    expect(run(bin, ["make"]).status).toBe(2);
    expect(run(bin, ["build", "--input", "missing.json"]).status).toBe(4);
  });
});
