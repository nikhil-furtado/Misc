// The child side of a heavy check: `node tools/gates/lib/child.mjs <check> <target> <home> <nonce>` runs one check
// once (the parent decides about a rerun) and prints its JSON result on one stdout line marked
// `FOUNDRY_RESULT:<nonce> `, then exits 0. The parent reads only that line, so a line the check prints itself is never
// taken for the result, and a child that exits early, crashes or times out has no result at all. Started only by
// verify.mjs, under run-heavy.
const [id, target, home, nonce] = process.argv.slice(2);
if (!/^[0-9a-f]{32}$/.test(nonce ?? "")) {
  process.stderr.write("child.mjs is started by tools/gates/verify.mjs only\n");
  process.exit(2);
}
const { runOneCheck } = await import("../verify.mjs");
let r;
try {
  r = await runOneCheck(id, target, { home, rerun: false });
} catch {
  r = { status: "error", reason: "the check could not start in the child process", findings: [], scanned: 0 };
}
// Exit once the line is written: a handle the check left open must not turn a result into a timeout.
process.stdout.write(`FOUNDRY_RESULT:${nonce} ${JSON.stringify(r)}\n`, () => process.exit(0));
