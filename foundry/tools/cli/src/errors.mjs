// FND-Exxx errors. A FoundryError carries a catalogue code and its parameters; describe() turns any thrown value
// into exactly one cause line and one Fix line (tools/schema/errors.json) plus the exit code of the catalogue.
import { formatFndError } from "./contract.mjs";

export const EXIT = Object.freeze({ ok: 0, verify: 1, usage: 2, conflict: 3, environment: 4 });

export class FoundryError extends Error {
  constructor(code, params = {}) {
    super(code);
    this.name = "FoundryError";
    this.code = code;
    this.params = params;
  }
}

export const fail = (code, params = {}) => {
  throw new FoundryError(code, params);
};
export const usage = (detail) => fail("FND-E001", { detail });

const SYSTEM_CODES = new Set(["ENOENT", "EACCES", "EPERM", "ENOSPC", "EROFS", "EEXIST", "ENOTDIR", "EISDIR", "EMFILE"]);

/** { lines: [cause, fix], exit }. Never a stack trace, never more than two lines, whatever was thrown. */
export function describe(err) {
  if (err instanceof FoundryError) {
    const f = formatFndError(err.code, err.params);
    return { lines: f.lines, exit: f.exit, code: err.code };
  }
  const reason = err && SYSTEM_CODES.has(err.code) ? `${err.code} on ${err.syscall ?? "a file operation"}` : `internal error: ${err?.message ?? String(err)}`;
  const f = formatFndError("FND-E090", { detail: reason });
  return { lines: f.lines, exit: f.exit, code: "FND-E090" };
}
