// @foundry-managed
export type EnvSpec = { readonly names: readonly string[] };
export function composeEnv(specs: readonly EnvSpec[]): { env: Record<string, string | undefined>; envProblems: string[] } {
  return { env: {}, envProblems: specs.length > 0 ? [] : ["no specs"] };
}
