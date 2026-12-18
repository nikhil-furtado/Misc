// Output rules: data on stdout, diagnostics on stderr (so pipelines compose), a line budget per command in text mode,
// and every printed line cleaned of control, bidirectional and separator characters so manifest text cannot move
// the cursor or forge a line.
import { printable } from "./contract.mjs";

/** One line of safe text: control, format and separator characters (including newline and tab) become visible \uXXXX escapes. */
export const clean = (value) => printable(String(value)).trimEnd();

export function createOutput({ stdout, stderr, json = false } = {}) {
  const write = (stream, text) => stream.write(text.endsWith("\n") ? text : `${text}\n`);
  const api = {
    json,
    /** Print lines to stdout. With cap, at most cap lines are printed: the last one says how many were left out. */
    text(lines, { cap = Infinity, more = "use --full or --json for all of it" } = {}) {
      const safe = lines.map(clean);
      const shown = safe.length > cap ? [...safe.slice(0, cap - 1), `... ${safe.length - cap + 1} more lines (${more})`] : safe;
      if (shown.length > 0) write(stdout, shown.join("\n"));
    },
    data(obj) {
      write(stdout, JSON.stringify(obj, null, 2));
    },
    /** JSON mode prints obj; text mode prints lines. */
    respond(obj, lines, opts) {
      if (json) api.data(obj);
      else api.text(lines, opts);
    },
    log(message) {
      write(stderr, clean(message));
    },
    errorLines(lines) {
      write(stderr, lines.map(clean).join("\n"));
    },
  };
  return api;
}

/** Prefixed logger for operational tools: always stderr, never stdout. */
export function makeLog(tool, stream = process.stderr) {
  const emit = (level) => (message) => stream.write(`[${tool}] ${level === "info" ? "" : `${level}: `}${clean(message)}\n`);
  return { info: emit("info"), warn: emit("warn"), error: emit("error") };
}

/** Print a message on stderr and exit with a distinct code (default 1; usage errors use 2). */
export function die(message, code = 1, { stderr = process.stderr, exit = (c) => process.exit(c), tool = "foundry" } = {}) {
  stderr.write(`[${tool}] ${clean(message)}\n`);
  return exit(code);
}
