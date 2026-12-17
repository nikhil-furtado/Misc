// The child side of a heavy check: `node tools/gates/lib/child.mjs <check> <target> <home>` runs one check once (the
// parent decides about a rerun) and prints its JSON result on stdout. Started only by verify.mjs, under run-heavy.
const [id, target, home] = process.argv.slice(2);
const { runOneCheck } = await import("../verify.mjs");
try {
  const r = await runOneCheck(id, target, { home, rerun: false });
  process.stdout.write(`${JSON.stringify(r)}\n`);
} catch {
  process.stdout.write(`${JSON.stringify({ status: "error", reason: "the check could not start in the child process", findings: [] })}\n`);
}
