// Path safety for everything apply writes into an app. Every path that reaches the file system is relative, canonical
// and resolved inside the app root; a parent that is a symbolic link out of the app, or a target that is itself a
// symbolic link, is refused before a byte is written.
import { copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve, sep } from "node:path";
import { fail } from "../../cli/src/index.mjs";

// The lock schema's relPath rule: not absolute, no drive prefix, no empty, "." or ".." segment, no backslash or control.
const REL = /^(?!\/)(?![A-Za-z]:)(?![\s\S]*\/\/)(?![\s\S]*\/$)(?![\s\S]*(?:^|\/)[. ]+(?:\/|$))[^\\]+$/;
const DEST = /^(?:\.|(?!\/)(?![\s\S]*\/\/)(?![\s\S]*\/$)(?![\s\S]*(?:^|\/)[. ]+(?:\/|$))[A-Za-z0-9_./-]+)$/;

/** True when text holds a C0 or C1 control character or a line or paragraph separator. */
export function hasControl(text) {
  for (const ch of text) {
    const c = ch.codePointAt(0);
    if (c <= 0x1f || (c >= 0x7f && c <= 0x9f) || c === 0x2028 || c === 0x2029) return true;
  }
  return false;
}

/** A canonical app-relative path, or FND-E020 naming what carried the bad path (never the path's full text). */
export function relPath(path, what) {
  if (typeof path !== "string" || !REL.test(path) || hasControl(path)) fail("FND-E020", { detail: `${what} is not a canonical relative path` });
  return path;
}

/** An install root (`--dest`, `--into`): a canonical relative directory over [A-Za-z0-9_./-]. */
export function destPath(path, what = "--dest") {
  if (typeof path !== "string" || !DEST.test(path) || path === ".") fail("FND-E001", { detail: `${what} must be a relative directory such as src/foundry` });
  return path;
}

/** Absolute path of rel inside appDir; refuses anything that resolves outside it. */
export function inside(appDir, rel) {
  const abs = resolve(appDir, rel);
  if (!abs.startsWith(appDir + sep)) fail("FND-E020", { detail: "a path resolves outside the app directory" });
  return abs;
}

/** The nearest existing ancestor of abs must be the app itself or a real directory under it (no link out). */
function assertNoEscape(appDir, abs, linkTargetOk = false) {
  const root = realpathSync(appDir);
  let probe = dirname(abs);
  while (!existsSync(probe)) probe = dirname(probe);
  const real = realpathSync(probe);
  if (real !== root && !real.startsWith(root + sep)) fail("FND-E020", { detail: `${relative(appDir, probe) || "."} links outside the app directory` });
  let target;
  try {
    target = lstatSync(abs);
  } catch {
    return;
  }
  if (target.isSymbolicLink() && !linkTargetOk) fail("FND-E024", { path: relative(appDir, abs) });
}

/**
 * Preflight for a planned write (or, with remove, a planned removal): the same refusals writeInside and removeInside
 * would raise, raised now, so a command can find every refusal before its first write. Returns rel.
 */
export function checkTarget(appDir, rel, { remove = false } = {}) {
  assertNoEscape(appDir, inside(appDir, rel), remove);
  return rel;
}

const STRICT_UTF8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

/**
 * A shared app file (CLAUDE.md, package.json) as text, or null when it does not exist. A file that is not valid UTF-8
 * is FND-E024: rewriting it would turn its other bytes into U+FFFD, and Foundry never changes bytes it does not own.
 */
export function readShared(appDir, rel) {
  const abs = inside(appDir, rel);
  if (!existsSync(abs)) return null;
  try {
    return STRICT_UTF8.decode(readFileSync(abs));
  } catch {
    return fail("FND-E024", { path: `${rel} (not valid UTF-8: Foundry will not rewrite it; convert it to UTF-8 first)` });
  }
}

/** Write bytes or text at an app-relative path, creating parents; never through a symbolic link. */
export function writeInside(appDir, rel, data, mode) {
  const abs = inside(appDir, rel);
  assertNoEscape(appDir, abs);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, data, mode === undefined ? undefined : { mode });
  return abs;
}

/** Copy a file byte for byte to an app-relative path (same checks as writeInside). */
export function copyInside(appDir, src, rel) {
  const abs = inside(appDir, rel);
  assertNoEscape(appDir, abs);
  mkdirSync(dirname(abs), { recursive: true });
  copyFileSync(src, abs);
  return abs;
}

/** Remove an app-relative file or directory tree; a link is removed as a link, never followed. */
export function removeInside(appDir, rel) {
  const abs = inside(appDir, rel);
  assertNoEscape(appDir, abs, true);
  rmSync(abs, { recursive: true, force: true });
}

export const toPosix = (path) => path.split(sep).join("/");
