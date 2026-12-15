// ESLint rule sets that carry an invariant. They live beside the toolchain (not in the root config) so a mutation
// probe can remove one and the lint tests can prove the removal is noticed. The root eslint.config.mjs imports them.

const RANDOM_MESSAGE = "Math.random is not allowed: use node:crypto (randomInt, randomUUID, randomBytes) or a seeded generator.";

// Tokens, ids and jitter come from node:crypto or a seeded generator; a test that needs randomness seeds it so a
// failure can be replayed. The selectors catch the spellings no-restricted-properties cannot see.
export const restrictedMathRandom = {
  "no-restricted-properties": ["error", { object: "Math", property: "random", message: RANDOM_MESSAGE }],
  "no-restricted-syntax": [
    "error",
    { selector: "MemberExpression[object.property.name='Math'][property.name='random']", message: RANDOM_MESSAGE },
    { selector: "VariableDeclarator[init.name='Math'] > ObjectPattern > Property[key.name='random']", message: RANDOM_MESSAGE },
  ],
};

// A dropped promise hides a failed write; a promise used as a condition or as a void callback is always a mistake.
export const promiseRules = {
  "@typescript-eslint/no-floating-promises": "error",
  "@typescript-eslint/no-misused-promises": "error",
};
