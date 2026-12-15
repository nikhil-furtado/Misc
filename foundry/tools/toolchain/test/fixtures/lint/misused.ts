const ready = (): Promise<boolean> => Promise.resolve(true);

export function check(items: string[]): void {
  items.forEach(async (item) => {
    await Promise.resolve(item);
  });
  if (!ready()) {
    items.push("x");
  }
}
