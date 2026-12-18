// The one usage snippet, type-checked and run as the offline smoke. In an app, the generated env file passes
// process.env; here a literal record stands in for it, and the secret value is built at run time.
import { assertBoot, composeEnv, envSpec, recordSource, requireSecret, secret, str, type BootHook } from "../src/index";

const appSpec = {
  SESSION_SECRET: secret({ required: "production", ephemeralOk: true, doc: "Signs session cookies." }),
  SUPPORT_EMAIL_FROM: str({ doc: "Sender of support mail.", devDefault: "support@example.test" }),
} as const;

export function runUsage(): { appEnv: string; appUrl: string | undefined; refused: readonly string[] } {
  const strong = Array.from(globalThis.crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, "0")).join("");
  const local = composeEnv([envSpec, appSpec], { APP_ENV: "development", SESSION_SECRET: strong });
  assertBoot(local, {}, []);
  const fakeVault = recordSource("vault", { SESSION_SECRET: strong });
  requireSecret("SESSION_SECRET", { sources: [fakeVault], appEnv: "production" });
  const noFlags: BootHook = (env, { strict }) => (strict && env["DEV_FLAG_EXAMPLE"] === "1" ? ["DEV_FLAG_EXAMPLE"] : []);
  const prod = composeEnv([envSpec, appSpec], { APP_ENV: "production" });
  let refused: readonly string[] = [];
  try {
    assertBoot(prod, { APP_ENV: "production" }, [noFlags]);
  } catch (e) {
    refused = (e as { lines: readonly string[] }).lines;
  }
  return { appEnv: local.appEnv, appUrl: local.env.APP_URL, refused };
}
