// Table order from the foreign-key graph instead of a hand-kept list that rots when a table is added.

export interface ForeignKey {
  /** The referencing table. */
  readonly child: string;
  /** The referenced table. */
  readonly parent: string;
}

/**
 * Referencing tables before the tables they reference (the order that empties a schema with DELETE), each step
 * alphabetical so the result never depends on input order. Self-references are ignored; tables in a cycle, and the
 * tables they reference, come last, alphabetically (only one TRUNCATE of the whole group empties a cycle). Edges
 * to tables outside the list are ignored.
 */
export function truncationOrder(tables: readonly string[], fks: readonly ForeignKey[]): string[] {
  const set = new Set(tables);
  const referencedBy = new Map<string, Set<string>>(); // parent -> children still to remove
  for (const t of set) referencedBy.set(t, new Set());
  for (const { child, parent } of fks) if (child !== parent && set.has(child) && set.has(parent)) referencedBy.get(parent)?.add(child);
  const out: string[] = [];
  const done = new Set<string>();
  for (;;) {
    // Children first: a table is ready once every table that references it has been placed.
    const ready = [...set].filter((t) => !done.has(t) && [...(referencedBy.get(t) ?? [])].every((c) => done.has(c))).sort();
    if (ready.length === 0) break;
    for (const t of ready) {
      done.add(t);
      out.push(t);
    }
  }
  return [...out, ...[...set].filter((t) => !done.has(t)).sort()];
}
