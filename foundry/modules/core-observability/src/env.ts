// The environment name this module owns, as data. Foundation code reads no environment: the app's env layer reads
// the value and passes the record to `logLevelFromEnv(env)`.
export const envSpec = {
  LOG_LEVEL: {
    required: false,
    secret: false,
    devDefault: "debug",
    doc: "debug, info, warn or error (default info); read by the app and passed to logLevelFromEnv(env).",
  },
} as const;
