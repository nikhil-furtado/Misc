// The neutral tenant-scope contract. db-client implements no isolation: the tenancy modules (application-scoped
// queries, or row-level security) implement TenantRunner and run the shared contract suite against it.

/**
 * Runs `fn` with every query it makes scoped to one tenant. An implementation must: hide other tenants' rows, refuse a
 * query outside a run, and leave no tenant setting on a pooled connection after the run, success or failure.
 */
export interface TenantRunner<Tx> {
  runInTenant<T>(tenantId: string, fn: (tx: Tx) => Promise<T>): Promise<T>;
}

/** Thrown for a query made outside a tenant run, or for a tenant id that is not well formed. */
export class TenantScopeError extends Error {
  override readonly name = "TenantScopeError";
  readonly code = "TENANT_SCOPE";
}

const TENANT_ID = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/;

/** Returns the id when it is 1 to 128 characters of letters, digits and `_ . : -` (starting with a letter or digit). */
export function checkTenantId(tenantId: unknown): string {
  if (typeof tenantId !== "string" || !TENANT_ID.test(tenantId)) throw new TenantScopeError("a tenant id is 1 to 128 letters, digits or _ . : - characters");
  return tenantId;
}
