// Smoke: the rule pack through a file-reading runner. A clean app tree exits 0, a tree with a raw hex and an emoji
// exits 1, and this module's own shipped UI code (src, specimens, css) passes its own rules.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { runRules, uiRules } from "../rule-packs/ui.rules.mjs";

const CLI = fileURLToPath(new URL("./helpers/ui-rules-cli.mjs", import.meta.url));
const MODULE = fileURLToPath(new URL("..", import.meta.url));
const made: string[] = [];

function tree(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "ui-rules-"));
  made.push(root);
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}
const cli = (dir: string) => spawnSync(process.execPath, [CLI, dir], { encoding: "utf8", cwd: tmpdir() });

// A small app laid out the way a template lays one out: pages, the UI barrel, token CSS.
const CLEAN = {
  "src/app/layout.tsx": 'import { LiveRegion, SkipLink } from "@/components/ui";\nexport default function Layout({ children }: { children: React.ReactNode }) {\n  return <body><SkipLink /><main id="main">{children}</main><LiveRegion /></body>;\n}\n',
  "src/app/page.tsx": 'import { Badge, Button, Card } from "@/components/ui";\nexport default function Page() {\n  return <Card><h1>Invoices</h1><Badge tone="critical" label="Overdue" /><Button>New invoice</Button></Card>;\n}\n',
  "src/app/invoices/loading.tsx": 'import { Skeleton } from "@/components/ui";\nexport default function Loading() { return <Skeleton rows={6} />; }\n',
  "src/components/ui/index.ts": 'export * from "./button";\nexport * from "./card";\n',
  "src/components/ui/button.tsx": 'export function Button(props: { children: string }) { return <button className="bg-signal text-on-signal">{props.children}</button>; }\n',
  "src/styles/tokens.css": `:root { --canvas: ${"#" + "fafafa"}; }\n`,
  "src/styles/app.css": "body { background: var(--canvas); color: var(--ink-1); }\n",
};

afterAll(() => {
  for (const d of made) rmSync(d, { recursive: true, force: true });
});

describe("rule pack smoke", () => {
  it("[INV-ui-scaffold-18] exits 0 on a clean app tree and 1 on a tree with a raw hex and an emoji", () => {
    const ok = cli(tree(CLEAN));
    expect(ok.stdout).toContain("7 files scanned, 0 violations");
    expect(ok.status).toBe(0);
    const bad = cli(tree({ ...CLEAN, "src/app/promo.tsx": `export const Promo = () => <p style={{ color: "${"#" + "ff0066"}" }}>New ${String.fromCodePoint(0x2728)}</p>;\n` }));
    expect(bad.status).toBe(1);
    expect(bad.stdout).toContain("src/app/promo.tsx:1 no-raw-colour");
    expect(bad.stdout).toContain("src/app/promo.tsx:1 no-emoji");
  });

  it("this module's shipped UI code passes its own rules", () => {
    const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
    const files = [...walk(join(MODULE, "src")), ...walk(join(MODULE, "css")), join(MODULE, "specimens.tsx")].map((f) => ({ path: relative(MODULE, f), text: readFileSync(f, "utf8") }));
    expect(files.length).toBeGreaterThanOrEqual(12);
    expect(runRules(uiRules({ barrel: "../src", primitivesDir: "src/" }), files)).toEqual([]);
  });
});
