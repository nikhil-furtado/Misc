// The drain smoke's server: one slow route that answers only when told, the process handlers installed, and every
// log line on stdout. The parent test sends SIGTERM while a request is in flight and reads the outcome.
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { createLogger } from "../../src/index";
import { installProcessHandlers, stdoutSink } from "../../src/server";

const drainMs = Number(process.argv[2] ?? "5000");
const holdMs = Number(process.argv[3] ?? "300");
// "hang": a shutdown hook that awaits a promise nothing will ever settle and that holds no handle open.
const hang = process.argv[4] === "hang";
const log = createLogger({ service: "drain-smoke", sink: stdoutSink });

const server = createServer((req: IncomingMessage, res: ServerResponse) => {
  log.info("request received", { path: req.url ?? "" });
  setTimeout(() => { res.writeHead(200, { "content-type": "text/plain" }); res.end("done"); }, holdMs);
});
installProcessHandlers({ logger: log, server, drainMs, onShutdown: hang ? [() => new Promise<void>(() => undefined), () => log.info("pool closed")] : [() => log.info("pool closed")] });
server.listen(0, "127.0.0.1", () => log.info("listening", { port: (server.address() as AddressInfo).port }));
