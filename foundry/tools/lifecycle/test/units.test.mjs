// Pure helpers: semver order, CHANGELOG sections (tags, dates, MIGRATION blocks), the unified diff (round-tripped
// through git apply), git merge-file and its marker reader, and the advisories reader.
import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { HAS_GIT, git, tmp, write, read } from "./helpers.mjs";
import { behindKind, compareVersions, parseChangelog, sectionsBetween } from "../src/lib.mjs";
import { unifiedDiff } from "../src/udiff.mjs";
import { conflictHunks, hasMarkers, markerLines, mergeText } from "../src/merge.mjs";
import { ageDays, isStale } from "../src/advisories.mjs";

test("versions order by semver with prereleases first; behindKind names the step", () => {
  assert.equal(compareVersions("1.10.0", "1.9.9"), 1);
  assert.equal(compareVersions("2.0.0-rc.1", "2.0.0"), -1);
  assert.equal(compareVersions("1.0.0", "not-a-version"), 0, "unparseable never reads as newer");
  assert.equal(behindKind("1.0.0", "1.0.1"), "patch");
  assert.equal(behindKind("1.0.0", "1.2.0"), "minor");
  assert.equal(behindKind("1.4.2", "2.0.0"), "major");
  assert.equal(behindKind("1.0.1", "1.0.0"), null);
});

test("parseChangelog reads versions, dates, tags and multi-line MIGRATION blocks; subsections do not end a release", () => {
  const text = "# Changelog\n\n## 2.0.0 2026-11-02\n\n### Changed\n\n- [breaking] renamed x\n- [security:critical] fixed y\n\nMIGRATION: rename x to z\n  and rerun the seed\n\n## [1.1.0]\n\n- [feat] one\n";
  const [two, one] = parseChangelog(text);
  assert.equal(two.version, "2.0.0");
  assert.equal(two.date, "2026-11-02");
  assert.deepEqual(two.entries.map((e) => e.tags), [["breaking"], ["security"]]);
  assert.equal(two.migration, "rename x to z\n  and rerun the seed");
  assert.equal(one.version, "1.1.0");
  assert.equal(one.date, null);
  assert.deepEqual(sectionsBetween([two, one], "1.0.0", "1.1.0").map((s) => s.version), ["1.1.0"]);
});

test("advisory age: dated releases count days, an undated one is stale (fails closed)", () => {
  const now = Date.parse("2026-12-17T12:00:00Z");
  assert.equal(ageDays({ date: "2026-12-10" }, now), 7);
  assert.equal(isStale({ date: "2026-12-10" }, now), false);
  assert.equal(isStale({ date: "2026-11-01" }, now), true);
  assert.equal(isStale({ date: null }, now), true);
});

test("unifiedDiff output round-trips through git apply: edits, additions, deletions and missing final newlines", { skip: !HAS_GIT && "git is not installed" }, () => {
  const dir = tmp();
  const cases = [
    ["a.txt", "one\ntwo\nthree\nfour\nfive\nsix\nseven\neight\n", "one\nTWO\nthree\nfour\nfive\nsix\nseven\neight\nnine\n"],
    ["b.txt", "no newline", "no newline\nbut more"],
    ["c.txt", null, "fresh\n"],
    ["d.txt", "gone\n", null],
    ["e.txt", "tab\there\n", "tab\tthere\n"],
  ];
  for (const [rel, before] of cases) if (before !== null) write(dir, rel, before);
  assert.equal(git(["init", "-q", "."], dir).status, 0);
  write(dir, "x.patch", cases.map(([rel, a, b]) => unifiedDiff(a, b, { oldPath: rel })).join(""));
  const r = git(["apply", "x.patch"], dir);
  assert.equal(r.status, 0, r.stderr);
  for (const [rel, , after] of cases) {
    if (after === null) assert.throws(() => read(dir, rel));
    else assert.equal(read(dir, rel), after);
  }
  assert.equal(unifiedDiff("same\n", "same\n", { oldPath: "z" }), "");
});

test("mergeText merges separate hunks cleanly and marks overlapping ones; conflictHunks reads both sides", { skip: !HAS_GIT && "git is not installed" }, () => {
  const env = { PATH: process.env.PATH };
  const base = "a\nb\nc\nd\ne\nf\ng\nh\n";
  const clean = mergeText(base.replace("b\n", "B\n"), base, base.replace("g\n", "G\n"), env);
  assert.equal(clean.conflicts, 0);
  assert.equal(clean.text, "a\nB\nc\nd\ne\nf\nG\nh\n");
  const clash = mergeText(base.replace("d\n", "app\n"), base, base.replace("d\n", "up\n"), env);
  assert.equal(clash.conflicts, 1);
  assert.ok(hasMarkers(clash.text));
  assert.deepEqual(conflictHunks(clash.text).map((h) => [h.app, h.upstream]), [[["app"], ["up"]]]);
  assert.equal(hasMarkers("no <<<<<<< markers here\n"), false);
});

test("the merge runs with no user or system git configuration and no prompt", { skip: !HAS_GIT && "git is not installed" }, () => {
  const home = tmp();
  write(home, ".gitconfig", "[merge]\n\tconflictstyle = diff3\n");
  const base = "x\ny\n";
  const r = mergeText("x\nA\n", base, "x\nB\n", { PATH: process.env.PATH, HOME: home, GIT_CONFIG_GLOBAL: join(home, ".gitconfig") });
  assert.doesNotMatch(r.text, /^\|\|\|\|\|\|\|/m, "the user's diff3 style is not picked up");
});

test("hasMarkers sees any marker line on its own, LF or CRLF, and nothing else", () => {
  for (const t of ["a\r\n<<<<<<< app\r\nx\r\n=======\r\ny\r\n>>>>>>> upstream\r\n", "a\n=======\nb\n", "a\n>>>>>>> upstream\n", "x\n||||||| base\n", "<<<<<<<\n"]) assert.equal(hasMarkers(t), true, JSON.stringify(t));
  for (const t of ["a == b\n", "x\n========\n", "// <<<<<<< in a comment\n", "Title\n===\n"]) assert.equal(hasMarkers(t), false, JSON.stringify(t));
  assert.equal(hasMarkers("a\r\n=======\r\nb\r\n"), true, "a CRLF block with only its middle line left");
  assert.deepEqual(markerLines("a\r\n=======\r\nb\r\n>>>>>>> upstream\r\n"), [{ line: 2, marker: "=======" }, { line: 4, marker: ">>>>>>>" }]);
  assert.deepEqual(conflictHunks("<<<<<<< app\r\na\r\n=======\r\nb\r\n>>>>>>> upstream\r\n"), [{ line: 1, app: ["a"], upstream: ["b"] }]);
});
