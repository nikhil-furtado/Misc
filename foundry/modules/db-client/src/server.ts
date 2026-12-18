// db-client runtime entry (server only): open, cache and close handles, raw rows, transactions, scripts, test
// databases and the orphan check. Each driver is loaded lazily on first use.
export { createDb, getDb, closeDb, sslOption } from "./client";
export type { CreateDbOptions, DbLogger } from "./client";
export { queryRows, withTx, runScript } from "./rows";
export type { Tx } from "./rows";
export { createTestDb, applyMigrations, migrationScript, DB_CLIENT_MIGRATIONS } from "./testing";
export type { TestDbOptions } from "./testing";
export { countOrphans } from "./schema-lint";
