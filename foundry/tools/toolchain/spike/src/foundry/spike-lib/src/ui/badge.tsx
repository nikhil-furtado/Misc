import { percent } from "../format";

export type BadgeProps = { readonly part: number; readonly whole: number };

export function Badge({ part, whole }: BadgeProps) {
  return <span data-testid="badge">{percent(part, whole)}</span>;
}
