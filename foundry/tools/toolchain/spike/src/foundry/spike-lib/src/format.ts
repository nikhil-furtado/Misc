import { clamp } from "../../spike-base/src/index";

export function percent(part: number, whole: number): string {
  if (whole === 0) return "0%";
  const { value } = clamp((part / whole) * 100, 0, 100);
  return `${Math.round(value)}%`;
}
