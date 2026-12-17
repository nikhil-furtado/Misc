// ESLint rule sets that carry an invariant. They live beside the toolchain (not in the root config) so a mutation
// probe can remove one and the lint tests can prove the removal is noticed. The root eslint.config.mjs imports them.

// Built from two parts so the guard scanners, which look for the call in runtime code, do not flag this message.
const RANDOM_NAME = ["Math", "random"].join(".");
const RANDOM_MESSAGE = `${RANDOM_NAME} is not allowed: use node:crypto (randomInt, randomUUID, randomBytes) or a seeded generator.`;

// Tokens, ids and jitter come from node:crypto or a seeded generator; a test that needs randomness seeds it so a
// failure can be replayed. The selectors catch the spellings no-restricted-properties cannot see: through globalThis
// (also computed), a computed key that is not a literal, Math given another name, destructuring from globalThis.Math,
// Math destructured out of an object, a call that is handed Math and the string "random" (Reflect.get, a property
// descriptor), and ".random" read off any expression that holds Math ([Math][0], (0, Math)). A lint rule cannot see
// every spelling; these are the ones it covers, and the guard scanners and review are the backstop.
export const restrictedMathRandom = {
  "no-restricted-properties": ["error", { object: "Math", property: "random", message: RANDOM_MESSAGE }],
  "no-restricted-syntax": [
    "error",
    { selector: "MemberExpression[object.property.name='Math'][property.name='random']", message: RANDOM_MESSAGE },
    { selector: "MemberExpression[object.property.value='Math'][property.name='random']", message: RANDOM_MESSAGE },
    { selector: "MemberExpression[object.name='Math'][computed=true][property.type!='Literal']", message: RANDOM_MESSAGE },
    { selector: "VariableDeclarator[init.name='Math'][id.type='Identifier']", message: RANDOM_MESSAGE },
    { selector: "AssignmentExpression[right.name='Math']", message: RANDOM_MESSAGE },
    { selector: "VariableDeclarator[init.property.name='Math'] > ObjectPattern > Property[key.name='random']", message: RANDOM_MESSAGE },
    { selector: "VariableDeclarator[init.property.value='Math'] > ObjectPattern > Property[key.name='random']", message: RANDOM_MESSAGE },
    { selector: "ObjectPattern > Property[key.name='Math']", message: RANDOM_MESSAGE },
    { selector: "CallExpression:has(Identifier[name='Math']):has(Literal[value='random'])", message: RANDOM_MESSAGE },
    { selector: "MemberExpression[property.name='random']:has(Identifier[name='Math'])", message: RANDOM_MESSAGE },
  ],
};

// A dropped promise hides a failed write; a promise used as a condition or as a void callback is always a mistake.
export const promiseRules = {
  "@typescript-eslint/no-floating-promises": "error",
  "@typescript-eslint/no-misused-promises": "error",
};
