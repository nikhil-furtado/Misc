// The one type-checked usage snippet, and the offline smoke: derive a new theme from a brand colour and check it.
import {
  bestInk,
  confusablePairs,
  contrast,
  contrastMatrix,
  grade,
  ratioLabel,
  safeHex,
  solvePalette,
  toDtcg,
  toneVars,
} from "../src/index";

/** A NEW theme from one brand colour: both modes, every pair proven, plus the QA rows and the tokens. */
export function runExample(brandInput: unknown = "#E8441A") {
  const brand = safeHex(brandInput) ?? "#E8441A"; // never splice an unchecked string into a style
  const palette = solvePalette({ brand, mode: "both" });
  const light = palette.roles.light!;
  const card = toneVars(light, "surface"); // null only when a role is not a colour
  const failing = contrastMatrix(light).filter((row) => !row.ok);
  const body = card ? contrast(card.fg, card.bg) : Number.NaN;
  const chart = confusablePairs([light.signal, light.secondary, "#2CA02C", "#D62728"], { minDeltaE: 10 }) ?? [];
  return {
    ok: palette.ok && failing.length === 0 && card !== null,
    warnings: palette.warnings,
    bodyOnCard: `${ratioLabel(body)}:1 ${grade(body)}`,
    labelOnSignal: bestInk(light.signal),
    tokens: toDtcg(light),
    chartClashes: chart.length,
  };
}

if (process.argv[1]?.endsWith("usage.ts")) {
  const r = runExample();
  if (!r.ok || r.tokens === null) throw new Error(`smoke failed: ${r.warnings.join("; ")}`);
  console.log(`smoke ok: body on card ${r.bodyOnCard}`);
}
