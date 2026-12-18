// The server and client boundary, in a plain Node environment (no DOM): the barrel imports, cn() runs, components
// render to HTML, and the DOM helpers are no-ops. Files that use hooks or handlers carry "use client"; files a server
// component calls (cn, text, focus, live, regions, roving) do not.
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { lex } from "../rule-packs/ui.rules.mjs";
import * as ui from "../src/index";

const SRC = fileURLToPath(new URL("../src/", import.meta.url));
const files = readdirSync(SRC).filter((f) => /\.tsx?$/.test(f));
const code = (f: string) => lex(readFileSync(SRC + f, "utf8")).code;
const imports = (f: string) => [...code(f).matchAll(/(?:from|import)\s*\(?\s*["']([^"']+)["']/g)].map((m) => m[1] ?? "");
const SERVER_SAFE = ["cn.ts", "text.ts", "focus.ts", "live.tsx", "regions.tsx", "roving.ts", "index.ts"];

describe("server and client boundary", () => {
  it("[INV-ui-scaffold-6] no file but the ./next glue entry imports next/* or server-only", () => {
    expect(files.length).toBeGreaterThanOrEqual(10);
    const offenders = files.flatMap((f) => imports(f).filter((s) => /^(?:next(?:\/|$)|server-only$)/.test(s)).map((s) => `${f}: ${s}`));
    expect(offenders).toEqual(["next.tsx: next/link", "next.tsx: next/navigation"]);
    expect(imports("index.ts")).not.toContain("./next");
  });

  it("[INV-ui-scaffold-19] the barrel imports and renders on a server; client files carry use client and server-callable files do not", () => {
    expect(typeof document).toBe("undefined");
    expect(ui.cn("text-step-n2", "text-critical")).toBe("text-step-n2 text-critical");
    ui.announce("nothing to announce on a server");
    ui.focusHeading();
    const html = renderToString(
      createElement("div", null, createElement(ui.SkipLink), createElement(ui.LiveRegion), createElement(ui.AppLink, { href: "/a" }, "A"), createElement(ui.ScrollRegion, { label: "Wide" }, "x")),
    );
    expect(html).toContain('href="#main"');
    expect(html).toContain(`id="${ui.LIVE_REGION_IDS.polite}"`);
    expect(html).toContain('href="/a"');
    expect(html).toContain('role="region"');
    for (const f of files) {
      const directive = /^\s*["']use client["'];?/.test(code(f));
      const clientOnly = /\buse(?:State|Effect|LayoutEffect|Ref|Context|Memo|Callback|Router)\b|\bcreateContext\b|\bon[A-Z]\w*=\{/.test(code(f));
      if (SERVER_SAFE.includes(f)) expect(`${f} ${directive}`).toBe(`${f} false`);
      if (clientOnly) expect(`${f} ${directive}`).toBe(`${f} true`);
    }
  });
});
