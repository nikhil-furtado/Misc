// `foundry explain [FND-Exxx]`: the long form of an error from tools/schema/errors.json.
import { loadErrors } from "./contract.mjs";
import { EXIT, usage } from "./errors.mjs";

export const spec = {
  name: "explain", usage: "explain [FND-Exxx]", summary: "Print the cause, the fix and the long explanation of an error code (all codes when none is given).",
  positionals: { min: 0, max: 1, names: ["code"] }, flags: {},
};

export function run(ctx) {
  const table = loadErrors();
  const typed = ctx.positionals[0];
  if (typed === undefined) {
    ctx.out.respond({ codes: Object.entries(table).map(([code, e]) => ({ code, title: e.title, exit: e.exit })) }, Object.entries(table).map(([code, e]) => `${code}  ${e.title}  (exit ${e.exit})`));
    return EXIT.ok;
  }
  const code = /^e\d{3}$/i.test(typed) ? `FND-${typed.toUpperCase()}` : typed.toUpperCase();
  if (!Object.hasOwn(table, code)) usage(`${typed.slice(0, 20)} is not an error code (try foundry explain with no argument)`);
  const e = table[code];
  const fill = (text) => text.replace(/\{([a-z_]+)\}/g, "<$1>");
  ctx.out.respond({ code, ...e }, [`${code}  ${e.title}  (exit ${e.exit})`, `cause: ${fill(e.cause)}`, `Fix: ${fill(e.fix)}`, ...(e.explain ?? []).map(fill)]);
  return EXIT.ok;
}
