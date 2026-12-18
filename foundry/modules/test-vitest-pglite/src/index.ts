// Pure public surface of the test world: seeded streams, relative dates, the manual clock, seeders, worlds, the
// in-process route harness and the database guards. No framework and no Node I/O here; the database, network
// guard, temporary folders, fake HTTP and Vitest glue are in ./server.
export { makeRand, round } from "./rand";
export type { Rand, SeedPart } from "./rand";
export { daysAgo, daysFrom, floorToMinute, toMs } from "./dates";
export type { Instant } from "./dates";
export { ManualClock } from "./clock";
export { defineSeeder, orderSeeders, seedAll, insertChunked } from "./seed";
export type { Seeder, SeedCtx, SeedAllOptions } from "./seed";
export { defineWorld } from "./world";
export type { WorldBuilder, WorldCtx, Factory, MakeWorldOptions } from "./world";
export { callRoute, CookieJar } from "./route";
export type { RouteHandler, CallRouteOptions } from "./route";
export { assertTestDatabase, parsePgUrl, isLocalHost, looksLikeTestName, TEST_SCHEMA_PREFIX } from "./dbguard";
export type { PgTarget, TestDatabaseTarget, GuardOptions } from "./dbguard";
export { truncationOrder } from "./graph";
export type { ForeignKey } from "./graph";
