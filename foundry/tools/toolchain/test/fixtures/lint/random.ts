export const direct = Math.random();
export const computed = Math["random"]();
export const aliased = Math.random;
export const viaGlobal = globalThis.Math.random();
const { random } = Math;
export const destructured = random();
