#!/usr/bin/env python3
"""Validate foundry/BUILD-PLAN.json.

Checks: required keys and enums, unique ids and dest paths, depends_on references and cycles,
tier ordering (a unit may only depend on units of the same or an earlier tier), and that every
source path exists in the surveyed repo (a trailing /** or /* is accepted for directories).

Run:  python3 foundry/tools/check_build_plan.py [path/to/BUILD-PLAN.json]
Exit code 0 = valid, 1 = problems found (listed on stdout).
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PLAN = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "BUILD-PLAN.json"
REPO_ROOT = Path("/home/user")
REPO_ALIASES = {"oc": "nikhil-furtado/oc"}

LAYERS = {"foundation", "platform", "ui", "design", "process", "vertical", "template", "tooling"}
TRACKS = {"ts-next", "python", "static", "cross", "flutter", "electron", "node"}
TIERS = {"A": 0, "B": 1, "C": 2}
PRIOS = {"P0", "P1", "P2"}
EFFORTS = {"S", "M", "L"}
REQUIRED = ["id", "title", "layer", "track", "dest", "tier", "priority", "effort", "summary", "sources",
            "deliverables", "acceptance", "depends_on"]


def source_exists(repo, rel):
    base = REPO_ROOT / REPO_ALIASES.get(repo, repo)
    rel = rel.rstrip("/")
    for suffix in ("/**", "/*"):
        if rel.endswith(suffix):
            rel = rel[: -len(suffix)]
    return (base / rel).exists() if rel else base.exists()


def main():
    problems = []
    plan = json.loads(PLAN.read_text())
    units = plan.get("units", [])
    ids = {}
    dests = {}
    for i, u in enumerate(units):
        tag = u.get("id", f"#{i}")
        for k in REQUIRED:
            if k not in u:
                problems.append(f"{tag}: missing key {k}")
        if u.get("id") in ids:
            problems.append(f"{tag}: duplicate id")
        ids[u.get("id")] = u
        if u.get("dest") in dests:
            problems.append(f"{tag}: dest {u.get('dest')} also used by {dests[u.get('dest')]}")
        dests[u.get("dest")] = tag
        if u.get("layer") not in LAYERS:
            problems.append(f"{tag}: bad layer {u.get('layer')}")
        if u.get("track") not in TRACKS:
            problems.append(f"{tag}: bad track {u.get('track')}")
        if u.get("tier") not in TIERS:
            problems.append(f"{tag}: bad tier {u.get('tier')}")
        if u.get("priority") not in PRIOS:
            problems.append(f"{tag}: bad priority {u.get('priority')}")
        if u.get("effort") not in EFFORTS:
            problems.append(f"{tag}: bad effort {u.get('effort')}")
        if not u.get("acceptance"):
            problems.append(f"{tag}: no acceptance checks")
        for s in u.get("sources", []):
            repo = s.get("repo")
            if not (REPO_ROOT / REPO_ALIASES.get(repo, repo)).exists():
                problems.append(f"{tag}: unknown source repo {repo}")
                continue
            for p in s.get("paths", []):
                if not source_exists(repo, p):
                    problems.append(f"{tag}: source path not found {repo}:{p}")
        if u.get("layer") not in ("foundation", "tooling", "process") and not u.get("sources"):
            problems.append(f"{tag}: non-foundation unit has no sources")

    for u in units:
        for d in u.get("depends_on", []):
            if d not in ids:
                problems.append(f"{u['id']}: depends_on unknown unit {d}")
            elif TIERS.get(ids[d].get("tier"), 9) > TIERS.get(u.get("tier"), 9):
                problems.append(f"{u['id']} (tier {u['tier']}) depends on later-tier unit {d} (tier {ids[d]['tier']})")

    # cycle detection
    state = {}

    def visit(n, trail):
        if state.get(n) == 2:
            return
        if state.get(n) == 1:
            problems.append("dependency cycle: " + " -> ".join(trail + [n]))
            return
        state[n] = 1
        for d in ids.get(n, {}).get("depends_on", []):
            if d in ids:
                visit(d, trail + [n])
        state[n] = 2

    for n in ids:
        visit(n, [])

    by_tier = {}
    for u in units:
        by_tier[u.get("tier")] = by_tier.get(u.get("tier"), 0) + 1
    print(f"units={len(units)} by_tier={by_tier} problems={len(problems)}")
    for p in problems:
        print(" -", p)
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
