// ESLint rule no-raw-tolocale: a raw toLocaleString / toLocaleDateString / toLocaleTimeString call bypasses the one
// configured formatter (and differs between server and browser ICU). With { intl: true } a hand-built
// Intl.NumberFormat or Intl.DateTimeFormat is reported too. Self-contained: no imports, so an eslint.config.ts can load it.

interface Node {
  readonly type: string;
  readonly callee?: Node;
  readonly object?: Node;
  readonly property?: Node;
  readonly computed?: boolean;
  readonly name?: string;
  readonly value?: unknown;
}

interface Context {
  readonly options: readonly unknown[];
  report(descriptor: { node: Node; messageId: "toLocale" | "intl"; data: Record<string, string> }): void;
}

const TO_LOCALE = new Set(["toLocaleString", "toLocaleDateString", "toLocaleTimeString"]);
const INTL = new Set(["NumberFormat", "DateTimeFormat", "RelativeTimeFormat", "PluralRules"]);

function propertyName(member: Node): string | null {
  const p = member.property;
  if (!p) return null;
  if (!member.computed && p.type === "Identifier") return p.name ?? null;
  return p.type === "Literal" && typeof p.value === "string" ? p.value : null;
}

function memberOf(node: Node): Node | null {
  let callee = node.callee;
  while (callee && callee.type === "ChainExpression") callee = (callee as { expression?: Node }).expression;
  return callee && callee.type === "MemberExpression" ? callee : null;
}

export const noRawToLocale = {
  meta: {
    type: "problem",
    docs: { description: "Format numbers, money and dates through the configured formatter, not raw toLocale calls." },
    messages: {
      toLocale: "Raw {{name}}() bypasses the configured formatter (and prints differently on server and browser). Use createFormatter().",
      intl: "Hand-built Intl.{{name}} bypasses the configured formatter. Use createFormatter().",
    },
    schema: [{ type: "object", properties: { intl: { type: "boolean" } }, additionalProperties: false }],
  },
  create(context: Context) {
    const first = context.options[0];
    const flagIntl = typeof first === "object" && first !== null && (first as { intl?: unknown }).intl === true;
    const check = (node: Node): void => {
      const member = memberOf(node);
      if (!member) return;
      const name = propertyName(member);
      if (name === null) return;
      if (node.type === "CallExpression" && TO_LOCALE.has(name)) {
        context.report({ node, messageId: "toLocale", data: { name } });
        return;
      }
      const obj = member.object;
      if (flagIntl && INTL.has(name) && obj?.type === "Identifier" && obj.name === "Intl") {
        context.report({ node, messageId: "intl", data: { name } });
      }
    };
    return { CallExpression: check, NewExpression: check };
  },
};
