// Test helpers. Secret-shaped values are made at run time from the platform CSPRNG, never written in a file.
import type { Logger } from "../../core-observability/src/index";

/** A fresh random value of `length` hex characters (default 48). */
export function freshSecret(length = 48): string {
  let out = "";
  while (out.length < length) out += globalThis.crypto.randomUUID().replace(/-/g, "");
  return out.slice(0, length);
}

/** Plain lower-case words (a shape no detector knows, so only the learned registry can redact them), `length` characters. */
export function plainWords(length: number): string {
  const words = ["amber", "harbor", "lantern", "meadow", "quiet", "river", "silver", "willow"];
  let out = "";
  while (out.length < length) out += words[(globalThis.crypto.getRandomValues(new Uint8Array(1))[0] ?? 0) % words.length] + " ";
  return out.slice(0, length - 1) + "s";
}

/** A logger that records every call exactly as made (before any redaction), to prove a value was never passed in. */
export function rawLogger(): { logger: Logger; calls: { level: string; msg: string; fields: unknown }[] } {
  const calls: { level: string; msg: string; fields: unknown }[] = [];
  const at = (level: string) => (msg: string, fields?: unknown) => void calls.push({ level, msg, fields });
  const logger: Logger = {
    debug: at("debug"),
    info: at("info"),
    warn: at("warn"),
    error: at("error"),
    child: () => logger,
    isLevelEnabled: () => true,
  };
  return { logger, calls };
}

/** Forget the per-process ephemeral values, as a new process would. */
export function newProcess(): void {
  delete (globalThis as Record<symbol, unknown>)[Symbol.for("foundry.core-config-env.ephemeral")];
}

/** A postgres URL built from its parts at run time (no URL with a password is written in a file). */
export function pgUrl(user: string, password: string, host = "db.internal.test"): string {
  return [`postgres://${user}`, encodeURIComponent(password)].join(":") + `@${host}:5432/app`;
}

/** A complete production environment for the specs used in these tests (values made at run time). */
export function productionEnv(): Record<string, string> {
  return {
    APP_ENV: "production",
    APP_URL: "https://app.example.test",
    DATABASE_URL: pgUrl("app", freshSecret(24)),
    SESSION_SECRET: freshSecret(48),
    WEBHOOK_SECRET: freshSecret(40),
  };
}
