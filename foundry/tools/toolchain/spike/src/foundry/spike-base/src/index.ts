// A sibling module: spike-lib imports this one through a sibling-relative, extension-less path.
export type Clamped = { readonly value: number; readonly clamped: boolean };

export function clamp(value: number, low: number, high: number): Clamped {
  if (low > high) throw new RangeError("low must not exceed high");
  if (value < low) return { value: low, clamped: true };
  if (value > high) return { value: high, clamped: true };
  return { value, clamped: false };
}
