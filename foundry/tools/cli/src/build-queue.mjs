// `foundry build-queue`: the units a builder can start now, one per line, nothing else on stdout.
import { EXIT, usage } from "./errors.mjs";
import { loadPlan, readyUnits, verifiedUnits } from "./units.mjs";

export const spec = {
  name: "build-queue", usage: "build-queue [--tier A|B|C]", summary: "Units not yet verified whose depends_on are all verified (the build ledger).",
  positionals: { min: 0 },
  flags: { tier: { type: "string", doc: "only units of this tier" } },
};

export function run(ctx) {
  const { out, flags, home } = ctx;
  if (flags.tier !== undefined && !["A", "B", "C"].includes(flags.tier)) usage("--tier is A, B or C");
  const units = loadPlan(home);
  const done = verifiedUnits(home);
  const ready = readyUnits(units, done).filter((u) => flags.tier === undefined || u.tier === flags.tier);
  out.respond(
    { verified: done.size, total: units.size, ready: ready.map((u) => ({ id: u.id, tier: u.tier, wave: u.wave, effort: u.effort, dest: u.dest })) },
    ready.map((u) => `${u.id}  tier ${u.tier} wave ${u.wave}  effort ${u.effort}  ${u.dest}`),
  );
  out.log(`${ready.length} ready; ${done.size} of ${units.size} units verified`);
  return EXIT.ok;
}
