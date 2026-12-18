#!/usr/bin/env node
// Runs this module's tests once per server zone: the date bug class hides on a CI box in UTC. Usage, from the
// directory holding the vitest config: node <module>/test/tz-matrix.mjs [test path, default: this module]
import { spawnSync } from "node:child_process";
import { dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ZONES = ["UTC", "Asia/Kolkata", "Asia/Dubai", "America/New_York"];
const target = process.argv[2] ?? relative(process.cwd(), dirname(dirname(fileURLToPath(import.meta.url))));
const failed = [];
for (const zone of ZONES) {
  const run = spawnSync("npx", ["vitest", "run", target], { stdio: "inherit", env: { ...process.env, TZ: zone } });
  process.stdout.write(`TZ=${zone}: ${run.status === 0 ? "pass" : "FAIL"}\n`);
  if (run.status !== 0) failed.push(zone);
}
process.exit(failed.length === 0 ? 0 : 1);
