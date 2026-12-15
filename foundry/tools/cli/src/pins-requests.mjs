// Shared by pins.mjs and pins-merge.mjs: exact-pin validation through the pins schema and the PINS-REQUEST.json files.
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { validateDocument } from "./contract.mjs";
import { usage } from "./errors.mjs";
import { isDir, isFile, readJsonIf } from "./fsx.mjs";

export const ECOSYSTEMS = ["npm", "pip", "pub"];

/** True when (ecosystem, name, version) is an exact pin by the pins schema: no range, tag, operator or odd name. */
export function validPin(eco, name, version) {
  if (!ECOSYSTEMS.includes(eco) || typeof name !== "string" || typeof version !== "string") return false;
  const doc = { npm: {}, pip: {}, pub: {} };
  doc[eco] = Object.fromEntries([[name, version]]); // own property even for "__proto__"
  return validateDocument("pins", doc).valid;
}

export function splitSpec(text) {
  const at = String(text).lastIndexOf("@");
  if (at < 1) usage("a package is written name@exact-version");
  return { name: text.slice(0, at), version: text.slice(at + 1) };
}

/** Requests of one module: PINS-REQUEST.json holds an array of { name, version, reason } (a single object is accepted too). */
export function readRequests(home, id) {
  const doc = readJsonIf(join(home, "modules", id, "PINS-REQUEST.json"), home);
  if (doc === null) return [];
  const list = Array.isArray(doc) ? doc : Array.isArray(doc.requests) ? doc.requests : [doc];
  return list.filter((r) => r && typeof r === "object").map((r) => ({ ecosystem: "npm", ...r }));
}

export const requestFiles = (home) => (isDir(join(home, "modules")) ? readdirSync(join(home, "modules")).sort().filter((id) => isFile(join(home, "modules", id, "PINS-REQUEST.json"))) : []);
