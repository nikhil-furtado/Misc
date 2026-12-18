// Public surface of the sample module. Every import below omits the file extension on purpose.
import { firstOf } from "./nested";

export { percent } from "./format";
export { Badge } from "./ui/badge";
export type { BadgeProps } from "./ui/badge";
export { clamp } from "../../spike-base/src/index";

export function describe(items: readonly string[]): string {
  const first = firstOf(items);
  return first === undefined ? "empty" : `${first} and ${items.length - 1} more`;
}
