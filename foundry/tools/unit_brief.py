#!/usr/bin/env python3
"""Bootstrap brief generator for Foundry build units.

Usage:
  python3 tools/unit_brief.py <unit-id>            write docs/build/briefs/<unit-id>.md, print its path and size
  python3 tools/unit_brief.py <unit-id> --stdout   print the brief instead of writing it

The brief gathers, for one unit of BUILD-PLAN.json: the unit record, the
dependencies and where they live, the absorbed candidate records from the cluster
files (interface sketches, lessons, risks, verification items), the ledger lessons
mapped to the unit, the env ownership rows, and every cited source path with its
size, so a builder can see at a glance what to read and what to skip.

This is a bootstrap tool owned by the integrator. `foundry brief` replaces it once
foundry-cli-core exists; the output shape is the same.
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HOME = os.path.dirname(os.path.dirname(ROOT))  # /home/user
SYN = os.path.join(ROOT, "docs", "synthesis")


def load(p):
    with open(p) as f:
        return json.load(f)


def src_dir(repo):
    return os.path.join(HOME, repo.lower())


def size_of(repo, rel):
    base = src_dir(repo)
    # annotations such as file.ts(symbol, ...) are cleaned
    rel = rel.split("(")[0].strip()
    p = os.path.join(base, rel)
    if os.path.isfile(p):
        try:
            with open(p, "rb") as f:
                n = sum(1 for _ in f)
            return f"{n} lines"
        except OSError:
            return "unreadable"
    if os.path.isdir(p):
        files = lines = 0
        for dp, dn, fn in os.walk(p):
            dn[:] = [d for d in dn if d not in (".git", "node_modules", ".next", "dist")]
            for x in fn:
                files += 1
                try:
                    with open(os.path.join(dp, x), "rb") as f:
                        lines += sum(1 for _ in f)
                except OSError:
                    pass
            if files > 3000:
                break
        return f"dir, {files} files, {lines} lines"
    if any(ch in rel for ch in "*?["):
        return "glob"
    return "MISSING"


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        return 2
    uid = sys.argv[1]
    to_stdout = "--stdout" in sys.argv
    plan = load(os.path.join(ROOT, "BUILD-PLAN.json"))
    units = {u["id"]: u for u in plan["units"]}
    if uid not in units:
        print(f"unknown unit {uid}", file=sys.stderr)
        return 2
    u = units[uid]
    umap = {x["id"]: x for x in load(os.path.join(ROOT, "tools", "unit_map.json"))["units"]}
    absorbs = umap.get(uid, {}).get("absorbs", [])
    cand = {}
    cdir = os.path.join(SYN, "clusters")
    for fn in sorted(os.listdir(cdir)):
        if fn.endswith(".json"):
            for c in load(os.path.join(cdir, fn)).get("candidates", []):
                cand[c["id"]] = c
    ledger = load(os.path.join(SYN, "LESSONS-LEDGER.json"))["lessons"]
    envs = load(os.path.join(SYN, "ENV-OWNERS.json"))["env"]

    out = []
    w = out.append
    w(f"# Brief: {uid}\n")
    w(f"{u['title']}\n")
    w("| field | value |\n|---|---|")
    for k in ("layer", "kind", "track", "tier", "wave", "cut", "priority", "effort", "weight", "dest"):
        w(f"| {k} | {u.get(k)} |")
    w(f"| size_budget | {json.dumps(u.get('size_budget'))} |")
    w(f"| also_writes | {json.dumps(u.get('also_writes', []))} |")
    w(f"\nSummary: {u['summary']}\n")

    w("## Dependencies (must already be built; read their AGENT.md or README, import only through exports)\n")
    for d in u.get("depends_on", []):
        du = units.get(d)
        w(f"- `{d}` -> `{du['dest'] if du else '?'}` ({du['layer'] if du else '?'}/{du['kind'] if du else '?'})")
    if not u.get("depends_on"):
        w("- none")

    w("\n## Deliverables\n")
    for x in u.get("deliverables", []):
        w(f"- {x}")
    w("\n## Acceptance (every item must be demonstrably true; run the commands)\n")
    for x in u.get("acceptance", []):
        w(f"- {x}")
    w("\n## Notes\n")
    for x in u.get("notes", []):
        w(f"- {x}")

    w("\n## Sources (read-only repositories under /home/user/<repo>; read at the seam, not whole)\n")
    for s in u.get("sources", []):
        w(f"- **{s['repo']}** ({s.get('role', '?')}): {s.get('take', '')}")
        for p in s.get("paths", []):
            w(f"  - `/home/user/{s['repo'].lower()}/{p}`  [{size_of(s['repo'], p)}]")

    w(f"\n## Absorbed candidates ({len(absorbs)})\n")
    for cid in absorbs:
        c = cand.get(cid)
        if not c:
            w(f"### {cid}\n(not found in cluster files)\n")
            continue
        w(f"### {cid}: {c.get('name')}  [{c.get('priority')}/{c.get('effort')}]\n")
        w(f"{c.get('summary', '')}\n")
        for key in ("best_of_breed_reason", "interface", "generalization", "verification", "risks", "lessons"):
            v = c.get(key)
            if not v:
                continue
            w(f"**{key}**:")
            if isinstance(v, list):
                for it in v:
                    w(f"- {it if isinstance(it, str) else json.dumps(it)}")
            else:
                w(str(v) if isinstance(v, str) else json.dumps(v, indent=1))
            w("")
        if c.get("external"):
            w(f"**external**: {json.dumps(c['external'])}\n")

    mine = [l for l in ledger if l.get("target") == uid]
    w(f"\n## Ledger lessons mapped to this unit ({len(mine)})\n")
    w("Every lesson below must end up as: a test whose title cites its invariant id (defect), a mutation probe (security severity), or a mapped place (design: AGENT.md gotcha, recipe or backlog entry). `class_hint` is a heuristic; you decide.\n")
    for l in mine:
        w(f"- {l['id']} [{l.get('class_hint')}] ({l.get('candidate')}): {l['text']}")

    own = {k: v for k, v in envs.items() if uid in v.get("owners", [])}
    use = {k: v for k, v in envs.items() if uid in v.get("users", [])}
    w("\n## Environment variables\n")
    w(f"Owned by this unit: {', '.join(sorted(own)) or 'none'}")
    w(f"Used (declare `uses_env`, do not own): {', '.join(sorted(use)) or 'none'}")
    if u.get("env"):
        w(f"Names the sources read (plan): {json.dumps(u['env'])}")

    text = "\n".join(out) + "\n"
    if to_stdout:
        sys.stdout.write(text)
        return 0
    d = os.path.join(ROOT, "docs", "build", "briefs")
    os.makedirs(d, exist_ok=True)
    p = os.path.join(d, f"{uid}.md")
    with open(p, "w") as f:
        f.write(text)
    print(f"{os.path.relpath(p, ROOT)}  ({len(text)} bytes, {text.count(chr(10))} lines)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
