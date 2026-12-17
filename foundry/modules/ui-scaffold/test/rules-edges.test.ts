// The UI rule pack at its edges: line numbers after an open quote, hex that is not a colour, named and white/black
// colours, text-presentation pictographs, status tags with braces or a body, which files the text rules read, where
// hatches live, and a guard that every rule stays linear in the line length. Rule-breaking text is assembled at run
// time so this file itself stays clean.
import { describe, expect, it } from "vitest";
import { lex, runRules, uiRules, type Violation } from "../rule-packs/ui.rules.mjs";

const REQ = "FR-" + "51";
const INV = "[INV-" + "fees-3]";
const run = (files: Record<string, string>, options = {}): Violation[] => runRules(uiRules(options), Object.entries(files).map(([path, text]) => ({ path, text })));
const rules = (vs: Violation[]) => vs.map((v) => `${v.rule}@${v.file}:${v.line}`);

describe("ui rule pack edges", () => {
  it("[INV-ui-scaffold-14] an apostrophe in JSX text does not shift later lines: the id is reported on its own line and a hatch above it suppresses it", () => {
    const page = ["export const A = () => (", "  <p>Don't panic</p>", ");", `const t = "${REQ} is required";`].join("\n");
    expect(rules(run({ "src/app/a.tsx": page }))).toEqual(["no-requirement-ids@src/app/a.tsx:4"]);
    const hatched = page.replace("const t", "// ui-allow: no-requirement-ids shown only in the internal audit view\nconst t");
    expect(run({ "src/app/a.tsx": hatched })).toEqual([]);
    expect(lex("a('b\nc \"d\"\ne").strings).toEqual([{ line: 1, text: "b" }, { line: 2, text: "d" }]);
    expect(lex('x = "a\\\nb"; y = "c";').strings.map((s) => s.line)).toEqual([1, 2]);
  });

  it("[INV-ui-scaffold-12] a fragment link or an id selector is not a colour; named colours, white, black and bare pictographs are", () => {
    const pass = run({
      "src/app/a.tsx": ['export const A = () => <a href="#add">Add</a>;', 'const nav = [{ href: "#fade", label: "Fade" }];', 'document.querySelector("#fade");', "const s: { color: string } = { color: tone };", "export const P = () => <p>The red team wins</p>;", "export const C = () => <p>\u00a9 \u2122 \u2192 \u2713</p>;"].join("\n"),
      "src/app/b.css": "#fade, #add:hover {\n  color: var(--ink-1);\n}\n.x { outline: 2px solid var(--focus); color: CanvasText; }",
    });
    expect(pass).toEqual([]);
    const fail = run({
      "src/app/a.css": ".a { color: #add; }\n.b { border: 1px solid Red; }\n#fade { background: tomato }",
      "src/app/b.tsx": ['export const B = () => <div style={{ color: "tomato" }} />;', 'const c = "bg-white";', 'const d = "text-black/50";', "export const E = () => <p>Done \u2714</p>;", "export const F = () => <p>Love \u2764</p>;"].join("\n"),
    });
    expect(rules(fail)).toEqual([
      "no-raw-colour@src/app/a.css:1",
      "no-raw-colour@src/app/a.css:2",
      "no-raw-colour@src/app/a.css:3",
      "no-raw-colour@src/app/b.tsx:1",
      "no-raw-colour@src/app/b.tsx:2",
      "no-raw-colour@src/app/b.tsx:3",
      "no-emoji@src/app/b.tsx:4",
      "no-emoji@src/app/b.tsx:5",
    ]);
  });

  it("[INV-ui-scaffold-15] status-needs-label reads the whole opening tag: an empty body or a brace with > fails, a spread passes", () => {
    const pass = run({
      "src/app/a.tsx": ["export const A = (props: P) => <Badge {...props} />;", 'export const B = () => <Badge tone="x">\n  Overdue\n</Badge>;', 'export const C = ({ n }: { n: number }) => <Badge tone="x">{n}</Badge>;', 'export const D = () => <Badge tone="x" onClick={() => go()} label="Overdue" />;'].join("\n"),
    });
    expect(pass).toEqual([]);
    const fail = run({
      "src/app/a.tsx": ['export const A = () => <Badge tone="critical"></Badge>;', 'export const B = () => <Badge tone="critical" onClick={() => go()} />;', 'export const C = () => <Badge tone="x" title="a > b" />;', 'export const D = () => <Badge tone="x" data-label="x" />;', 'export const E = () => <Badge\n  tone="x"\n>\n</Badge>;'].join("\n"),
    });
    expect(rules(fail)).toEqual(["status-needs-label@src/app/a.tsx:1", "status-needs-label@src/app/a.tsx:2", "status-needs-label@src/app/a.tsx:3", "status-needs-label@src/app/a.tsx:4", "status-needs-label@src/app/a.tsx:5"]);
  });

  it("the text rules skip test, spec and specimen files by default; textIgnore changes that", () => {
    const title = `it("${INV} fees round to paise", () => {});`;
    const files = { "src/lib/fees.test.ts": title, "src/lib/fees.spec.ts": title, "src/lib/test/fees.ts": title, "src/components/specimens.tsx": `const s = "${REQ}";`, "src/lib/fees.ts": `const m = "${REQ}";` };
    expect(rules(run(files))).toEqual(["no-requirement-ids@src/lib/fees.ts:1"]);
    expect(rules(run(files, { textIgnore: [] }))).toHaveLength(5);
  });

  it("[INV-ui-scaffold-17] a hatch counts only inside a comment, and a hatch for a rule switched off is not unused", () => {
    const spinner = "<Spin" + "ner />";
    const inString = run({ "src/app/a.tsx": `const s = "x // ui-allow: no-spinner a reason long enough";\nexport const U = () => ${spinner};` });
    expect(rules(inString)).toEqual(["no-spinner@src/app/a.tsx:2"]);
    const hatched = { "src/app/b.tsx": `// ui-allow: no-spinner upload progress has no known duration\nexport const U = () => ${spinner};\n// ui-allow: no-spinner nothing to suppress on the next line\nexport const V = 1;` };
    expect(rules(run(hatched))).toEqual(["hatch-unused@src/app/b.tsx:3"]);
    expect(run(hatched, { severity: { "no-spinner": "off" } })).toEqual([]);
    expect(rules(run({ "src/app/c.css": "/* ui-allow: no-raw-colour short */ .c { color: var(--ink-1); }" }, { severity: { "no-raw-colour": "off" } }))).toEqual(["hatch-reason@src/app/c.css:1"]);
  });

  it("every rule stays linear in the line length (sizes ascend so a regression fails at the first doubling)", () => {
    const pathological = (n: number): Record<string, string> => ({
      "src/app/shape.tsx": `a:${" ".repeat(n)}!\n>${"a".repeat(n)}\n${"color:".repeat(n / 6)}\n`,
      "src/app/tags.tsx": `${"<Badge ".repeat(n / 7)}\n${'<Badge tone="x">'.repeat(n / 16)}\n${"<Badge />".repeat(n / 9)}\n`,
      "src/app/hex.tsx": `${'href="#aaa" '.repeat(n / 12)}\nconst q = "${"'a',".repeat(n / 4)}";\n${"from 'a".repeat(n / 7)}\n`,
      "src/app/ids.css": `${"#abc ".repeat(n / 5)}{ color: var(--ink-1); }\n${"color:color:".repeat(n / 12)}\n`,
    });
    run(pathological(1_000)); // warm the regex engine before timing
    let previous = 0;
    for (const n of [2_000, 4_000, 8_000, 16_000, 32_000]) {
      const files = pathological(n);
      const start = performance.now();
      run(files);
      const ms = performance.now() - start;
      expect(ms, `${n} characters took ${ms.toFixed(0)} ms`).toBeLessThan(4 * previous + 100);
      previous = ms;
    }
  });
});
