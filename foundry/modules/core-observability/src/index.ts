// Pure public surface: no framework, no Node builtin. The stdout sink with request context and the process handlers
// are in ./server, the Next route-handler request line in ./next.
export { createLogger, setLogSink, captureLogs, logLevelFromEnv, LOG_LEVELS } from "./logger";
export type { Logger, LoggerOptions, LogLevel, LogFields, LogRecord, LogSink, LogContext } from "./logger";
export { createRedactor, redactText, redactDeep, containsCredentialShape } from "./redactor";
export type { Redactor, RedactorOptions } from "./redactor";
export type { JsonValue } from "./walk";
export { isSensitiveKey } from "./keys";
export { DEFAULT_DETECTORS } from "./detectors";
export type { Detector } from "./detectors";
export { rememberSecret, forgetSecret, clearSecrets, rememberSecretsFromEnv, knownSecretLabels } from "./learned";
export { assertNoLeak } from "./leak";
export { createProblemRing, teeSink } from "./problems";
export type { Problem, ProblemRing } from "./problems";
export { requestFields, logRequest } from "./http";
export type { RequestLine } from "./http";
export { envSpec } from "./env";
