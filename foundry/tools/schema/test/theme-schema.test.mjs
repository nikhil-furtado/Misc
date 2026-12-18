import test from "node:test";
import assert from "node:assert/strict";
import { loadSchema } from "../src/index.mjs";
import { DIGITS, LOWER, LS, NEL, PS, UPPER, assertCharacterSet, assertRejected, assertValid, assertValidLabelled, chars, fixture, mutate } from "./helpers.mjs";

const good = fixture("theme", "fixture-plain.theme.json");
const lightOnly = fixture("theme", "fixture-light-only.theme.json");
const bad = (fn) => mutate(good, fn);
const roles = loadSchema("theme").$defs.role.enum;

test("a complete two-mode theme and a complete light-only theme validate", () => {
  assertValid("theme", good);
  assertValid("theme", lightOnly);
});

test("the role list is the 60-role contract with unique names", () => {
  assert.equal(roles.length, 60);
  assert.equal(new Set(roles).size, 60);
  assert.deepEqual(loadSchema("theme").properties.color.required, roles);
  for (const group of ["canvas", "surface-inverse", "ink-4", "ring", "signal-wash", "on-state", "viz-8", "viz-seq-4", "viz-div-pos", "viz-context-2"]) {
    assert.ok(roles.includes(group), `role ${group}`);
  }
  for (const tone of ["positive", "caution", "critical", "info"]) {
    for (const suffix of ["", "-mark", "-wash", "-line"]) assert.ok(roles.includes(tone + suffix), tone + suffix);
  }
});

test("[INV-foundry-schemas-14] a theme missing a role in a declared mode is rejected, and a value for an undeclared mode too", () => {
  for (const role of roles) {
    assertRejected("theme", bad((t) => { delete t.color[role]; }), { keyword: "required", path: "/color", message: role });
  }
  assertRejected("theme", bad((t) => { delete t.color["ink-1"]; }), { keyword: "required" });
  assertRejected("theme", bad((t) => { delete t.color.canvas.dark; }), { keyword: "required", path: "/color/canvas" });
  assertRejected("theme", bad((t) => { delete t.color["viz-8"].light; }), { keyword: "required", path: "/color/viz-8" });
  const lightWithDark = mutate(lightOnly, (t) => { t.color.canvas.dark = "#000000"; });
  assertRejected("theme", lightWithDark, { keyword: "false", path: "/color/canvas/dark" });
  assertRejected("theme", bad((t) => { t.color["made-up-role"] = { light: "#ffffff", dark: "#000000" }; }), { keyword: "propertyNames" });
});

test("[INV-foundry-schemas-21] exactly one declared mode is the default and forced implies a single mode", () => {
  assertRejected("theme", bad((t) => { t.modes.dark.default = true; }), { keyword: "oneOf", path: "/modes" });
  assertRejected("theme", bad((t) => { delete t.modes.light.default; }), { keyword: "oneOf", path: "/modes" });
  assertRejected("theme", bad((t) => { t.modes.light.forced = true; }), { keyword: "maxProperties", path: "/modes" });
  assertRejected("theme", bad((t) => { t.modes = {}; }), { keyword: "minProperties", path: "/modes" });
  assertValid("theme", bad((t) => { t.modes = { light: {}, dark: { default: true } }; }));
});

// One at a time, every character that can end a declaration, open a rule, start a comment or an escape, break a
// line, or smuggle markup. Each is tried at the end, at the start and in the middle of a value, so a pattern that
// loses an anchor or gains one character in a class is caught.
const INJECTION_CHARS = [
  ";", ":", "!", "\\", "{", "}", "@", "<", ">", "\"", "'", "\n", "\r", "\t", "`", "$", "&", "|", "=", "?", "[", "]", "^", "~",
  "\u0000", "\u000b", "\f", "\u007f", NEL, " ", LS, PS,
];
const label = (v) => JSON.stringify(v);
const rejectedAt = (put, path, value) => assertRejected("theme", bad((t) => put(t, value)), { keyword: "pattern", path, label: label(value) });
// Rejected at this path by a pattern or by the "not" guard (url( and comment tokens).
const rejectedByGuardAt = (put, path, value) => assertRejected("theme", bad((t) => put(t, value)), { path, label: label(value) });

const colorPlaces = [
  ["canvas light", (t, v) => { t.color.canvas.light = v; }, "/color/canvas/light"],
  ["canvas dark", (t, v) => { t.color.canvas.dark = v; }, "/color/canvas/dark"],
  ["viz-8 dark", (t, v) => { t.color["viz-8"].dark = v; }, "/color/viz-8/dark"],
];

test("[INV-foundry-schemas-8] colour values cannot carry CSS injection", () => {
  const forms = (c) => [`#fff${c}`, `${c}#fff`, `#f${c}ff`, `rgb(0 0 0${c})`, `rgb(0${c}0 0)`, `rgb(${c}0 0 0)`, `rgb(0 0 0)${c}`, `${c}rgb(0 0 0)`, `r${c}gb(0 0 0)`,
    `hsl(0 0% 0%${c})`, `oklch(0.5 0.1 250${c})`];
  for (const [name, put, path] of colorPlaces) {
    for (const c of INJECTION_CHARS) for (const value of forms(c)) rejectedAt(put, path, `${value}`);
    for (const value of ["red", "var(--ink-1)", "rgb(var(--x))", "#ggg", "#ff", "#fffff", "url(x)", "rgb(url(x))", "rgb(0 0 0); x", "RGB(0 0 0)", "rgb()", "rgb(00)", "expression(1)", "", " #fff", "#fff "]) {
      rejectedAt(put, path, value);
    }
    // Length: three to 80 characters inside the brackets.
    rejectedAt(put, path, `rgb(${"0".repeat(81)})`);
    for (const value of [`rgb(${"0".repeat(80)})`, "rgb(0 0)", "#fff", "#ffff", "#ffffff", "#FFFFFF", "#ffffff80", "rgb(255 255 255 / 50%)", "rgba(0, 0, 0, 0.5)", "hsl(210 40% 98%)", "oklch(0.98 0.01 250)", "oklch(70% 0.1 250deg)"]) {
      assertValidLabelled("theme", bad((t) => put(t, value)), `${name} ${label(value)}`);
    }
  }
  // The exact character set: inside the brackets only lowercase letters, digits and - + . % space comma slash; hex digits after #.
  const inner = chars(LOWER, DIGITS, "-+.% ,/");
  for (const [name, put] of colorPlaces) {
    assertCharacterSet("theme", (c) => bad((t) => put(t, `rgb(0${c}0)`)), inner, `${name} inside rgb(`);
    assertCharacterSet("theme", (c) => bad((t) => put(t, `#${c}ff`)), chars(DIGITS, "abcdefABCDEF"), `${name} hex digit`);
    assertCharacterSet("theme", (c) => bad((t) => put(t, `${c}gb(0 0 0)`)), chars("r"), `${name} function name`);
  }
  // Role names become custom-property names: they come from the closed role list only.
  for (const c of INJECTION_CHARS) {
    for (const role of [`canvas${c}`, `${c}canvas`, `can${c}vas`]) {
      assertRejected("theme", bad((t) => { t.color[role] = { light: "#ffffff", dark: "#000000" }; }), { keyword: "propertyNames", label: label(role) });
    }
  }
});

// Every group of the scale whose values are free CSS: the key used, so a value can be put into the group.
const SCALE_KEYS = { space: "1", type: "-1", shadow: "1", motion: "fast", breakpoint: "md" };
const RADIUS_NAMES = Object.keys(loadSchema("theme").properties.scale.properties.radius.properties);
const SCALE_GROUPS = {
  ...Object.fromEntries(Object.entries(SCALE_KEYS).map(([group, key]) => [group, [(t, v) => { t.scale = { [group]: { [key]: v } }; }, `/scale/${group}/${key}`]])),
  ...Object.fromEntries(RADIUS_NAMES.map((name) => [`radius.${name}`, [(t, v) => { t.scale = { radius: { [name]: v } }; }, `/scale/radius/${name}`]])),
};

test("[INV-foundry-schemas-26] scale values and keys cannot carry CSS injection", () => {
  const forms = (c) => [`1rem${c}`, `${c}1rem`, `1${c}rem`, `calc(1rem ${c} 2px)`, `0 1px 2px rgb(0 0 0 / 0.1)${c}`];
  for (const [group, [put, at]] of Object.entries(SCALE_GROUPS)) {
    for (const c of INJECTION_CHARS) for (const value of forms(c)) rejectedAt(put, at, value);
    const plain = ["url(x)", "URL (x)", "uRl(x)", "image-set(url(x) 1x)", "calc(url(x))", "1rem /* x", "*/ 1rem", "calc(1rem /* c */ + 2px)", "/**/", "", "x".repeat(121)];
    for (const value of plain) rejectedByGuardAt(put, at, value);
    for (const value of ["1rem", "0.25rem", "9999px", "0 1px 2px rgb(0 0 0 / 0.1)", "calc(1rem + 2px)", "calc(1rem * 2)", "calc(1rem / 2)", "clamp(1rem, 2vw + 1rem, 3rem)",
      "var(--space-1)", "cubic-bezier(0.2, 0, 0, 1)", "120ms", "0 0 0 1px #fff", "x".repeat(120)]) {
      assertValidLabelled("theme", bad((t) => put(t, value)), `${group} ${label(value)}`);
    }
  }
  // The exact character set of a value: letters, digits and space . , % ( ) / + * _ # -
  const cssChars = chars(LOWER, UPPER, DIGITS, " .,%()/+*_#-");
  for (const [group, [put]] of Object.entries(SCALE_GROUPS)) {
    assertCharacterSet("theme", (c) => bad((t) => put(t, `1${c}1`)), cssChars, `${group} value middle`);
    assertCharacterSet("theme", (c) => bad((t) => put(t, `${c}1`)), cssChars, `${group} value start`);
    assertCharacterSet("theme", (c) => bad((t) => put(t, `1${c}`)), cssChars, `${group} value end`);
  }
  // Key sets: a word of lowercase letters and digits, words joined by single hyphens.
  const word = chars(LOWER, DIGITS);
  for (const group of ["space", "shadow", "motion", "breakpoint"]) {
    assertCharacterSet("theme", (c) => bad((t) => { t.scale = { [group]: { [`a${c}b`]: "1px" } }; }), chars(word, "-"), `${group} key middle`);
    assertCharacterSet("theme", (c) => bad((t) => { t.scale = { [group]: { [`${c}a`]: "1px" } }; }), word, `${group} key start`);
    assertCharacterSet("theme", (c) => bad((t) => { t.scale = { [group]: { [`a${c}`]: "1px" } }; }), word, `${group} key end`);
  }
  assertCharacterSet("theme", (c) => bad((t) => { t.scale = { z: { [`a${c}b`]: 1 } }; }), chars(word, "-"), "z key middle");
  assertCharacterSet("theme", (c) => bad((t) => { t.scale = { type: { [`1${c}`]: "1rem" } }; }), chars(DIGITS), "type key end");
  assertCharacterSet("theme", (c) => bad((t) => { t.scale = { type: { [`${c}1`]: "1rem" } }; }), chars(DIGITS, "-"), "type key start");
  // Keys become custom-property names, so they are lowercase words joined by single hyphens (type keys: a step number or display-l/xl).
  const keyGroups = { space: "1rem", shadow: "1px", motion: "1ms", breakpoint: "1px", z: 1 };
  for (const c of INJECTION_CHARS) {
    for (const key of [`a${c}b`, `${c}a`, `a${c}`]) {
      for (const [group, value] of Object.entries(keyGroups)) {
        assertRejected("theme", bad((t) => { t.scale = { [group]: { [key]: value } }; }), { keyword: "propertyNames", label: `${group} ${label(key)}` });
      }
      assertRejected("theme", bad((t) => { t.scale = { type: { [key]: "1rem" } }; }), { keyword: "propertyNames", label: `type ${label(key)}` });
      assertRejected("theme", bad((t) => { t.scale = { radius: { [key]: "1px" } }; }), { keyword: "additionalProperties", label: `radius ${label(key)}` });
      assertRejected("theme", bad((t) => { t.scale = { [key]: {} }; }), { keyword: "additionalProperties", label: `group ${label(key)}` });
    }
  }
  for (const key of ["", "A", "-a", "a-", "a--b", "a b", "a_b", "a.b"]) {
    assertRejected("theme", bad((t) => { t.scale = { space: { [key]: "1rem" } }; }), { keyword: "propertyNames", label: label(key) });
  }
  for (const key of ["1", "-2", "display-l", "display-xl"]) assertValidLabelled("theme", bad((t) => { t.scale = { type: { [key]: "1rem" } }; }), `type key ${key}`);
  for (const key of ["display", "--1", "1.5", "display-m"]) {
    assertRejected("theme", bad((t) => { t.scale = { type: { [key]: "1rem" } }; }), { keyword: "propertyNames", label: `type key ${key}` });
  }
});

test("[INV-foundry-schemas-27] font names cannot carry CSS injection", () => {
  const places = ["ui", "display", "mono"];
  const forms = (c) => [`Inter${c}`, `${c}Inter`, `In${c}ter`, `Inter, ${c}serif`];
  for (const place of places) {
    const put = (t, v) => { t.language.fonts[place] = v; };
    const at = `/language/fonts/${place}`;
    for (const c of INJECTION_CHARS) for (const value of forms(c)) rejectedAt(put, at, value);
    for (const value of ["Inter, sans-serif", "Inter; }", "\"Inter\"", "'Inter'", "Inter\\", "url(x)", "Inter(x)", " Inter", ".Inter", "-Inter", "_x", "", "Inter,", "A".repeat(62)]) rejectedAt(put, at, value);
    for (const value of ["Inter", "Source Sans 3", "JetBrains Mono", "IBM Plex Sans", "Font.Name_1-x", "A".repeat(61)]) {
      assertValidLabelled("theme", bad((t) => put(t, value)), `${place} ${label(value)}`);
    }
  }
  assertRejected("theme", bad((t) => { t.language.fonts.extra = "Inter"; }), { keyword: "additionalProperties", path: "/language/fonts" });
  // The exact character set: a letter or digit first, then letters, digits and space . _ -
  for (const place of places) {
    const put = (t, v) => { t.language.fonts[place] = v; };
    assertCharacterSet("theme", (c) => bad((t) => put(t, `In${c}ter`)), chars(LOWER, UPPER, DIGITS, " ._-"), `${place} middle`);
    assertCharacterSet("theme", (c) => bad((t) => put(t, `${c}Inter`)), chars(LOWER, UPPER, DIGITS), `${place} first`);
    assertCharacterSet("theme", (c) => bad((t) => put(t, `Inter${c}`)), chars(LOWER, UPPER, DIGITS, " ._-"), `${place} last`);
  }
});

test("[INV-foundry-schemas-28] font package names cannot carry an import injection", () => {
  const forms = (c) => [`@fontsource/inter${c}`, `@fontsource/in${c}ter`, `${c}@fontsource/inter`, `@fontsource${c}/inter`, `@fontsource-variable/inter${c}`];
  const put = (t, v) => { t.language.fontsource = [v]; };
  for (const c of INJECTION_CHARS) for (const value of forms(c)) rejectedAt(put, "/language/fontsource/0", value);
  const hostile = [
    "@fontsource/inter\nimport 'x'", "@fontsource/inter';process.exit()", "@fontsource/../x", "@fontsource/inter/../x", "@fontsource/inter/400.css", "@fontsource/",
    "@fontsource-variable/", "@fontsource//inter", "@fontsource/Inter", "@fontsource/-inter", "@fontsources/inter", "@fontsource-static/inter", "fontsource/inter",
    "@evil/inter", "x@fontsource/inter", "@fontsource/inter @fontsource/inter", "@fontsource/inter.css", "@fontsource/inter_x", "", "left-pad",
    "@fontsource/inter\n@fontsource/inter", "@fontsource/inter\r", "@fontsource/inter ",
  ];
  for (const value of hostile) rejectedAt(put, "/language/fontsource/0", value);
  for (const value of ["@fontsource/inter", "@fontsource-variable/inter", "@fontsource/ibm-plex-sans", "@fontsource/noto-sans-jp", "@fontsource/x1"]) {
    assertValidLabelled("theme", bad((t) => put(t, value)), label(value));
  }
  assertRejected("theme", bad((t) => { t.language.fontsource = ["@fontsource/inter", "@fontsource/inter"]; }), { keyword: "uniqueItems", path: "/language/fontsource" });
  assertRejected("theme", bad((t) => { t.language.fontsource = "@fontsource/inter"; }), { keyword: "type", path: "/language/fontsource" });
  // The exact character set: a lowercase slug of letters, digits and hyphens that starts with a letter or digit.
  const slug = chars(LOWER, DIGITS);
  assertCharacterSet("theme", (c) => bad((t) => put(t, `@fontsource/in${c}ter`)), chars(slug, "-"), "slug middle");
  assertCharacterSet("theme", (c) => bad((t) => put(t, `@fontsource/${c}inter`)), slug, "slug first");
  assertCharacterSet("theme", (c) => bad((t) => put(t, `@fontsource/inter${c}`)), chars(slug, "-"), "slug last");
  assertCharacterSet("theme", (c) => bad((t) => put(t, `@fontsource${c}/inter`)), new Set(), "between the scope and the slash");
  assertCharacterSet("theme", (c) => bad((t) => put(t, `${c}fontsource/inter`)), chars("@"), "before the scope");
  assertCharacterSet("theme", (c) => bad((t) => put(t, `@${c}ontsource/inter`)), chars("f"), "inside the scope name");
});

test("every string-valued field of the theme schema is CSS-guarded by a pattern, or is named plain text", () => {
  const theme = loadSchema("theme");
  const stringLeaves = [];
  const refs = [];
  const walk = (node, where) => {
    if (node === null || typeof node !== "object") return;
    if (typeof node.$ref === "string") refs.push([where, node.$ref]);
    const types = [].concat(node.type ?? []);
    if (types.includes("string") && node.pattern === undefined && node.enum === undefined && node.const === undefined) stringLeaves.push(where);
    for (const key of ["properties", "patternProperties", "$defs"]) for (const [k, v] of Object.entries(node[key] ?? {})) walk(v, `${where}/${key}/${k}`);
    for (const key of ["items", "additionalProperties", "propertyNames", "contains", "not", "if", "then", "else"]) walk(node[key], `${where}/${key}`);
    for (const key of ["allOf", "anyOf", "oneOf"]) (node[key] ?? []).forEach((v, i) => walk(v, `${where}/${key}/${i}`));
  };
  walk(theme, "#");
  assert.deepEqual(stringLeaves.sort(), [
    "#/properties/$schema", "#/properties/language/properties/personality/items", "#/properties/overrides/properties/doctrine_exceptions/items/properties/reason",
    "#/properties/overrides/properties/doctrine_exceptions/items/properties/rule", "#/properties/summary", "#/properties/title",
  ], "a new free-text string field reaches the theme: guard it with a pattern or add it here after checking it never reaches CSS");
  // Where each CSS-bearing definition is used: a new use needs a case in the injection tests above.
  const usedBy = (def) => refs.filter(([, r]) => r === `#/$defs/${def}`).map(([where]) => where.replace(/^#\/properties\//, ""));
  assert.deepEqual(usedBy("colorValue"), ["#/$defs/roleValue/properties/light", "#/$defs/roleValue/properties/dark"]);
  assert.deepEqual(usedBy("fontFamily").sort(), ["language/properties/fonts/properties/display", "language/properties/fonts/properties/mono", "language/properties/fonts/properties/ui"]);
  const cssGroups = [...new Set(usedBy("cssValue").map((w) => w.split("/")[2]))].sort();
  assert.deepEqual(cssGroups, ["breakpoint", "motion", "radius", "shadow", "space", "type"]);
  assert.deepEqual(Object.keys(SCALE_GROUPS).map((g) => g.split(".")[0]).filter((g, i, a) => a.indexOf(g) === i).sort(), cssGroups);
});

test("scale groups only accept their declared names and shapes", () => {
  assertRejected("theme", bad((t) => { t.scale = { radius: { huge: "9px" } }; }), { keyword: "additionalProperties", path: "/scale/radius" });
  assertRejected("theme", bad((t) => { t.scale = { density: { compact: 4 } }; }), { keyword: "anyOf", path: "/scale/density/compact" });
  assertRejected("theme", bad((t) => { t.scale = { z: { base: -1 } }; }), { keyword: "minimum", path: "/scale/z/base" });
  assertRejected("theme", bad((t) => { t.scale = { unknown: {} }; }), { keyword: "additionalProperties", path: "/scale" });
  assertValid("theme", bad((t) => { t.scale = { density: { compact: { "row-h": 28, "ctl-h": 28, "cell-x": 8 } }, type: { "-2": "0.75rem", "display-xl": "4rem" } }; }));
});

test("required top-level fields, enums and the language block are enforced", () => {
  for (const key of ["id", "contract", "kind", "status", "modes", "language", "color"]) {
    assertRejected("theme", bad((t) => { delete t[key]; }), { keyword: "required", path: "", message: key });
  }
  assertRejected("theme", bad((t) => { t.kind = "static"; }), { keyword: "enum", path: "/kind" });
  assertRejected("theme", bad((t) => { t.status = "ready"; }), { keyword: "enum", path: "/status" });
  assertRejected("theme", bad((t) => { t.extra = 1; }), { keyword: "additionalProperties", path: "" });
  assertRejected("theme", bad((t) => { t.language.visitorMode = "browse"; }), { keyword: "enum", path: "/language/visitorMode" });
  assertRejected("theme", bad((t) => { t.language.dials.motion = 11; }), { keyword: "maximum", path: "/language/dials/motion" });
  assertRejected("theme", bad((t) => { delete t.language.fonts.mono; }), { keyword: "required", path: "/language/fonts" });
  assertRejected("theme", bad((t) => { t.overrides = { doctrine_exceptions: [{ rule: "x" }] }; }), { keyword: "required", path: "/overrides/doctrine_exceptions/0" });
  assertRejected("theme", bad((t) => { t.id = "Plain Theme"; }), { keyword: "pattern", path: "/id" });
});
