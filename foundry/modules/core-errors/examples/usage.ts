// The one usage snippet: a Next route handler with a request context, a safe error answer whose reference reaches
// the log, and a database write retried on serialization failure. Runs offline (no socket, no timers that wait).
import { AppError, RETRY_PRESETS, retryPolicy, withRetry, type ErrorReport } from "../src/index";
import { getRequestId } from "../src/server";
import { withRequestContext } from "../src/next";

const dbPolicy = retryPolicy(RETRY_PRESETS.dbSerialization);

export async function runUsage(): Promise<{ status: number; bodyReference: string; loggedReference: string | undefined; retried: string }> {
  const log: ErrorReport[] = [];
  const GET = withRequestContext(
    () => {
      if (getRequestId() === undefined) throw new AppError("internal", "no context");
      throw new Error("upstream returned a stack trace");
    },
    { report: (r) => void log.push(r) },
  );
  const res = await GET(new Request("https://app.test/api/things", { headers: { "x-request-id": "usage-req-0001" } }));
  const body = (await res.json()) as { error: { reference: string } };

  let tries = 0;
  const retried = await withRetry(
    () => (++tries < 3 ? Promise.reject(Object.assign(new Error("could not serialize access"), { code: "40001" })) : Promise.resolve("committed")),
    dbPolicy,
    { sleep: () => Promise.resolve() },
  );
  return { status: res.status, bodyReference: body.error.reference, loggedReference: log[0]?.reference, retried };
}
