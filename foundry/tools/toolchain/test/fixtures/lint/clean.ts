import { randomInt } from "node:crypto";

export async function save(): Promise<number> {
  await Promise.resolve();
  return randomInt(10);
}

export async function run(): Promise<void> {
  void (await save());
  const items: readonly string[] = ["a"];
  for (const item of items) await Promise.resolve(item);
}
