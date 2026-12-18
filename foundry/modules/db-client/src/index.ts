// db-client pure entry: the column vocabulary, the schema lint, the production guard, the settings reader and the
// tenant-scope contract. No driver, no framework, no I/O; the runtime client is in ./server.
export { money, assertSafeMinor, ts, createdAt, updatedAt, deletedAt, timestamps, softDelete, flag, id, ref, json, softDeleteWhere, updatedAtTrigger, ID_LENGTH } from "./columns";
export type { MoneyUnit } from "./columns";
export { lintSchema, MONEY_NAME } from "./schema-lint";
export type { SchemaFinding, SchemaRule } from "./schema-lint";
export { assertProductionSafe, dbBootProblems, isProductionLike } from "./guard";
export type { DbGuardOptions } from "./guard";
export { envSpec, dbSettings, SSL_MODES } from "./env";
export type { DbSettings, SslMode } from "./env";
export { SUPPORTED_EXTENSIONS, checkExtensions } from "./extensions";
export type { SupportedExtension } from "./extensions";
export { checkTenantId, TenantScopeError } from "./tenant-scope";
export type { TenantRunner } from "./tenant-scope";
export type { Db, DbHandle, DbSchema, DriverName } from "./client";
