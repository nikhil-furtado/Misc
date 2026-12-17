// Small text helpers for labels a person reads. Pure; safe in server components.

/** `snake_case`, `camelCase` or `kebab-case` to a sentence-case label: "partly_paid" -> "Partly paid". */
export function humanize(value: string): string {
  const spaced = value
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
  const [first = "", ...rest] = Array.from(spaced);
  return first.toUpperCase() + rest.join("");
}

/** Initials for an avatar: two words give first and last initial, one word its first two letters, none "?". */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const chars = (s: string | undefined): string[] => Array.from(s ?? "");
  if (parts.length === 0) return "?";
  if (parts.length === 1) return chars(parts[0]).slice(0, 2).join("").toUpperCase();
  return `${chars(parts[0])[0] ?? ""}${chars(parts[parts.length - 1])[0] ?? ""}`.toUpperCase();
}

/**
 * The accessible name of a control that shows a word and a count as two nodes: "All, 860". Written rather than
 * assembled, because a browser drops the whitespace-only node between them and reads "All860".
 */
export function nameWithCount(label: string, count: number | undefined): string | undefined {
  return count === undefined ? undefined : `${label}, ${count}`;
}
