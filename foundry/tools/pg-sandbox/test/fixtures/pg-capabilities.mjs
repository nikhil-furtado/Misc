// Run under with-pg with the postgres-js driver: the paths PGlite cannot exercise (advisory locks across sessions,
// SKIP LOCKED, forced row-level security for a non-superuser role, a pooled transaction). Prints one JSON line.
import postgres from "postgres";

const url = process.env.FOUNDRY_PG_URL;
if (!url) throw new Error("FOUNDRY_PG_URL is not set");
const sql = postgres(url, { max: 4, onnotice: () => {} });
const results = {};
try {
  // Advisory locks: a second session cannot take a lock the first holds.
  const [a, b] = await Promise.all([sql.reserve(), sql.reserve()]);
  const [first] = await a`select pg_try_advisory_lock(4242) as ok`;
  const [second] = await b`select pg_try_advisory_lock(4242) as ok`;
  await a`select pg_advisory_unlock(4242)`;
  const [third] = await b`select pg_try_advisory_lock(4242) as ok`;
  await b`select pg_advisory_unlock(4242)`;
  results.advisory = [first?.ok, second?.ok, third?.ok];

  // SKIP LOCKED: two workers claim different rows of one queue.
  await sql`create table queue (id int primary key, taken boolean not null default false)`;
  await sql`insert into queue (id) select generate_series(1, 4)`;
  await a`begin`;
  const claimA = await a`select id from queue order by id limit 1 for update skip locked`;
  const claimB = await b`select id from queue order by id limit 1 for update skip locked`;
  await a`commit`;
  results.skipLocked = [claimA[0]?.id, claimB[0]?.id];
  a.release();
  b.release();

  // Forced row-level security: the table owner role sees only its tenant's rows; another tenant's insert is refused.
  await sql.begin(async (tx) => {
    await tx`create role tenant_app login nosuperuser nobypassrls`;
    await tx`create table notes (tenant text not null, body text not null)`;
    await tx`alter table notes owner to tenant_app`;
    await tx`alter table notes enable row level security`;
    await tx`alter table notes force row level security`;
    await tx`create policy tenant_only on notes using (tenant = current_setting('app.tenant', true)) with check (tenant = current_setting('app.tenant', true))`;
    await tx`insert into notes values ('a', 'one'), ('b', 'two')`;
  });
  const visible = await sql.begin(async (tx) => {
    await tx`set local role tenant_app`;
    await tx`select set_config('app.tenant', 'a', true)`;
    const rows = await tx`select tenant from notes`;
    let refused = false;
    try {
      await tx.savepoint((sp) => sp`insert into notes values ('b', 'smuggled')`);
    } catch (error) {
      refused = /row-level security/.test(String(error instanceof Error ? error.message : error));
    }
    return { tenants: rows.map((r) => r.tenant), refused };
  });
  results.rls = visible;

  // The pooled-transaction path: a raw BEGIN on a pool is refused by the driver, sql.begin is the supported path.
  try {
    await sql.unsafe("begin");
    results.unsafeBegin = "accepted";
  } catch (error) {
    results.unsafeBegin = error && typeof error === "object" && "code" in error ? error.code : "error";
  }
} finally {
  await sql.end({ timeout: 5 });
}
process.stdout.write(`${JSON.stringify(results)}\n`);
