// Postgres extensions both drivers can provide. On Postgres the extension is created with CREATE EXTENSION; on PGlite
// its contrib bundle is loaded into the WASM build first. A name outside this list is refused before any connection
// opens, because the embedded twin cannot provide it and a dev database that silently lacks it hides the gap.
import type { Extension } from "@electric-sql/pglite";

type Loader = () => Promise<Extension>;

const LOADERS = {
  btree_gin: () => import("@electric-sql/pglite/contrib/btree_gin").then((m) => m.btree_gin),
  btree_gist: () => import("@electric-sql/pglite/contrib/btree_gist").then((m) => m.btree_gist),
  citext: () => import("@electric-sql/pglite/contrib/citext").then((m) => m.citext),
  fuzzystrmatch: () => import("@electric-sql/pglite/contrib/fuzzystrmatch").then((m) => m.fuzzystrmatch),
  hstore: () => import("@electric-sql/pglite/contrib/hstore").then((m) => m.hstore),
  ltree: () => import("@electric-sql/pglite/contrib/ltree").then((m) => m.ltree),
  pg_trgm: () => import("@electric-sql/pglite/contrib/pg_trgm").then((m) => m.pg_trgm),
  pgcrypto: () => import("@electric-sql/pglite/contrib/pgcrypto").then((m) => m.pgcrypto),
  unaccent: () => import("@electric-sql/pglite/contrib/unaccent").then((m) => m.unaccent),
  "uuid-ossp": () => import("@electric-sql/pglite/contrib/uuid_ossp").then((m) => m.uuid_ossp),
} satisfies Record<string, Loader>;

export type SupportedExtension = keyof typeof LOADERS;
/** The extensions createDb and createTestDb accept, on both drivers. */
export const SUPPORTED_EXTENSIONS = Object.freeze(Object.keys(LOADERS).sort()) as readonly SupportedExtension[];

const isSupported = (name: string): name is SupportedExtension => Object.hasOwn(LOADERS, name);

/** Refuses (RangeError naming the extension and the supported list) anything the embedded twin cannot load. */
export function checkExtensions(names: readonly string[]): SupportedExtension[] {
  const bad = names.filter((n) => !isSupported(n));
  if (bad.length > 0) {
    const shown = bad.map((n) => JSON.stringify(n.slice(0, 40))).join(", ");
    throw new RangeError(`unsupported extension ${shown}: PGlite cannot provide it, so dev and test would differ from production. Supported: ${SUPPORTED_EXTENSIONS.join(", ")}`);
  }
  return [...new Set(names as readonly SupportedExtension[])];
}

/** The PGlite `extensions` option for the given names. */
export async function pgliteExtensions(names: readonly SupportedExtension[]): Promise<Record<string, Extension>> {
  const out: Record<string, Extension> = {};
  for (const n of names) out[n.replace(/-/g, "_")] = await LOADERS[n]();
  return out;
}

/** CREATE EXTENSION statements, one per name; the names are from the fixed list, so quoting them is safe. */
export const createExtensionStatements = (names: readonly SupportedExtension[]): string[] =>
  names.map((n) => `CREATE EXTENSION IF NOT EXISTS "${n}"`);
