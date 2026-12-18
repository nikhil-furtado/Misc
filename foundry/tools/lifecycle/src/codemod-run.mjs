// Child process that runs one release codemod (codemods/<from>-to-<to>.mjs: plain Node text transforms) over the texts
// it reads as JSON on stdin ({ files: { path: text } }) and prints { changed: { path: text } }. It is a separate process
// so a codemod never runs inside the CLI and cannot see the CLI's state. Contract: the codemod's default export (or its
// `transform` export) is (text, { path }) => string.
import { pathToFileURL } from "node:url";

const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);
const input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
const mod = await import(pathToFileURL(process.argv[2]).href);
const transform = typeof mod.default === "function" ? mod.default : mod.transform;
if (typeof transform !== "function") {
  process.stderr.write("codemod exports no default function and no transform\n");
  process.exit(1);
}
const changed = {};
for (const [path, text] of Object.entries(input.files)) {
  const next = await transform(text, { path });
  if (typeof next !== "string") {
    process.stderr.write(`codemod returned a non-string for ${path}\n`);
    process.exit(1);
  }
  if (next !== text) changed[path] = next;
}
process.stdout.write(JSON.stringify({ changed }));
