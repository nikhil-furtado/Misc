// `foundry search "<words>"`: BM25 over id, title, summary, discover fields and capability names, expanded with
// tools/schema/synonyms.json. The missing-capability protocol (FRAMEWORK-SPEC 5.6): when nothing fits it says so,
// names the nearest capabilities and never offers the nearest module as a fit.
import { EXIT, usage } from "./errors.mjs";

export const spec = {
  name: "search", usage: 'search "<words>" [--limit N]', summary: "Find a module or template by intent: at most 12 lines.",
  positionals: { min: 1, max: 8, names: ["words"] },
  flags: { limit: { type: "number", default: 10, doc: "results to print (at most 10 in text mode)" } },
};

const STOP = new Set("a an the for to of in on with and or i we need needs want use using my our your is are be it that this from by as at app apps module modules foundry build add get have make how can do".split(" "));
const FIELD_WEIGHT = { id: 3, keywords: 3, caps: 2, title: 2, summary: 1.5, when: 1, facets: 1 };
const K1 = 1.2;
const B = 0.75;

export const words = (text) => String(text).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
export const stem = (w) => (w.length > 5 ? w.replace(/(ations|ation|ings|ing|ers|er|ed|s)$/, "") : w.length > 3 ? w.replace(/s$/, "") : w);
const stems = (text) => words(text).map(stem);
const significantStems = (text) => words(text).filter((w) => !STOP.has(w)).map(stem);

function docOf(kind, id, m, status) {
  const d = m.discover ?? {};
  const fields = {
    id: stems(id),
    title: stems(m.title ?? ""),
    summary: stems(m.summary ?? ""),
    keywords: (d.keywords ?? []).flatMap(stems),
    caps: [...(d.capabilities ?? []), ...(m.provides ?? [])].flatMap(stems),
    when: stems(d.when_to_use ?? ""),
    facets: kind === "template" ? [...Object.keys(m.profiles ?? {}), ...Object.keys(m.options ?? {})].flatMap(stems) : stems(`${m.layer} ${m.track}`),
  };
  const tf = new Map();
  let len = 0;
  for (const [field, tokens] of Object.entries(fields)) {
    for (const t of tokens) { tf.set(t, (tf.get(t) ?? 0) + FIELD_WEIGHT[field]); len += FIELD_WEIGHT[field]; }
  }
  const caps = new Set([...(d.capabilities ?? []), ...(m.provides ?? [])]);
  const phrases = (d.keywords ?? []).map((k) => stems(k).join(" "));
  return { key: kind === "template" ? `template:${id}` : id, kind, id, m, status, tf, len, caps, phrases, joined: stems(id).join(" ") };
}

/** Expansion groups: each synonym key found in the query covers its tokens and adds expansion terms and capabilities. */
function expand(queryStems, synonyms) {
  const groups = queryStems.map((t) => ({ tokens: [t], expansions: new Set(), caps: new Set() }));
  for (const [key, entry] of Object.entries(synonyms)) {
    const k = stems(key);
    for (let at = 0; k.length > 0 && at + k.length <= queryStems.length; at += 1) {
      if (!k.every((t, i) => queryStems[at + i] === t)) continue;
      for (const phrase of entry.expand) significantStems(phrase).forEach((t) => groups[at].expansions.add(t));
      entry.capabilities.forEach((c) => groups[at].caps.add(c));
      for (let i = 1; i < k.length; i += 1) groups[at].tokens.push(...groups[at + i].tokens.splice(0));
    }
  }
  return groups.filter((g) => g.tokens.length > 0);
}

export function rank(docs, queryText, synonyms) {
  const all = stems(queryText);
  const significant = all.filter((t, i) => !STOP.has(words(queryText)[i]));
  const groups = expand(all, synonyms).map((g) => ({ ...g, tokens: g.tokens.filter((t) => significant.includes(t)) })).filter((g) => g.tokens.length > 0 || g.expansions.size > 0);
  const df = new Map();
  for (const d of docs) for (const t of d.tf.keys()) df.set(t, (df.get(t) ?? 0) + 1);
  const avg = docs.reduce((s, d) => s + d.len, 0) / Math.max(docs.length, 1);
  const idf = (t) => Math.log(1 + (docs.length - (df.get(t) ?? 0) + 0.5) / ((df.get(t) ?? 0) + 0.5));
  const bm25 = (d, t) => { const f = d.tf.get(t) ?? 0; return f === 0 ? 0 : (idf(t) * f * (K1 + 1)) / (f + K1 * (1 - B + (B * d.len) / avg)); };
  const phrase = significant.join(" ");
  const scored = docs.map((d) => {
    let score = 0;
    let strong = 0;
    const matched = new Set();
    for (const g of groups) {
      for (const t of g.tokens) { const s = bm25(d, t); if (s > 0) { score += s; matched.add(t); strong += 1; } }
      for (const t of g.expansions) { const s = bm25(d, t); if (s > 0) { score += 0.5 * s; matched.add(t); } }
      for (const c of g.caps) if (d.caps.has(c)) { score += 2; matched.add(c); strong += 1; }
    }
    if (phrase && d.joined === phrase) score += 50;
    else if (phrase && (d.joined.includes(phrase) || d.phrases.includes(phrase))) score += 4;
    // A document found only through a single expansion term is noise, not a match.
    return { d, score, matched, strong: strong > 0 || matched.size >= 2 };
  }).filter((r) => r.score > 0 && r.strong).sort((a, b) => b.score - a.score || (a.d.key < b.d.key ? -1 : 1));
  const known = (g) => [...g.tokens, ...g.expansions].some((t) => df.has(t)) || [...g.caps].some((c) => docs.some((d) => d.caps.has(c)));
  const unknown = groups.filter((g) => !known(g)).flatMap((g) => g.tokens);
  return { scored, groups, unknown, significant };
}

function nearestCapabilities(registry, found, n = 3) {
  const votes = new Map();
  const vote = (cap, w) => votes.set(cap, (votes.get(cap) ?? 0) + w);
  found.scored.slice(0, 5).forEach((r, i) => [...r.d.caps].forEach((c) => vote(c, 5 - i)));
  const terms = new Set(found.groups.flatMap((g) => [...g.tokens, ...g.expansions]));
  for (const [cap, def] of Object.entries(registry.capabilities)) {
    const own = new Set([...stems(cap), ...stems(def.summary ?? "")]);
    const hits = [...terms].filter((t) => own.has(t)).length;
    if (hits > 0) vote(cap, hits);
  }
  return [...votes].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, n).map(([cap]) => {
    const provider = registry.provides.get(cap)?.[0] ?? registry.capabilities[cap]?.default ?? "unassigned";
    const m = registry.modules.get(provider)?.manifest;
    const notes = !m ? ["not built"] : [m.cut === "stretch" ? "stretch" : null, m.status === "verified" ? null : m.status].filter(Boolean);
    return { capability: cap, provider, notes, text: `${cap} (${[provider, ...notes].join(", ")})` };
  });
}

export function run(ctx) {
  const { registry, out, flags } = ctx;
  const query = ctx.positionals.join(" ");
  if (!/[\p{L}\p{N}]/u.test(query)) usage("search needs at least one word, for example: foundry search \"rate limit\"");
  const docs = [
    ...[...registry.modules.values()].map((e) => docOf("module", e.id, e.manifest, e.manifest.status)),
    ...[...registry.templates.values()].map((e) => docOf("template", e.id, e.manifest, "template")),
  ];
  const found = rank(docs, query, registry.synonyms);
  const fits = found.scored.length > 0 && !(found.groups.length <= 3 && found.unknown.length > 0);
  const limit = Math.min(Math.max(flags.limit, 1), 10);
  if (!fits) {
    const near = nearestCapabilities(registry, found);
    const verdict = "no module fits: build it in the app, do not bend a near-miss";
    out.respond({ query, fit: false, results: [], unmatched: found.unknown, nearest: near, message: verdict }, [
      `no module fits "${query}".`,
      `nearest capabilities: ${near.length > 0 ? near.map((n) => n.text).join(", ") : "none"}`,
      `${verdict}.`,
      'Record what you built under "Foundry gaps" in docs/PROGRESS.md; when a second app needs it, run `foundry backport`.',
    ], { cap: 12 });
    return EXIT.ok;
  }
  const shown = found.scored.slice(0, limit);
  const width = Math.max(...shown.map((r) => r.d.key.length));
  const lines = shown.map((r) => `${r.d.key.padEnd(width)}  ${r.d.kind === "template" ? `template/${r.d.m.track}` : `${r.d.m.layer}/${r.d.m.track}`}  ${r.d.status}  ${r.d.m.summary ?? r.d.m.title}`);
  if (found.scored.length > shown.length) lines.push(`${found.scored.length - shown.length} more match; narrow the words or raise --limit (at most 10)`);
  const top = shown[0].d;
  lines.push(`next: foundry ${top.kind === "template" ? `plan template:${top.id}` : `show ${top.id}`}`);
  out.respond({ query, fit: true, unmatched: found.unknown, results: shown.map((r) => ({ id: r.d.key, kind: r.d.kind, layer: r.d.m.layer ?? null, track: r.d.m.track, status: r.d.status, summary: r.d.m.summary ?? r.d.m.title, score: Math.round(r.score * 100) / 100 })) }, lines, { cap: 12 });
  return EXIT.ok;
}
