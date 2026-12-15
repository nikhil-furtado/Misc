// Reached through a directory import ("./nested"): the bundler and tsc must both resolve it to index.ts.
export function firstOf<T>(items: readonly T[]): T | undefined {
  return items[0];
}
