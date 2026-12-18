// Loopback npm registry for the pins tests: node registry-server.mjs <packages.json> <workdir> <parent pid>.
// Writes <workdir>/port.txt when listening and records every request in <workdir>/stats.json.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";

const [input, work, parent] = process.argv.slice(2);
const packages = JSON.parse(readFileSync(input, "utf8"));
const byName = new Map();
for (const pkg of packages) {
  const src = join(work, "src", `${pkg.name.replace(/[@/]/g, "_")}-${pkg.version}`);
  mkdirSync(join(src, "package"), { recursive: true });
  writeFileSync(join(src, "package", "package.json"), JSON.stringify({ name: pkg.name, version: pkg.version, ...(pkg.license ? { license: pkg.license } : {}), main: "index.js" }));
  writeFileSync(join(src, "package", "index.js"), `module.exports = ${JSON.stringify(pkg.version)};\n`);
  const file = `${pkg.name.replace(/^@/, "").replace("/", "-")}-${pkg.version}.tgz`;
  execFileSync("tar", ["-czf", join(work, file), "-C", src, "package"]);
  const versions = { ...(byName.get(pkg.name)?.versions ?? {}), [pkg.version]: { pkg, file, data: readFileSync(join(work, file)) } };
  byName.set(pkg.name, { versions });
}

const stats = { requests: 0, paths: [] };
const server = createServer((req, res) => {
  stats.requests += 1;
  stats.paths.push(req.url);
  writeFileSync(join(work, "stats.json"), JSON.stringify(stats));
  const url = decodeURIComponent(req.url.split("?")[0]);
  const base = `http://127.0.0.1:${server.address().port}`;
  if (url.startsWith("/tarballs/")) {
    const hit = [...byName.values()].flatMap((e) => Object.values(e.versions)).find((v) => `/tarballs/${v.file}` === url);
    if (!hit) { res.statusCode = 404; res.end("{}"); return; }
    res.setHeader("content-type", "application/octet-stream");
    res.end(hit.data);
    return;
  }
  const entry = byName.get(url.slice(1));
  res.setHeader("content-type", "application/json");
  if (!entry) { res.statusCode = 404; res.end('{"error":"not found"}'); return; }
  const versions = Object.fromEntries(Object.entries(entry.versions).map(([v, e]) => [v, {
    name: e.pkg.name, version: v, ...(e.pkg.license ? { license: e.pkg.license } : {}),
    dist: { tarball: `${base}/tarballs/${e.file}`, integrity: `sha512-${createHash("sha512").update(e.data).digest("base64")}`, shasum: createHash("sha1").update(e.data).digest("hex") },
  }]));
  res.end(JSON.stringify({ name: url.slice(1), "dist-tags": { latest: Object.keys(versions).sort().at(-1) }, versions }));
});
writeFileSync(join(work, "stats.json"), JSON.stringify(stats));
server.listen(0, "127.0.0.1", () => {
  writeFileSync(join(work, "port.tmp"), String(server.address().port));
  renameSync(join(work, "port.tmp"), join(work, "port.txt"));
});
// Stop when the test process is gone (killed by a timeout, for example), so no server is left running.
setInterval(() => {
  try { process.kill(Number(parent), 0); } catch { process.exit(0); }
}, 1000).unref();
