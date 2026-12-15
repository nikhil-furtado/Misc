// Valid documents that together reach every part of every contract schema. The fixture files hold the spec's own
// examples; this file derives from them the variants that switch on each optional part (routes, middleware, scripts,
// secret and plain env entries, both mode defaults of a theme, object densities, profiles, workspaces, secret env owners).
// test/keywords.test.mjs walks each schema over these documents and breaks every constraint it reaches.
import { loadPins } from "../src/index.mjs";
import { fixture, mutate } from "./helpers.mjs";

const manifest = fixture("module", "auth-sessions.json");
const plainTheme = fixture("theme", "fixture-plain.theme.json");

const manifests = [
  manifest,
  fixture("module", "tool-minimal.json"),
  mutate(manifest, (m) => {
    m.npm_dev = { vitest: "pin" };
    m.pip = { fastapi: "pin" };
    m.uses_env = ["APP_ENV", "DATABASE_URL"];
    m.env.push({ name: "LOG_LEVEL", required: false, secret: false, min_length: 1, dev_default: "info", doc: "Log level." });
    m.exports = { ...m.exports, "./client": "src/client.ts", "./actions": "src/actions.ts" };
    m.scripts = { "db:migrate": "node bin/db.mjs migrate --dry-run" };
    m.routes = [{ path: "/api/auth/login", file: "src/routes/login.ts", methods: ["GET", "POST", "PUT", "PATCH", "DELETE"] }];
    m.middleware = [{ slot: 20, file: "src/middleware.ts", export: "sessionMiddleware" }];
    m.contributes = { ...m.contributes, nav: [{ label: "Sessions" }], permissions: [{ name: "sessions.read" }] };
    m.verify = { needs: ["postgres16", "chrome", "redis"], smoke: "test/smoke.mjs", fast: true };
    m.files = { exclude: ["PROVENANCE.md", "docs/notes.md"], scaffold: ["src/app/**"] };
    m.lessons.push({ id: "INV-auth-sessions-5", class: "defect", severity: "ux", rule: "A rule.", test: "test/a.test.ts::[INV-auth-sessions-5] a title" });
  }),
];

const themes = [
  plainTheme,
  fixture("theme", "fixture-light-only.theme.json"),
  // Every optional part: titles, the reviewed flag, every scale, a dark default, object densities.
  mutate(plainTheme, (t) => {
    t.title = "Plain reference";
    t.summary = "A plain reference theme.";
    t.reviewed = true;
    t.modes = { light: {}, dark: { default: true } };
    t.scale.motion = { fast: "120ms", slow: "300ms" };
    t.scale.type = { "-1": "12px", 0: "14px", "display-l": "40px", "display-xl": "56px" };
    t.scale.breakpoint = { sm: "640px", md: "768px" };
    const object = { "row-h": 40, "ctl-h": 36, "cell-x": 12 };
    t.scale.density = { compact: object, default: object, comfortable: object };
    t.overrides = { doctrine_exceptions: [{ rule: "one-accent", reason: "A reason." }] };
  }),
  // A dark-only theme: every colour role carries only a dark value.
  mutate(plainTheme, (t) => {
    t.modes = { dark: { default: true } };
    for (const role of Object.keys(t.color)) t.color[role] = { dark: t.color[role].dark };
  }),
];

const templates = [
  fixture("template", "saas-dashboard.json"),
  mutate(fixture("template", "saas-dashboard.json"), (t) => {
    t.$schema = "../../tools/schema/template.schema.json";
    t.summary = "A multi-user app.";
    t.extends = "base-app";
    t.options.profile.doc = "Which kind of app.";
    t.profiles = { saas: { title: "SaaS", pack: "saas-pack" }, ops: { title: "Operations", pack: "ops-pack" } };
  }),
];

const locks = [
  fixture("lock", "saas-dashboard.lock.json"),
  mutate(fixture("lock", "saas-dashboard.lock.json"), (l) => {
    l.$schema = "../tools/schema/lock.schema.json";
    l.detached = ["auth-sessions"];
    l.workspaces = { "apps/api": { dest: "apps/api/src/foundry", modules: { "auth-sessions": structuredClone(l.modules["auth-sessions"]) } } };
  }),
];

const registries = [
  fixture("registry", "small.registry.json"),
  mutate(fixture("registry", "small.registry.json"), (r) => {
    r.env.SESSION_SECRET = { owner: "auth-sessions", required: true, secret: true, min_length: 32, used_by: ["core-errors"] };
    r.env.APP_ENV.min_length = 1;
    r.counts.modules = 2;
    // A module entry with every optional field filled in, and a theme entry with its hash and review flag.
    r.modules["auth-sessions"] = {
      ...structuredClone(r.modules["core-errors"]),
      id: "auth-sessions", title: "Hashed server-side sessions", version: "0.1.0", layer: "platform", area: "auth", path: "modules/auth-sessions", status: "draft",
      requires: ["core-errors@1"], optional: ["audit-log@1"], provides: ["auth.session"], exclusive: ["auth.session"], capabilities: ["auth.session"],
      npm: ["drizzle-orm"], npm_dev: ["vitest"], pip: ["fastapi"], env: ["SESSION_SECRET"], uses_env: ["APP_ENV"], db_prefix: "auth_",
      tables: ["auth_sessions"], ports: ["SessionStore"], needs: ["postgres16", "chrome", "redis"], verified_hash: null,
    };
    r.themes["fixture-plain"].reviewed = true;
    r.themes["fixture-plain"].sha256 = `sha256:${"b".repeat(64)}`;
  }),
];

/** The valid documents of one kind that the keyword tests walk. */
export const documents = {
  module: manifests,
  theme: themes,
  template: templates,
  recipe: [fixture("recipe", "add-inbound-webhook.json")],
  lock: locks,
  registry: registries,
  pins: [loadPins()],
};
