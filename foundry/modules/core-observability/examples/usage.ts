// The one usage snippet: a service logger whose level comes from LOG_LEVEL, secrets learned from the env record at
// boot, an upstream failure logged without its credential or its message, a problem ring for a diagnostics report,
// and the redaction engine used on its own. Runs offline: no socket, no timer, no write outside the sink.
import {
  clearSecrets, createLogger, createProblemRing, logLevelFromEnv, redactDeep, rememberSecretsFromEnv, teeSink, type LogRecord,
} from "../src/index";

export function runUsage(env: Readonly<Record<string, string | undefined>>): { lines: string[]; report: string; scrubbed: unknown } {
  const lines: string[] = [];
  const ring = createProblemRing();
  rememberSecretsFromEnv(env); // every secret-named variable, by value
  const log = createLogger({
    service: "orders",
    level: logLevelFromEnv(env),
    sink: teeSink((r: LogRecord) => void lines.push(JSON.stringify(r)), ring.sink),
  });

  const paymentSecret = env["PAYMENT_API_SECRET"];
  if (!paymentSecret) throw new Error("PAYMENT_API_SECRET is required");
  const upstream = Object.assign(new Error(`gateway rejected key ${paymentSecret}`), { code: "E_GATEWAY" });
  log.child({ scope: "checkout" }).error("charge failed", upstream, { orderId: "ord-1", attempt: 2 });
  log.debug("hidden unless LOG_LEVEL=debug");

  const scrubbed = redactDeep({ headers: { authorization: `Bearer ${paymentSecret}` }, retry: true });
  clearSecrets();
  return { lines, report: ring.report(), scrubbed };
}
