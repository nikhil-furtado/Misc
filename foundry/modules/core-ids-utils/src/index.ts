// core-ids-utils: ids, ports and adapters, a cache kit, a typed event bus and a QR encoder. Pure: no framework,
// no environment reads, no network; node:crypto is the only built-in it loads.
export { createIdSource, definePrefixes, deterministicId, deterministicUuid, newId, newPublicCode, parseId } from "./ids";
export type { Id } from "./ids";
export { createAppContext, defineDriver, err, ok, systemClock } from "./ports";
export type { AppContext, Clock, DriverHandle, DriverSpec, PortStatus, Result } from "./ports";
export { RecordingSink, StubAdapter, TestClock } from "./testing";
export { defineCache, memoryCacheDriver, redisCacheDriver, singleFlight } from "./cache";
export type { Cache, CacheDriver, RedisLike, RootCache } from "./cache";
export { defineEvents } from "./bus";
export type { BusAdapter, BusEvent, EventBus, SchemaLike } from "./bus";
export { QrCapacityError, encodeQr, qrToSvg } from "./qr";
export type { QrCode, QrOptions } from "./qr";
