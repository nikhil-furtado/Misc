// The one type-checked usage snippet, and the offline smoke: build the contract's reference theme into every output,
// gate the emitted stylesheet with an app's override on top, and read the result.
import { FOUNDRY_PLAIN } from "../../design-tokens-contract/src/index";
import { buildTokens, gateCss, parseTargets, resolveSource, tokenManifest } from "../src/index";

/** Build a theme file, then gate tokens.css plus an override stylesheet as the browser would cascade them. */
export function runExample(overrides = ".dark { --ink-3: #b4b4ad; }") {
  const theme = resolveSource(FOUNDRY_PLAIN, {
    extensions: { "brand-tint": { light: "#1f4fbf", dark: "#9db4ff" } },
    extensionPairs: [{ fg: "brand-tint", bg: "canvas", min: 4.5, purpose: "brand tint as text on the page" }],
  });
  const { files, gate } = buildTokens(theme, { targets: parseTargets("css,tailwind4,hex-module,manifest,report") });
  const css = files["tokens.css"] ?? "";
  const withOverrides = gateCss(
    [
      { name: "tokens.css", text: css },
      { name: "overrides.css", text: overrides },
    ],
    tokenManifest(theme),
  );
  return { ok: gate.ok && withOverrides.ok, files: Object.keys(files), problems: [...gate.problems, ...withOverrides.problems] };
}

if (process.argv[1]?.endsWith("usage.ts")) {
  const r = runExample();
  if (!r.ok) throw new Error(`smoke failed: ${r.problems.join("; ")}`);
  console.log(`smoke ok: ${r.files.length} files, every pair passes`);
}
