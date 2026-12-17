export const direct = Math.random();
export const computed = Math["random"]();
export const aliased = Math.random;
export const viaGlobal = globalThis.Math.random();
const { random } = Math;
export const destructured = random();
const M = Math;
export const viaAlias = M.random();
export const viaComputedGlobal = globalThis["Math"].random();
const key = "random";
export const viaKey = Math[key]();
const { random: renamed } = globalThis.Math;
export const viaRenamed = renamed();
export function viaAssignment(holder: { math?: typeof Math }): number {
  holder.math = Math;
  return holder.math.random();
}
const { Math: m } = globalThis;
export const viaPattern = m.random();
export const viaReflect = Reflect.get(Math, "random")();
export const viaDescriptor = (Object.getOwnPropertyDescriptor(Math, "random")?.value as () => number)();
export const viaArray = [Math][0]?.random();
export const viaSatisfies = (Math satisfies Math).random();
