// Foundry home: FOUNDRY_HOME when set, else the checkout this file lives in. Never the current directory and
// never anything an app lock says (the lock stores no absolute path).
import { existsSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { fail } from "./errors.mjs";

export const OWN_HOME = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

/** A directory is a Foundry checkout when it carries the plan, the spec or a modules directory. */
export function isFoundryHome(dir) {
  try {
    if (!statSync(dir).isDirectory()) return false;
  } catch {
    return false;
  }
  return ["BUILD-PLAN.json", "FRAMEWORK-SPEC.md", "modules"].some((name) => existsSync(join(dir, name)));
}

/** Resolve the home or throw FND-E093. A set but invalid FOUNDRY_HOME is an error, never a silent fallback. */
export function resolveHome({ env = process.env, ownHome = OWN_HOME } = {}) {
  const set = env.FOUNDRY_HOME;
  const candidate = typeof set === "string" && set.trim() !== "" ? resolve(set) : ownHome;
  if (!isFoundryHome(candidate)) fail("FND-E093");
  return candidate;
}
