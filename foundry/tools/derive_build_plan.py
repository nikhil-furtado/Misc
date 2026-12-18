#!/usr/bin/env python3
"""Derive BUILD-PLAN.json and the synthesis ledgers from tools/unit_map.json and the cluster files.

unit_map.json is the hand-authored source of truth: which candidates each unit absorbs, which are
demoted to the backlog (with a reason class), aliases for dangling ids, per-unit overrides.
This script is deterministic and makes no judgement calls: it cleans source paths (annotations
such as ':23-24' move into the take), borrows verification/lessons/risks from the absorbed
candidates, computes dependencies through the alias table, derives weight, effort, priority and
split seams, and refuses to write anything unless the partition and graph checks hold.

Run:   python3 foundry/tools/derive_build_plan.py            (writes the plan and the ledgers)
       python3 foundry/tools/derive_build_plan.py --check    (verify only, write nothing)
Then:  python3 foundry/tools/check_build_plan.py
"""
import glob
import json
import os
import re
import sys
from collections import OrderedDict, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SYN = ROOT / "docs" / "synthesis"
REPO_ROOT = Path("/home/user")
REPO_ALIASES = {"oc": "nikhil-furtado/oc"}
TIER_RANK = {"A": 0, "B": 1, "C": 2}
# layer direction table (FRAMEWORK-SPEC section 4.4); template, tooling and process may depend on anything
LAYER_DEPS = {
    "foundation": {"foundation", "design"},
    "design": {"foundation", "design"},
    "platform": {"foundation", "platform", "design"},
    "ui": {"foundation", "design", "ui", "platform"},
    "vertical": {"foundation", "platform", "ui", "design", "vertical"},
}


HEAVY_SECURITY_PREFIXES = ("sec-", "auth-", "tenancy-", "pay-", "py-security", "py-telegram", "storage-kit", "int-webhooks", "rbac", "admin-console", "core-config-env", "db-integrity")
DEFECT_RX = re.compile(r"\b(bug|defect|fail|fails|failed|failure|broke|broken|break|breaks|leak|leaks|bypass|injection|race|races|silently|crash|vulnerab\w*|unsafe|insecure|forgot|wrong|incorrect|drops|dropped|lost|double|overflow|xss|csrf|ssrf|fail-open|regress\w*|never|must not|do not|don't|cannot|can't)\b", re.I)


# Text hygiene applied to everything copied out of the cluster files (interface sketches, verification items,
# takes, lessons): the survey candidates were written before the CLI and the build environment were fixed.
# Rule: module-local scripts are wired by the app as npm scripts; the only top-level commands are the ones in
# FRAMEWORK-SPEC section 5.1. The build environment has no container daemon and no hosted CI.
TEXT_FIXES = [
    (re.compile(r"NODE_ENV !== ['\"]production['\"]"), "assertNotProduction() (APP_ENV, never NODE_ENV alone)"),
    (re.compile(r"\(?testcontainers or CI service\)?"), "(pg-sandbox)"),
    (re.compile(r"real Redis in docker compose"), "real Redis (the system redis-server)"),
    (re.compile(r"foundry env:check"), "foundry env --check"),
    (re.compile(r"`?foundry propose`?"), "foundry backport"),
    (re.compile(r"foundry-db (\w+)"), r"npm run db -- \1"),
    (re.compile(r"foundry-audit (\w+)"), r"npm run seo:audit -- \1"),
    (re.compile(r"foundry-fonts (\w+)"), r"npm run fonts -- \1"),
    (re.compile(r"foundry-guard (\w+)"), r"npm run guard -- \1"),
    (re.compile(r"foundry-design-lint"), "npm run design:lint --"),
    (re.compile(r"foundry-tokens build"), "foundry tokens build"),
    (re.compile(r"foundry-contrast"), "foundry theme check"),
    (re.compile(r"foundry deploy (\w+):(\w+)"), r"npm run deploy:\2 -- \1"),
    (re.compile(r"foundry deploy "), "npm run deploy -- "),
    (re.compile(r"foundry ci:init"), "npm run ci:init"),
    (re.compile(r"foundry init:monorepo"), "the monorepo recipe (FRAMEWORK-SPEC 7.5; not a command)"),
    (re.compile(r"pnpm create foundry-app --template public-site"), "foundry new <dir> --template marketing-next"),
    (re.compile(r"\bpnpm (tsc|vitest)\b"), r"npx \1"),
    (re.compile(r"\bpnpm (?=[a-z][\w:-]*)"), "npm run "),
    (re.compile(r"foundry new (saas-dashboard|institution-os) (\S+) --profile (\w+)( --name \w+)?"), r"foundry new \2 --template \1 --option profile=\3"),
    (re.compile(r"foundry new (saas-dashboard|institution-os|content-engine|telegram-bot|fastapi-service|marketing-static|marketing-next|city-portal|desktop-electron) (/\S+)"), r"foundry new \2 --template \1"),
    (re.compile(r"--city <pack>"), "--option pack=<pack>"),
    (re.compile(r"node tools/seo-audit\.mjs "), "npm run seo:audit -- "),
]
# Items that need infrastructure the build session does not have get an honest instruction appended.
NO_INFRA_RX = re.compile(r"docker|testcontainers|service container|\(container\)|\bMinIO\b|ioredis-mock", re.I)
NO_INFRA_NOTE = (" [no container daemon in the build environment: run the Postgres leg through pg-sandbox (real Postgres 16) and the Redis leg against the system "
                 "redis-server; an S3 driver is checked against a local fake or fixtures and recorded verified-offline; otherwise record verified-partial, never silently pass]")


def fix_text(t):
    if not isinstance(t, str):
        return t
    for rx, rp in TEXT_FIXES:
        t = rx.sub(rp, t)
    return t


BROWSER_RX = re.compile(r"playwright|visual (regression|snapshot|smoke|test)|lighthouse|pixel", re.I)
BROWSER_NOTE = (" [browser leg: integration tier only (FRAMEWORK-SPEC 10.5). Prove the logic here in jsdom/Vitest; the real-browser assertion belongs in the kitchen-sink tour (catalog-site) or the generated-app "
                "journeys (e2e-generated-apps) through test-browser and the system Chrome, and is recorded verified-partial until then. Never commit pixel snapshots]")
BROWSER_EXEMPT = ("test-browser", "catalog-site", "e2e-generated-apps", "tpl-", "final-scan-and-docs")


def post_acceptance(t, uid=""):
    t = fix_text(t)
    t = re.sub(r"NODE_ENV=production", "APP_ENV=production", t)
    if BROWSER_RX.search(t) and "browser leg" not in t and not uid.startswith(BROWSER_EXEMPT):
        t += BROWSER_NOTE
    if NO_INFRA_RX.search(t) and "no container daemon" not in t and "no Docker daemon" not in t and "verified-partial" not in t:
        t += NO_INFRA_NOTE
    return t


def load_units():
    return json.loads((ROOT / "tools" / "unit_map.json").read_text())


def load_candidates():
    cands = OrderedDict()
    meta = {}
    for f in sorted(glob.glob(str(SYN / "clusters" / "*.json"))):
        d = json.loads(Path(f).read_text())
        meta[d["cluster"]] = {"deferred": d.get("deferred", []), "gaps": d.get("gaps", [])}
        for c in d["candidates"]:
            c["_cluster"] = d["cluster"]
            if c["id"] in cands:
                # same id in two clusters: keep the first, remember the second cluster
                cands[c["id"]].setdefault("_also", []).append(d["cluster"])
                continue
            cands[c["id"]] = c
    return cands, meta


def repos_with(c):
    r = c.get("repos_with_it", 0)
    return r if isinstance(r, int) else len(r)


def source_exists(repo, rel):
    base = REPO_ROOT / REPO_ALIASES.get(repo, repo)
    rel = rel.rstrip("/")
    for suffix in ("/**", "/*"):
        if rel.endswith(suffix):
            rel = rel[: -len(suffix)]
    return (base / rel).exists() if rel else base.exists()


ANN_RX = [re.compile(r"\s+\([^)]*\)\s*$"), re.compile(r":\d+(?:[-,]\d+)*\s*$"), re.compile(r"\s+#.*$")]


def clean_path(repo, p):
    """Return (clean_path, annotation or None). Raises KeyError when no variant exists."""
    if source_exists(repo, p):
        return p, None
    cur, ann = p, []
    for _ in range(3):
        changed = False
        for rx in ANN_RX:
            m = rx.search(cur)
            if m:
                ann.append(m.group(0).strip())
                cur = cur[: m.start()]
                changed = True
                if source_exists(repo, cur):
                    return cur, " ".join(reversed(ann))
        if not changed:
            break
    raise KeyError(p)


def expand_paths(repo, p):
    """Return [(clean_path, annotation)]; glob patterns expand to the real files (parent dir /* above 12 matches)."""
    if source_exists(repo, p):
        return [(p, None)]
    if any(ch in p for ch in "*?") and not (p.endswith("/**") or p.endswith("/*")):
        base = REPO_ROOT / REPO_ALIASES.get(repo, repo)
        hits = sorted(str(Path(x).relative_to(base)) for x in glob.glob(str(base / p)))
        if not hits:
            raise KeyError(p)
        if len(hits) > 12:
            parent = str(Path(p).parent)
            return [(parent + "/*", "glob " + p)]
        return [(h, None) for h in hits]
    return [clean_path(repo, p)]


def trunc(s, n):
    s = " ".join(str(s).split())
    return s if len(s) <= n else s[: n - 1].rstrip() + "…"


SKIP_DIRS = {"node_modules", ".git", ".next", "dist", "build", "__pycache__", ".venv"}
SKIP_EXT = (".png", ".jpg", ".jpeg", ".webp", ".ico", ".woff", ".woff2", ".svg", ".lock", ".pdf", ".gif", ".mp4", ".map")


def loc_of(repo, rel):
    """(lines, files) of a cited source path; used to warn builders about huge sources."""
    base = REPO_ROOT / REPO_ALIASES.get(repo, repo)
    rel = rel.rstrip("/")
    for suffix in ("/**", "/*"):
        if rel.endswith(suffix):
            rel = rel[: -len(suffix)]
    t = base / rel if rel else base
    try:
        if t.is_file():
            return sum(1 for _ in open(t, "rb")), 1
        n = f = 0
        for r, d, fs in os.walk(t):
            d[:] = [x for x in d if x not in SKIP_DIRS]
            for x in fs:
                if x.endswith(SKIP_EXT) or x in ("package-lock.json", "pnpm-lock.yaml"):
                    continue
                n += sum(1 for _ in open(os.path.join(r, x), "rb"))
                f += 1
        return n, f
    except OSError:
        return 0, 0


def amend(items, subs, adds):
    """Per-unit amendment of a generated list: subs = [[regex, replacement|null], ...] rewrite or drop matching
    items (a sub that matches nothing is an error, so stale amendments cannot linger); adds are appended."""
    out = list(items)
    for pat, rp in subs or []:
        rx = re.compile(pat)
        hit = False
        nxt = []
        for it in out:
            if rx.search(it):
                hit = True
                if rp is not None:
                    nxt.append(rp)
            else:
                nxt.append(it)
        if not hit:
            raise SystemExit("amend: pattern matched nothing: %r" % pat)
        out = nxt
    return out + list(adds or [])


def main():
    check_only = "--check" in sys.argv
    um = load_units()
    cands, meta = load_candidates()
    W = um["caps"]["weights"]
    cap = um["caps"]["weight"]
    aliases = um["aliases"]
    units = um["units"]
    backlog = um["backlog"]
    errors, warnings = [], []

    by_id = {}
    for u in units:
        if u["id"] in by_id:
            errors.append("duplicate unit id " + u["id"])
        by_id[u["id"]] = u
    dests = {}
    for u in units:
        if u["dest"] in dests:
            errors.append("dest %s used by %s and %s" % (u["dest"], u["id"], dests[u["dest"]]))
        dests[u["dest"]] = u["id"]

    # ---- partition of candidates
    cand_unit = {}
    split_units = defaultdict(list)
    for u in units:
        for a in u["absorbs"]:
            if a not in cands:
                errors.append("%s absorbs unknown candidate %s" % (u["id"], a))
                continue
            if a in cand_unit:
                errors.append("candidate %s absorbed twice (%s, %s)" % (a, cand_unit[a], u["id"]))
            cand_unit[a] = u["id"]
        for a, frac in u.get("split_candidates", {}).items():
            split_units[a].append((u["id"], frac))
            cand_unit.setdefault(a, u["id"])
    for a, parts in split_units.items():
        if abs(sum(f for _, f in parts) - 1.0) > 1e-9:
            errors.append("split candidate %s fractions do not sum to 1" % a)
    for cid in cands:
        in_unit = cid in cand_unit
        in_bl = cid in backlog
        if in_unit and in_bl:
            errors.append("candidate %s is both in a unit and in the backlog" % cid)
        if not in_unit and not in_bl:
            errors.append("candidate %s is in neither a unit nor the backlog" % cid)
    for cid in backlog:
        if cid not in cands:
            errors.append("backlog entry for unknown candidate " + cid)

    def resolve(d):
        return aliases.get(d, d)

    # ---- weights
    for u in units:
        w = sum(W[cands[a]["effort"]] for a in u["absorbs"] if a in cands)
        for a, frac in u.get("split_candidates", {}).items():
            w += W[cands[a]["effort"]] * frac if u["absorbs"] != [a] else 0
        u["_weight"] = round(w, 2)
        if u["kind"] in ("recipe",):
            if len(u.get("recipes", [])) > 9:
                errors.append("%s: more than 9 recipes in one unit" % u["id"])
        elif w > cap + 1e-9:
            errors.append("%s: weight %.2f exceeds cap %.1f" % (u["id"], w, cap))
    # themes split: absorbs list for the first holder only counts the fraction
    for a, parts in split_units.items():
        for uid, frac in parts:
            u = by_id[uid]
            if a in u["absorbs"]:
                u["_weight"] = round(u["_weight"] - W[cands[a]["effort"]] * (1 - frac), 2)

    def effort_of(u):
        if u.get("effort"):
            return u["effort"]
        w = u["_weight"]
        if w <= um["caps"]["effort_s"]:
            return "S"
        if w <= um["caps"]["effort_m"]:
            return "M"
        return "L"

    # ---- dependencies
    implicit = {
        "ui": ["ui-scaffold", "design-tokens-contract"],
        "theme": ["design-tokens-contract", "design-tokens-build"],
        "static": ["design-base-css", "design-tokens-build"],
        "py": ["toolchain-root"],
    }
    edges = {u["id"]: OrderedDict() for u in units}  # unit -> {dep: reason}
    dropped = defaultdict(list)
    for u in units:
        uid = u["id"]
        for a in u["absorbs"]:
            c = cands.get(a)
            if not c:
                continue
            for d in c.get("depends_on", []):
                d2 = resolve(d)
                if d2 not in cands:
                    errors.append("%s: candidate %s depends on unknown %s" % (uid, a, d))
                    continue
                if d2 in cand_unit:
                    v = cand_unit[d2]
                    if v != uid:
                        edges[uid].setdefault(v, "%s -> %s" % (a, d2))
                elif backlog.get(d2, {}).get("into"):
                    v = backlog[d2]["into"]
                    if v != uid:
                        edges[uid].setdefault(v, "%s -> %s (duplicate folded into %s)" % (a, d2, v))
                else:
                    dropped[uid].append((a, d2))
        for v in implicit.get(u["kind"], []):
            if v != uid:
                edges[uid].setdefault(v, "implicit (%s kind)" % u["kind"])
        if u.get("env") and u["tier"] != "A" and uid != "core-config-env" and u["kind"] != "py":
            edges[uid].setdefault("core-config-env", "implicit (reads env)")
        if "postgres16" in u.get("needs", []) and uid not in ("pg-sandbox", "test-vitest-pglite", "db-client", "db-migrate"):
            for v in ("pg-sandbox", "test-vitest-pglite"):
                if v != uid:
                    edges[uid].setdefault(v, "implicit (needs postgres16)")
        for v in u.get("needs_units", []) + u.get("compose", []) + ([u["extends"]] if u.get("extends") else []):
            if v not in by_id:
                errors.append("%s: unknown unit in compose/needs_units: %s" % (uid, v))
            elif v != uid:
                edges[uid].setdefault(v, "declared")
        for v in u.get("drop_deps", []):
            edges[uid].pop(v, None)
        if u["kind"] == "template" or u["layer"] == "template":
            pass

    if "--edges" in sys.argv:  # debugging aid: print every dependency edge with the reason that created it
        print(json.dumps({k: dict(v) for k, v in edges.items()}, indent=1))
        return

    # tier / cut checks
    for uid, deps in edges.items():
        u = by_id[uid]
        for v in deps:
            t = by_id[v]
            if TIER_RANK[t["tier"]] > TIER_RANK[u["tier"]]:
                errors.append("tier violation: %s (tier %s) depends on %s (tier %s) via %s" % (uid, u["tier"], v, t["tier"], deps[v]))
            if u["cut"] == "core" and t["cut"] == "stretch":
                errors.append("core unit %s depends on stretch unit %s via %s" % (uid, v, deps[v]))
            if u["tier"] == "A" and t["tier"] != "A":
                errors.append("tier A unit %s depends on %s" % (uid, v))
            allowed = LAYER_DEPS.get(u["layer"])
            if allowed is not None and t["layer"] not in allowed and t["layer"] != "tooling":
                errors.append("layer violation: %s (%s) depends on %s (%s) via %s" % (uid, u["layer"], v, t["layer"], deps[v]))

    # cycles
    state = {}
    cyc = []

    def visit(n, trail):
        if state.get(n) == 2:
            return
        if state.get(n) == 1:
            cyc.append(trail[trail.index(n):] + [n])
            return
        state[n] = 1
        for d in edges[n]:
            visit(d, trail + [n])
        state[n] = 2

    for n in by_id:
        visit(n, [])
    for c in cyc:
        errors.append("cycle: " + " -> ".join(c) + "   [" + "; ".join(edges[a].get(b, "?") for a, b in zip(c, c[1:])) + "]")

    if errors:
        print("PROBLEMS (%d):" % len(errors))
        for e in errors:
            print(" -", e)
        sys.exit(2)

    # ---- topological order with stable tie-break (tier, authored order)
    order_idx = {u["id"]: i for i, u in enumerate(units)}
    indeg = {u["id"]: len(edges[u["id"]]) for u in units}
    rev = defaultdict(list)
    for uid, deps in edges.items():
        for d in deps:
            rev[d].append(uid)
    ready = sorted([n for n, k in indeg.items() if k == 0], key=lambda n: (TIER_RANK[by_id[n]["tier"]], order_idx[n]))
    topo = []
    while ready:
        n = ready.pop(0)
        topo.append(n)
        for m in rev[n]:
            indeg[m] -= 1
            if indeg[m] == 0:
                ready.append(m)
        ready.sort(key=lambda n: (TIER_RANK[by_id[n]["tier"]], order_idx[n]))
    assert len(topo) == len(units)
    depth = {}
    for n in topo:
        depth[n] = 1 + max([depth[d] for d in edges[n]] or [-1])

    # ---- priority: tier A, closure of the primary template, proofs
    closure = set()

    def add(n):
        if n in closure:
            return
        closure.add(n)
        for d in edges[n]:
            add(d)

    add("tpl-saas-dashboard")

    def priority_of(u):
        if u["tier"] == "A" or u["id"] in closure or u["id"] in um.get("p0_units", []):
            return "P0"
        if u["cut"] == "stretch":
            return "P2"
        return "P1"

    # ---- sources
    src_problems = []

    def unit_sources(u):
        by_repo = OrderedDict()
        drop_src = set(x.rstrip("/") for x in u.get("sources_drop", []))
        dropped_src = set()
        merged = [bid for bid, b in backlog.items() if b.get("into") == u["id"] and bid in cands]
        ids = list(u["absorbs"]) + list(u.get("split_candidates", {}).keys()) + [x for x in u.get("source_from", []) if x not in u["absorbs"]] + merged
        seen = set()
        for cid in ids:
            if cid in seen or cid not in cands:
                continue
            seen.add(cid)
            c = cands[cid]
            is_merged = cid in merged
            borrowed = cid not in u["absorbs"] and cid not in u.get("split_candidates", {}) and not is_merged
            for s in c.get("sources", []):
                repo = s["repo"]
                ent = by_repo.setdefault(repo, {"repo": repo, "paths": [], "_takes": [], "_roles": set()})
                ent["_roles"].add("secondary" if is_merged else (s.get("role", "secondary") if not borrowed else "reference"))
                for p in s.get("paths", []):
                    if "%s:%s" % (repo, p.rstrip("/")) in drop_src:
                        dropped_src.add("%s:%s" % (repo, p.rstrip("/")))
                        continue
                    try:
                        pairs = expand_paths(repo, p)
                    except KeyError:
                        src_problems.append("%s: %s:%s does not exist" % (u["id"], repo, p))
                        continue
                    for cp, ann in pairs:
                        if cp not in ent["paths"]:
                            ent["paths"].append(cp)
                        if ann:
                            ent["_takes"].append("(%s %s)" % (cp.split("/")[-1], ann))
                tk = fix_text(trunc(s.get("take", ""), 240))
                ent["_takes"].append("[%s%s] %s" % (cid, " merged duplicate" if is_merged else (" ref" if borrowed else ""), tk))
        for x in sorted(drop_src - dropped_src):
            src_problems.append("%s: sources_drop %s matched no source path" % (u["id"], x))
        for a_ in u.get("sources_add", []):
            ent = by_repo.setdefault(a_["repo"], {"repo": a_["repo"], "paths": [], "_takes": [], "_roles": set()})
            ent["_roles"].add(a_.get("role", "primary"))
            for p in a_["paths"]:
                try:
                    pairs = expand_paths(a_["repo"], p)
                except KeyError:
                    src_problems.append("%s: sources_add %s:%s does not exist" % (u["id"], a_["repo"], p))
                    continue
                for cp, ann in pairs:
                    if cp not in ent["paths"]:
                        ent["paths"].append(cp)
            ent["_takes"].insert(0, "[plan-critique] " + a_["take"])
        out = []
        for repo, ent in by_repo.items():
            if not ent["paths"]:
                continue
            take = " | ".join(ent["_takes"])
            role = "primary" if "primary" in ent["_roles"] else ("secondary" if "secondary" in ent["_roles"] else "reference")
            out.append({"repo": repo, "role": role, "paths": ent["paths"], "take": trunc(take, 1400)})
        rank = {"primary": 0, "secondary": 1, "reference": 2}
        out.sort(key=lambda e: (rank[e["role"]], e["repo"]))
        return out

    # ---- deliverables / acceptance / notes
    def py_name(uid):
        return uid[3:].replace("-", "_") if uid.startswith("py-") else uid.replace("-", "_")

    def gen_deliverables(u):
        uid, k = u["id"], u["kind"]
        d = [
            "modules/%s/module.json (manifest per tools/schema/module.schema.json: discover block with capabilities from the closed vocabulary, requires, env, tables, routes, lessons with invariant ids, size budget)" % uid,
            "modules/%s/AGENT.md (90 lines or fewer, fixed headings: Use when, Not for, Install, Wire, Gotchas, Verify)" % uid,
            "modules/%s/PROVENANCE.md (sources and absorbed candidate ids, plus a Ported tests table: every test file named in this unit's sources is listed as ported (with the new test title) or not portable (with the reason); excluded from copy-in, never copied into apps)" % uid,
            "modules/%s/CHANGELOG.md ([security] and [breaking] tags drive foundry upgrade)" % uid,
        ]
        if k == "ui":
            d += ["modules/%s/src/*.tsx (react only: no next/* and no server-only imports; links go through LinkProvider)" % uid,
                  "modules/%s/src/index.ts (public surface, token classes only, no raw colours)" % uid,
                  "modules/%s/specimens.tsx (every component in every state; rendered by the kitchen-sink in all themes and modes)" % uid,
                  "modules/%s/test/*.test.tsx (vitest + jsdom + axe without the colour-contrast rule; test titles cite invariant ids)" % uid]
        elif k == "static":
            d += ["modules/%s/css/*.css (token variables only, fd- prefix, no raw colours, no Tailwind CDN)" % uid,
                  "modules/%s/js/*.js (vanilla, dependency-free, progressive enhancement)" % uid,
                  "modules/%s/specimens.html" % uid,
                  "modules/%s/test/*.test.mjs" % uid]
        elif k == "theme":
            d += ["modules/%s/themes/<theme-id>.theme.json (every contract role in every declared mode; language metadata: personality, visitor mode, dials, forbidden list)" % uid,
                  "modules/%s/themes/<theme-id>/overrides.css (optional, preserved across upgrades)" % uid,
                  "modules/%s/test/contrast.test.mjs (every pair in the contract pairs table passes over the final cascade)" % uid]
        elif k == "doctrine":
            d += ["modules/%s/doctrine/*.md (principles, anti-slop, checklist, visitor-modes, dials, brief-template, decision-procedure, contradictions-as-data)" % uid,
                  "modules/%s/rules.json (executable rules read by design-lint)" % uid]
        elif k == "py":
            d += ["modules/%s/foundry_kit/%s/*.py (PEP 420 namespace package, ruff-clean)" % (uid, py_name(uid)),
                  "modules/%s/tests/test_*.py (pytest; real sockets blocked by the network guard)" % uid]
        elif k == "process":
            d += ["modules/%s/templates/** (stamped into apps on demand, parameters not hard-coded values)" % uid]
        elif k == "tool":
            d += ["modules/%s/bin/*.mjs (zero-dependency CLI, --json, stable exit codes)" % uid,
                  "modules/%s/src/*.mjs and modules/%s/test/*.test.mjs (node:test)" % (uid, uid)]
        elif k == "electron":
            d += ["modules/%s/src/{main,preload}/*.ts and renderer glue" % uid,
                  "modules/%s/test/*.test.ts (static hardening checks mandatory; packaged smoke only when an Electron binary exists)" % uid]
        elif k == "flutter":
            d += ["modules/%s/lib/**/*.dart (generated token file consumed from design-tokens-build)" % uid,
                  "modules/%s/test/golden-strings.test.mjs (spec-level checks only: no Flutter toolchain in the build environment)" % uid]
        else:  # lib
            d += ["modules/%s/src/index.ts (pure public surface: no react or next imports)" % uid,
                  "modules/%s/src/{server,next}.ts (framework glue only where framework APIs are needed)" % uid,
                  "modules/%s/test/*.test.ts (vitest; test titles cite invariant ids)" % uid]
        if "postgres16" in u.get("needs", []):
            d += ["modules/%s/migrations/*.sql (append-only, sha256 checksummed by db-migrate)" % uid,
                  "modules/%s/test/pg/*.test.ts (real Postgres 16 leg through pg-sandbox, postgres-js driver)" % uid]
        if u.get("port_contract"):
            d += ["modules/%s/test/port-contract.ts (shared contract suite run against the in-memory adapter and every shipped adapter)" % uid]
        if u.get("env"):
            d += ["modules/%s/src/env.ts (exports envSpec: typed env names, read only here through core-config-env; feeds the generated .env.example; every name also listed in module.json env)" % uid]
        return d

    def gen_acceptance(u):
        uid = u["id"]
        a = ["foundry verify %s --strict exits 0 (manifest, layering, env parity, invariant linkage, typecheck, tests, determinism under TZ=Asia/Kolkata and UTC, sandbox copy-in, hygiene scans, size budget)" % uid]
        if u["tier"] == "A" and u["layer"] in ("foundation", "platform", "ui", "design"):
            a[0] = ("foundry verify %s --strict exits 0 once module-verify and module-verify-runtime exist; until then (Tier A bootstrap) accept on strict tsc, the unit's own tests under TZ=Asia/Kolkata and UTC, "
                    "and guard-scanners over modules/%s. kit-conformance re-runs verify --strict on every Tier A module and sends a failing unit back to its owner" % (uid, uid))
        a.append("PROVENANCE.md lists every source test file of this unit as ported or not portable with a reason (check C24); every candidate verification item below maps to a test, a manifest lesson, an AGENT.md gotcha or a recorded not-testable reason")
        seen = set()
        n = 0
        for cid in u["absorbs"]:
            for v in cands[cid].get("verification", []):
                t = fix_text(trunc(v, 260))
                if NO_INFRA_RX.search(t) and "no container daemon" not in t and "no Docker daemon" not in t:
                    t += NO_INFRA_NOTE
                if t in seen:
                    continue
                seen.add(t)
                a.append(t)
                n += 1
                if n >= 60:
                    break
            if n >= 60:
                break
        if "postgres16" in u.get("needs", []):
            a.append("The database tests also pass against real Postgres 16 started by pg-sandbox (postgres-js driver path), not only PGlite; if the binaries are absent the module is recorded verified-partial")
        if u.get("port_contract"):
            a.append("The port contract suite passes for the in-memory adapter and every shipped adapter; provider adapters are marked verified-offline when checked against fixtures only")
        if u["kind"] == "ui":
            a.append("Every component in specimens.tsx renders in every theme and mode in the kitchen-sink with zero serious or critical axe violations in jsdom (colour contrast is proven by the token pair gate and the catalog-site real-browser pass, not here)")
        if uid.startswith(HEAVY_SECURITY_PREFIXES):
            a.append("Every security-severity invariant has a mutation probe in module.json that makes its cited test fail when the guard is removed (check C25)")
        if u.get("env"):
            a.append("Production boot with each required secret missing, placeholder or short refuses and names the variable; no code path derives a credential from a literal")
        a.append("src line count is within the size budget for effort %s" % effort_of(u))
        return a

    def split_seam(u):
        if u["kind"] == "recipe" or u["_weight"] <= um["caps"]["seam_above"]:
            return None
        if any("Split seam" in n for n in u.get("notes", [])):
            return None
        ids = list(u["absorbs"])
        inner = {a: [cand_unit.get(resolve(d)) == u["id"] and resolve(d) for d in cands[a].get("depends_on", [])] for a in ids}
        # topological order inside the unit
        ordered, placed = [], set()
        while len(ordered) < len(ids):
            for a in ids:
                if a in placed:
                    continue
                deps = [d for d in inner[a] if d and d in ids]
                if all(d in placed for d in deps):
                    ordered.append(a)
                    placed.add(a)
        half, acc, cut_at = u["_weight"] / 2.0, 0.0, 0
        for i, a in enumerate(ordered):
            acc += W[cands[a]["effort"]]
            if acc >= half:
                cut_at = i + 1
                break
        cut_at = max(1, min(cut_at, len(ordered) - 1)) if len(ordered) > 1 else len(ordered)
        a_part, b_part = ordered[:cut_at], ordered[cut_at:]
        if not b_part:
            return "single large candidate: split by public entry point (core logic first, adapters and glue second)"
        return "Split seam if it overruns: (a) %s; (b) %s. (b) uses only (a)'s exported types." % (", ".join(a_part), ", ".join(b_part))

    ledger = []
    lesson_no = 0
    cand_lessons = {}
    for cid, c in cands.items():
        for t in c.get("lessons", []):
            lesson_no += 1
            lid = "L%04d" % lesson_no
            target = cand_unit.get(cid)
            if target:
                disp = {"disposition": "unit", "target": target}
            else:
                disp = {"disposition": "backlog", "target": backlog[cid]["class"]}
            ledger.append({"id": lid, "candidate": cid, "text": t, "class_hint": "defect" if DEFECT_RX.search(t) else "design", **disp})
            cand_lessons.setdefault(cid, []).append(ledger[-1])

    externals = defaultdict(list)
    for cid, c in cands.items():
        for e in c.get("external") or []:
            externals[e].append(cid)

    env_alias = um.get("env_alias", {})
    env_owners = um.get("env_owners", {})
    env_by_unit = {}
    plan_units = []
    for n in topo:
        u = by_id[n]
        sources = unit_sources(u)
        notes = list(u.get("notes", []))
        ab = list(u["absorbs"]) + [a for a in u.get("split_candidates", {}) if a not in u["absorbs"]]
        if ab:
            notes.append("Absorbs candidates: %s." % ", ".join(ab))
        if u.get("source_from"):
            notes.append("Also reads sources of: %s." % ", ".join(sorted(set(u["source_from"]))))
        ifaces = []
        for cid in u["absorbs"]:
            if cands[cid].get("interface"):
                ifaces.append("[%s] %s" % (cid, fix_text(trunc(cands[cid]["interface"], 320))))
        if ifaces:
            notes.append("Interface sketches: " + " || ".join(ifaces[:8]))
        ls = []
        for cid in u["absorbs"]:
            for l in cand_lessons.get(cid, []):
                ls.append("Lesson %s [%s]: %s" % (l["id"], cid, fix_text(trunc(l["text"], 300))))
        notes += ls[:30]
        if len(ls) > 30:
            notes.append("(+%d more lessons in docs/synthesis/LESSONS-LEDGER.json for the candidates above)" % (len(ls) - 30))
        rs = []
        for cid in u["absorbs"]:
            for r in cands[cid].get("risks", []) or []:
                rs.append("Risk [%s]: %s" % (cid, fix_text(trunc(r, 300))))
        notes += rs[:8]
        ex = sorted({e for cid in u["absorbs"] for e in (cands[cid].get("external") or []) if not e.startswith("env:")})
        if ex:
            notes.append("Externals (pin each in pins.json, never in the unit): " + ", ".join(trunc(e, 60) for e in ex[:40]))
        env = set(u.get("env", []))
        for cid in u["absorbs"]:
            for e in cands[cid].get("external") or []:
                m = re.match(r"env:\s*([A-Z][A-Z0-9_]+)", e)
                if m:
                    env.add(m.group(1))
        env = {env_alias.get(e, e) for e in env} - set(u.get("env_drop", []))
        env_by_unit[u["id"]] = set(env)
        if dropped.get(u["id"]):
            groups = defaultdict(list)
            for a_, d_ in dropped[u["id"]]:
                groups[d_].append(a_)
            items = ["%s (%s; needed by %s)" % (d_, backlog[d_]["class"], ", ".join(sorted(set(v_)))) for d_, v_ in sorted(groups.items())]
            notes.append("Dependencies deliberately not built (candidates in the backlog): " + "; ".join(items) + ". Build without them: take the optional path or omit the feature, never stub it to look working.")
        seam = u.get("split_seam") or split_seam(u)
        if seam:
            notes.append(seam)
        big = []
        for s_ in sources:
            for p_ in s_["paths"]:
                n_, f_ = loc_of(s_["repo"], p_)
                if (f_ == 1 and n_ >= 3000) or n_ >= 8000 or (f_ >= 60 and n_ >= 3000):
                    big.append("%s:%s (%d lines, %d file%s)" % (s_["repo"], p_, n_, f_, "" if f_ == 1 else "s"))
        if big:
            notes.append("Large sources, read only the symbols or files named in the source takes (grep for them); never read these whole and never port more than the unit needs: " + "; ".join(big[:8]) + ("; (+%d more)" % (len(big) - 8) if len(big) > 8 else "") + ".")
        notes = [fix_text(x) for x in amend(notes, u.get("notes_sub"), u.get("notes_add"))]
        eff = effort_of(u)
        entry = OrderedDict()
        entry["id"] = u["id"]
        entry["title"] = u["title"]
        entry["layer"] = u["layer"]
        entry["track"] = u["track"]
        entry["dest"] = u["dest"]
        entry["tier"] = u["tier"]
        entry["priority"] = priority_of(u)
        entry["effort"] = eff
        entry["summary"] = u["summary"]
        entry["sources"] = sources
        entry["deliverables"] = [fix_text(x) for x in amend(u.get("deliverables") or gen_deliverables(u), u.get("deliverables_sub"), u.get("deliverables_add"))]
        entry["acceptance"] = [post_acceptance(x, u["id"]) for x in amend(u.get("acceptance") or gen_acceptance(u), u.get("acceptance_sub"), u.get("acceptance_add"))]
        entry["depends_on"] = list(edges[n].keys())
        if env:
            entry["env"] = sorted(env)
        if notes:
            entry["notes"] = notes
        entry["cut"] = u["cut"]
        entry["kind"] = u["kind"]
        entry["weight"] = u["_weight"]
        entry["size_budget"] = {"src_lines": {"S": 600, "M": 1500, "L": 2500}[eff]}
        if seam:
            entry["split_seam"] = seam
        if u.get("also_writes"):
            entry["also_writes"] = u["also_writes"]
        entry["wave"] = depth[n]
        if ab:
            entry["absorbs"] = ab
        if u.get("needs"):
            entry["needs"] = u["needs"]
        if u.get("port_contract"):
            entry["port_contract"] = True
        if u.get("compose"):
            entry["compose"] = u["compose"]
        if u.get("extends"):
            entry["extends"] = u["extends"]
        if u.get("recipes"):
            entry["recipes"] = u["recipes"]
        plan_units.append(entry)

    # ---- env ownership: one owner per name inside one app composition (FRAMEWORK-SPEC 4.5, check C06)
    users = defaultdict(list)
    for uid_, names in env_by_unit.items():
        for nm in names:
            users[nm].append(uid_)
    env_table = OrderedDict()
    for nm in sorted(users):
        us = sorted(users[nm])
        owner = env_owners.get(nm)
        if owner is None:
            if len(us) > 1:
                src_problems.append("env %s is listed by %s but has no owner in unit_map env_owners" % (nm, ", ".join(us)))
                continue
            owner = us[0]
        owners = [owner] if isinstance(owner, str) else list(owner)
        for o in owners:
            if o not in by_id:
                src_problems.append("env_owners %s names unknown unit %s" % (nm, o))
        if len(owners) > 1 and len({by_id[o]["track"] for o in owners if o in by_id}) != len(owners):
            src_problems.append("env %s has several owners on the same track: %s" % (nm, owners))
        env_table[nm] = {"owners": owners, "users": [x for x in us if x not in owners]}
    by_plan = {e["id"]: e for e in plan_units}
    for uid_, names in env_by_unit.items():
        if not names:
            continue
        own = sorted(nm for nm in names if uid_ in env_table[nm]["owners"])
        use = sorted(nm for nm in names if uid_ not in env_table[nm]["owners"])
        txt = "Env ownership (docs/synthesis/ENV-OWNERS.json): owns %s" % (", ".join(own) if own else "nothing")
        if use:
            txt += "; declares uses_env for " + ", ".join("%s (owner %s)" % (nm, "/".join(env_table[nm]["owners"])) for nm in use)
        by_plan[uid_].setdefault("notes", []).append(txt + ".")

    if src_problems:
        print("SOURCE PROBLEMS (%d):" % len(src_problems))
        for p in src_problems[:80]:
            print(" -", p)
        sys.exit(2)

    # non-foundation units must have sources
    for e in plan_units:
        if e["layer"] not in ("foundation", "tooling", "process") and not e["sources"]:
            print("PROBLEM: %s has no sources" % e["id"])
            sys.exit(2)
        if e["layer"] in ("tooling", "process") and not e["sources"]:
            warnings.append("%s (%s) cites no sources" % (e["id"], e["layer"]))

    # ---- report
    tiers = defaultdict(int)
    layers = defaultdict(int)
    prios = defaultdict(int)
    for e in plan_units:
        tiers[e["tier"]] += 1
        layers[e["layer"]] += 1
        prios[e["priority"]] += 1
    maxdepth = max(depth.values())
    print("units=%d tiers=%s layers=%s prios=%s max_wave=%d" % (len(plan_units), dict(tiers), dict(layers), dict(prios), maxdepth))
    for w in warnings:
        print("warning:", w)
    for uid, lst in dropped.items():
        print("dropped dep: %s <- %s" % (uid, ", ".join("%s->%s" % x for x in lst)))
    if check_only:
        return

    # ---- write plan
    (ROOT / "BUILD-PLAN.json").write_text(json.dumps({"version": 1, "units": plan_units}, indent=1, ensure_ascii=False) + "\n")

    # coverage
    coverage = OrderedDict()
    for cid, c in cands.items():
        if cid in cand_unit:
            coverage[cid] = {"disposition": "unit", "unit": cand_unit[cid], "priority": c["priority"], "cluster": c["_cluster"]}
            if cid in split_units:
                coverage[cid]["split"] = split_units[cid]
        else:
            coverage[cid] = {"disposition": "backlog", "class": backlog[cid]["class"], "priority": c["priority"], "cluster": c["_cluster"]}
    (SYN / "COVERAGE.json").write_text(json.dumps({"version": 1, "candidates": coverage, "aliases": aliases}, indent=1) + "\n")
    (SYN / "LESSONS-LEDGER.json").write_text(json.dumps({"version": 1, "note": "class_hint is a heuristic; the unit builder confirms defect|design when writing module.json lessons.", "lessons": ledger}, indent=1, ensure_ascii=False) + "\n")
    (SYN / "ENV-OWNERS.json").write_text(json.dumps({"version": 1, "note": "One owning module per variable inside one app composition (an owner on another track, e.g. a Python unit, is a separate runtime). Users declare uses_env.", "env": env_table}, indent=1) + "\n")
    (SYN / "aliases.seed.json").write_text(json.dumps(aliases, indent=1, sort_keys=True) + "\n")
    (SYN / "EXTERNALS.json").write_text(json.dumps({k: externals[k] for k in sorted(externals)}, indent=1) + "\n")

    # backlog
    bl_rows = []
    for cid, b in backlog.items():
        c = cands[cid]
        bl_rows.append({"id": cid, "name": c["name"], "priority": c["priority"], "effort": c["effort"], "track": c["track"], "repos_with_it": repos_with(c), "class": b["class"], "reason": b["reason"],
                        "lessons": c.get("lessons", []), "risks": c.get("risks", []) or [], "cluster": c["_cluster"]})
    sv_rows = [{"id": k, "class": v["class"], "reason": v["reason"], **({"into": v["into"]} if v.get("into") else {})} for k, v in sorted(um.get("survey_backlog", {}).items())]
    (SYN / "BACKLOG.json").write_text(json.dumps({"version": 1, "items": bl_rows, "survey_items": sv_rows, "deferred": {k: v["deferred"] for k, v in meta.items()}, "gaps": {k: v["gaps"] for k, v in meta.items()}}, indent=1, ensure_ascii=False) + "\n")
    classes = OrderedDict([
        ("stack-decision", "Dropped by stack decision (Foundry has one answer per concern)"),
        ("needs-human-decision", "Needs a decision or an account only Nikhil can provide"),
        ("low-reuse", "Seen in at most two repos with no dependants; build in the app that needs it, backport on second use"),
        ("merged-duplicate", "Duplicate of an absorbed candidate; its sources are still read by the surviving unit"),
        ("p2-defer", "P2 or stretch capability no template needs yet"),
    ])
    lines = ["# Foundry backlog", "",
             "Generated by tools/derive_build_plan.py from tools/unit_map.json. Do not edit by hand.", "",
             "Every candidate from docs/synthesis/clusters that is not absorbed by a unit in BUILD-PLAN.json is listed here with a reason class. "
             "Promotion rule: when a second app needs an item, build it in the app, record it in PROGRESS.md, then `foundry backport <id>` (the build-in-app-then-backport protocol).", "",
             "Total backlog candidates: %d of %d. Absorbed into units: %d." % (len(bl_rows), len(cands), len(cands) - len(bl_rows)), ""]
    for cls, title in classes.items():
        rows = [r for r in bl_rows if r["class"] == cls]
        if not rows:
            continue
        lines += ["## %s (%d)" % (title, len(rows)), ""]
        for r in sorted(rows, key=lambda r: (r["priority"], r["id"])):
            lines.append("### %s  (%s, %s, %d repo%s)" % (r["id"], r["priority"], r["effort"], r["repos_with_it"], "" if r["repos_with_it"] == 1 else "s"))
            lines.append("")
            lines.append("%s. %s" % (r["name"], r["reason"]))
            if r["lessons"] or r["risks"]:
                lines.append("")
                for l in r["lessons"]:
                    lines.append("- Lesson: " + " ".join(str(l).split()))
                for k in r["risks"]:
                    lines.append("- Risk: " + " ".join(str(k).split()))
            lines.append("")
    if sv_rows:
        lines += ["## Strong survey modules that no cluster candidate absorbed (%d)" % len(sv_rows), "",
                  "Found by the plan critique (docs/synthesis/PLAN-CRITIQUE.md): survey modules with reuse >= 4 and maturity >= 3 that appear in no candidate's `absorbs` list and so would have been silently dropped. "
                  "Each has a recorded reason; entries marked `into` are read by the named unit as a source.", ""]
        for r in sv_rows:
            lines.append("- `%s` (%s%s): %s" % (r["id"], r["class"], ", into " + r["into"] if r.get("into") else "", r["reason"]))
        lines.append("")
    lines += ["## Cluster-deferred modules (verbatim from the cluster files)", ""]
    for cl, m in meta.items():
        if m["deferred"]:
            lines += ["### " + cl, ""]
            for d in m["deferred"]:
                lines.append("- %s: %s" % (d.get("module", "?"), " ".join(str(d.get("reason", "")).split())))
            lines.append("")
    lines += ["## Known capability gaps (verbatim from the cluster files)", ""]
    for cl, m in meta.items():
        if m["gaps"]:
            lines += ["### " + cl, ""]
            for g in m["gaps"]:
                lines.append("- " + " ".join(str(g).split()))
            lines.append("")
    (SYN / "BACKLOG.md").write_text("\n".join(lines) + "\n")

    # disposition per repo
    core_units = {u["id"] for u in units if u["cut"] == "core"}
    repo_paths = defaultdict(lambda: {"all": set(), "unit": set(), "core": set(), "cands_unit": set(), "cands_bl": set()})
    for cid, c in cands.items():
        for s in c.get("sources", []):
            repo = s["repo"]
            for p in s.get("paths", []):
                try:
                    pairs = expand_paths(repo, p)
                except KeyError:
                    continue
                for cp, _ in pairs:
                    repo_paths[repo]["all"].add(cp)
                    if cid in cand_unit:
                        repo_paths[repo]["unit"].add(cp)
                        if cand_unit[cid] in core_units:
                            repo_paths[repo]["core"].add(cp)
            if cid in cand_unit:
                repo_paths[repo]["cands_unit"].add(cid)
            else:
                repo_paths[repo]["cands_bl"].add(cid)
    # borrowed sources count as quarried
    for u in units:
        for cid in u.get("source_from", []):
            if cid in cands:
                for s in cands[cid].get("sources", []):
                    repo_paths[s["repo"]]["cands_unit"].add("ref:" + cid)
    dl = ["# Disposition per surveyed repo", "",
          "Generated by tools/derive_build_plan.py. 'Quarried' = at least one candidate whose sources include the repo is absorbed by a unit; "
          "'lessons only' = the repo appears only in backlog candidates (its lessons are in LESSONS-LEDGER.json). Source-path coverage counts distinct cited paths.", "",
          "| repo | cited paths | in a unit | in a core unit | core coverage | candidates quarried | candidates lessons-only | status |",
          "|---|---|---|---|---|---|---|---|"]
    tot_all = tot_core = 0
    for repo in sorted(repo_paths):
        r = repo_paths[repo]
        a, uu, cc = len(r["all"]), len(r["unit"]), len(r["core"])
        tot_all += a
        tot_core += cc
        q = len([x for x in r["cands_unit"] if not x.startswith("ref:")])
        lo = len(r["cands_bl"])
        status = "quarried" if q else ("reference-only (lessons and recipes)" if lo or r["cands_unit"] else "no candidates")
        dl.append("| %s | %d | %d | %d | %s | %d | %d | %s |" % (repo, a, uu, cc, ("%d%%" % round(100 * cc / a)) if a else "n/a", q, lo, status))
    dl += ["", "Overall: %d of %d cited source paths (%d%%) land in core units." % (tot_core, tot_all, round(100 * tot_core / max(tot_all, 1))), ""]
    (SYN / "DISPOSITION.md").write_text("\n".join(dl) + "\n")
    print("wrote BUILD-PLAN.json and ledgers; backlog=%d lessons=%d externals=%d" % (len(bl_rows), len(ledger), len(externals)))


if __name__ == "__main__":
    main()
