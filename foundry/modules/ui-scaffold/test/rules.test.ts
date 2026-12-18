// The UI rule pack, rule by rule: a passing tree and a failing tree for each. Secret-like or rule-breaking text
// (colour literals, emoji, ids) is assembled at run time so this file itself stays clean.
import { describe, expect, it } from "vitest";
import { RULES, formatViolations, hasErrors, lex, runRules, uiRules, type Violation } from "../rule-packs/ui.rules.mjs";

const HEX = "#" + "1a2b3c";
const EMOJI = String.fromCodePoint(0x1f680);
const PALETTE = "bg-" + "blue-500";
const REQ = "FR-" + "51";
const run = (files: Record<string, string>, options = {}): Violation[] => runRules(uiRules(options), Object.entries(files).map(([path, text]) => ({ path, text })));
const rules = (vs: Violation[]) => vs.map((v) => `${v.rule}@${v.file}:${v.line}`);

describe("ui rule pack", () => {
  it("[INV-ui-scaffold-13] barrel-imports: pages import primitives from the barrel only; the primitives directory may import itself", () => {
    const pass = run({
      "src/app/page.tsx": 'import { Button, Card } from "@/components/ui";\nexport default function P() { return <Button>Go</Button>; }',
      "src/components/ui/card.tsx": 'import { cn } from "@/components/ui/cn";',
    });
    expect(pass).toEqual([]);
    const fail = run({ "src/app/page.tsx": 'import { Button } from "@/components/ui/button";\nconst Lazy = import("@/components/ui/dialog");' });
    expect(rules(fail)).toEqual(["barrel-imports@src/app/page.tsx:1", "barrel-imports@src/app/page.tsx:2"]);
    expect(rules(run({ "src/app/page.tsx": 'import { X } from "~/ui/x";' }, { barrel: "~/ui" }))).toEqual(["barrel-imports@src/app/page.tsx:1"]);
  });

  it("[INV-ui-scaffold-13] barrel-imports resolves relative, src-rooted and require() specifiers and reads every import on a line", () => {
    const pass = run({
      "src/app/page.tsx": ['import { Button } from "../components/ui";', 'import { Card } from "../components/ui/index";', 'import { Kit } from "../components/ui-kit/kit";', 'import { local } from "./local";'].join("\n"),
      "src/components/ui/card.tsx": 'import { Button } from "./button";\nimport { cn } from "../ui/cn";',
      "src/lib/x.ts": 'const ui = require("../components/ui");',
    });
    expect(pass).toEqual([]);
    const fail = run({
      "src/app/page.tsx": 'import { Button } from "../components/ui/button";',
      "src/app/deep/nested/page.tsx": 'const { Dialog } = require("../../../components/ui/dialog");',
      "src/app/two.tsx": 'import { Button } from "@/components/ui"; import { Card } from "@/components/ui/card";\nimport "../components/ui/a"; import b from "./../components/ui/b";',
      "src/app/rooted.ts": 'export { Button } from "src/components/ui/button";\nexport * from "/src/components/ui/card";',
      "src/app/lazy.tsx": "const Lazy = import(`../components/ui/sheet`);",
    });
    expect(rules(fail)).toEqual([
      "barrel-imports@src/app/deep/nested/page.tsx:1",
      "barrel-imports@src/app/lazy.tsx:1",
      "barrel-imports@src/app/page.tsx:1",
      "barrel-imports@src/app/rooted.ts:1",
      "barrel-imports@src/app/rooted.ts:2",
      "barrel-imports@src/app/two.tsx:1",
      "barrel-imports@src/app/two.tsx:2",
      "barrel-imports@src/app/two.tsx:2",
    ]);
    expect(fail.find((v) => v.file === "src/app/page.tsx")?.message).toContain('import from "@/components/ui"');
  });

  it("[INV-ui-scaffold-12] no-raw-colour and no-emoji catch hex, colour functions, palette classes and emoji outside token files", () => {
    const pass = run({
      "src/app/page.tsx": 'export const P = () => <a href="#main" className="bg-surface-1 text-ink-2">Ok</a>;',
      "src/styles/tokens.css": `:root { --canvas: ${HEX}; }`,
      "src/app/x.css": ".x { color: var(--ink-1); } /* " + HEX + " in a comment is not a colour */",
      "src/app/legal.tsx": "export const F = () => <p>\u00a9 2026 Example Ltd</p>;",
    });
    expect(pass).toEqual([]);
    const fail = run({
      "src/app/a.tsx": `export const A = () => <div style={{ color: "${HEX}" }} />;\nconst b = "${PALETTE}";\nconst c = "rgb(1 2 3)";`,
      "src/app/b.css": `.b { background: oklch(0.7 0.1 200); }`,
      "src/app/c.tsx": `export const C = () => <p>Launched ${EMOJI}</p>;`,
      "src/app/d.ts": `// a comment with ${EMOJI} still counts: emoji are banned from source, not only copy`,
    });
    expect(rules(fail)).toEqual([
      "no-raw-colour@src/app/a.tsx:1",
      "no-raw-colour@src/app/a.tsx:2",
      "no-raw-colour@src/app/a.tsx:3",
      "no-raw-colour@src/app/b.css:1",
      "no-emoji@src/app/c.tsx:1",
      "no-emoji@src/app/d.ts:1",
    ]);
  });

  it("[INV-ui-scaffold-16] no-spinner: a spinner outside the listed paths fails; skeletons and listed paths pass", () => {
    const spinner = "<Spin" + "ner />";
    expect(run({ "src/app/list/loading.tsx": "export default () => <Skeleton rows={5} />;" })).toEqual([]);
    expect(run({ "src/components/ui/button.tsx": `export const B = () => ${spinner};` })).toEqual([]);
    expect(run({ "src/app/upload.tsx": `export const U = () => ${spinner};` }, { allowSpinnerIn: ["src/app/upload.tsx"] })).toEqual([]);
    const fail = run({ "src/app/list/loading.tsx": `export default () => ${spinner};`, "src/app/x.tsx": 'export const X = () => <i className="animate-spin" />;' });
    expect(rules(fail)).toEqual(["no-spinner@src/app/list/loading.tsx:1", "no-spinner@src/app/x.tsx:1"]);
  });

  it("[INV-ui-scaffold-15] status-needs-label: a status component with only a tone fails; a label, an icon or children pass", () => {
    const pass = run({
      "src/app/a.tsx": [
        'export const A = () => <Badge tone="critical" label="Overdue" />;',
        'export const B = () => <Badge tone="critical">Overdue</Badge>;',
        'export const C = () => <StatusDot tone="positive" aria-label="Online" />;',
        'export const D = () => <StatusPill\n  tone="info"\n  icon={<InfoIcon />}\n/>;',
      ].join("\n"),
    });
    expect(pass).toEqual([]);
    const fail = run({ "src/app/a.tsx": 'export const A = () => <Badge tone="critical" />;\nexport const B = () => <Pill\n tone="info" />;' }, { statusComponents: ["Badge", "Pill"] });
    expect(rules(fail)).toEqual(["status-needs-label@src/app/a.tsx:1", "status-needs-label@src/app/a.tsx:2"]);
  });

  it("[INV-ui-scaffold-14] requirement ids and banned words fail in strings and JSX text, never in comments or identifiers", () => {
    const banned = { bannedText: [{ text: "Canon", say: "Brand rules" }] };
    const pass = run(
      {
        "src/app/a.tsx": [
          `// ${REQ}: the reason is recorded (a comment may cite the requirement)`,
          "const canonRecord = loadCanon();",
          `import { x } from "./canon";`,
          'export const A = () => <p>Brand rules apply</p>;',
        ].join("\n"),
      },
      banned,
    );
    expect(pass).toEqual([]);
    const fail = run(
      {
        "src/app/a.tsx": [`throw new Error("${REQ} requires a reason");`, "export const A = () => (", "  <p>", "    Open the Canon", "  </p>", ");", 'const t = { title: "Canon" };'].join("\n"),
        "src/app/b.ts": "const m = `see \u00a7 4.2 for details`;",
      },
      banned,
    );
    expect(rules(fail)).toEqual(["no-requirement-ids@src/app/a.tsx:1", "banned-vocabulary@src/app/a.tsx:4", "banned-vocabulary@src/app/a.tsx:7", "no-requirement-ids@src/app/b.ts:1"]);
    expect(fail.find((v) => v.rule === "banned-vocabulary")?.message).toContain('say "Brand rules"');
  });

  it("single-primitive: Button and Card are defined only in the primitives directory", () => {
    expect(run({ "src/components/ui/button.tsx": "export function Button() { return null; }" })).toEqual([]);
    expect(rules(run({ "src/app/x.tsx": "const Button = () => null;\nexport function Card() { return null; }" }))).toEqual(["single-primitive@src/app/x.tsx:1", "single-primitive@src/app/x.tsx:2"]);
  });

  it("[INV-ui-scaffold-17] an escape hatch needs a reason of eight characters, names a real rule and must suppress something", () => {
    const spinner = "<Spin" + "ner />";
    const ok = run({ "src/app/u.tsx": `// ui-allow: no-spinner upload progress has no known duration\nexport const U = () => ${spinner};` });
    expect(ok).toEqual([]);
    const sameLine = run({ "src/app/u.tsx": `export const U = () => ${spinner}; // ui-allow: no-spinner upload has no known duration` });
    expect(sameLine).toEqual([]);
    const bad = run({
      "src/app/a.tsx": `// ui-allow: no-spinner short\nexport const U = () => ${spinner};`,
      "src/app/b.tsx": "// ui-allow: no-spinner nothing here to suppress at all\nexport const B = 1;",
      "src/app/c.tsx": "// ui-allow: no-such-rule because the reason is long enough\nexport const C = 1;",
      "src/app/d.css": "/* ui-allow: no-raw-colour brand mark needs its exact value */ .d { color: var(--ink-1); }",
    });
    expect(rules(bad)).toEqual(["hatch-reason@src/app/a.tsx:1", "no-spinner@src/app/a.tsx:2", "hatch-unused@src/app/b.tsx:1", "hatch-unknown@src/app/c.tsx:1", "hatch-unused@src/app/d.css:1"]);
  });

  it("severity is configurable per rule, off skips the rule, and ignore skips paths", () => {
    const files = { "src/app/a.tsx": `const b = "${PALETTE}";`, "vendor/x.tsx": `const b = "${PALETTE}";` };
    const warn = run(files, { severity: { "no-raw-colour": "warning" }, ignore: ["vendor/**"] });
    expect(warn.map((v) => v.severity)).toEqual(["warning"]);
    expect(hasErrors(warn)).toBe(false);
    expect(formatViolations(warn)).toBe(`src/app/a.tsx:1 warning no-raw-colour raw colour "${PALETTE}"; use a token class or var(--role)`);
    expect(run(files, { severity: { "no-raw-colour": "off" } })).toEqual([]);
    expect(hasErrors(run(files))).toBe(true);
  });

  it("lex blanks comments, keeps line numbers and collects strings", () => {
    const { code, strings } = lex('a("x") // c "no"\n/* b\n "no" */ `t\n${1}`;');
    expect(code.split("\n")).toHaveLength(4);
    expect(code).not.toContain("no");
    expect(strings).toEqual([{ line: 1, text: "x" }, { line: 3, text: "t\n${1}" }]);
    expect(RULES.map((r) => r.code)).toEqual(["U1", "U2", "U3", "U4", "U5", "U6", "U7", "U8"]);
  });
});
