// The fleet file (~/.config/foundry/apps.json, or $XDG_CONFIG_HOME/foundry/apps.json): local app paths that `fleet status`
// reads. `new` and `add` register the app; a failure to write it is a warning, never a reason to lose the app.
import { homedir } from "node:os";
import { join } from "node:path";
import { readJsonIf, writeJsonAtomic } from "../../cli/src/index.mjs";

export function fleetFile(env) {
  const base = typeof env.XDG_CONFIG_HOME === "string" && env.XDG_CONFIG_HOME.startsWith("/") ? env.XDG_CONFIG_HOME : join(typeof env.HOME === "string" && env.HOME !== "" ? env.HOME : homedir(), ".config");
  return join(base, "foundry", "apps.json");
}

/** Add appDir to the fleet file (deduplicated, sorted). Returns the file path, or null with a warning when it cannot. */
export function registerApp(env, appDir, name, warn) {
  const file = fleetFile(env);
  try {
    const doc = readJsonIf(file) ?? {};
    const apps = Array.isArray(doc.apps) ? doc.apps.filter((a) => a && typeof a.path === "string" && a.path !== appDir) : [];
    apps.push({ name, path: appDir });
    apps.sort((a, b) => (a.path < b.path ? -1 : 1));
    writeJsonAtomic(file, { version: 1, apps });
    return file;
  } catch {
    warn(`warning: could not register the app in ${file}; run with --no-register to skip`);
    return null;
  }
}
