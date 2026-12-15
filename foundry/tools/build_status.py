#!/usr/bin/env python3
"""Build ledger for Foundry units.

Usage:
  python3 tools/build_status.py                 summary by tier/wave and the ready set
  python3 tools/build_status.py --ready         ready unit ids, one per line
  python3 tools/build_status.py --lanes N [--tier A|B|C] [--per P]
                                                split the ready set into workflow arg groups
                                                (JSON list of {units:[...]}) balanced by weight;
                                                --per P caps units per group
  python3 tools/build_status.py --unit <id>     show the verdict and report for one unit
  python3 tools/build_status.py --args a,b,c [--skip-build]
                                                print the Workflow args JSON for those units
                                                ({units, plan:{id:{...}}}); the script has no filesystem access.
                                                --skip-build adds {skipBuild, reports} so units that already have a
                                                builder report go straight to verify/fix (fresh-container resume)

State lives in docs/build/verdicts/<unit>.json (written by the last verifier of the
unit, field "verdict": "pass" | "fail") and docs/build/reports/<unit>.json (builder).
A unit is DONE when its latest verdict is "pass". A unit is READY when it is not done
and every dependency is done.
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = {"S": 1, "M": 2, "L": 3}


def load(p):
    with open(p) as f:
        return json.load(f)


def state():
    plan = load(os.path.join(ROOT, "BUILD-PLAN.json"))
    units = {u["id"]: u for u in plan["units"]}
    done, failed = {}, {}
    vd = os.path.join(ROOT, "docs", "build", "verdicts")
    if os.path.isdir(vd):
        for fn in os.listdir(vd):
            if fn.endswith(".json"):
                try:
                    v = load(os.path.join(vd, fn))
                except Exception:
                    continue
                uid = fn[:-5]
                (done if v.get("verdict") == "pass" else failed)[uid] = v
    return units, done, failed


def main():
    args = sys.argv[1:]
    units, done, failed = state()
    ready = [
        u["id"]
        for u in units.values()
        if u["id"] not in done and all(d in done for d in u.get("depends_on", []))
    ]
    tier = args[args.index("--tier") + 1] if "--tier" in args else None
    if tier:
        ready = [r for r in ready if units[r]["tier"] == tier]
    ready.sort(key=lambda r: (units[r]["wave"], r))
    if "--unit" in args:
        uid = args[args.index("--unit") + 1]
        for sub in ("verdicts", "reports"):
            p = os.path.join(ROOT, "docs", "build", sub, f"{uid}.json")
            print(f"--- {sub}/{uid}.json")
            print(open(p).read() if os.path.exists(p) else "(none)")
        return 0
    if "--args" in args:
        ids = args[args.index("--args") + 1].split(",")
        keep = ("id", "title", "layer", "kind", "track", "tier", "wave", "effort", "dest", "also_writes")
        plan = {i: {k: units[i].get(k) for k in keep} for i in ids}
        out = {"units": ids, "plan": plan}
        if "--skip-build" in args:
            # resume path: units whose builder already wrote a report keep it, the builder is not re-run
            reps = {}
            for i in ids:
                rp = os.path.join(ROOT, "docs", "build", "reports", f"{i}.json")
                if os.path.exists(rp):
                    reps[i] = load(rp)
            out["skipBuild"] = sorted(reps)
            out["reports"] = reps
        print(json.dumps(out, separators=(",", ":")))
        return 0
    if "--ready" in args:
        print("\n".join(ready))
        return 0
    if "--lanes" in args:
        n = int(args[args.index("--lanes") + 1])
        per = int(args[args.index("--per") + 1]) if "--per" in args else 99
        groups = [[] for _ in range(n)]
        load_ = [0] * n
        for r in sorted(ready, key=lambda r: -W[units[r]["effort"]]):
            cands = [i for i in range(n) if len(groups[i]) < per]
            if not cands:
                break
            i = min(cands, key=lambda i: load_[i])
            groups[i].append(r)
            load_[i] += W[units[r]["effort"]]
        out = [{"units": g} for g in groups if g]
        print(json.dumps(out))
        return 0
    total = len(units)
    print(f"units={total} done={len(done)} failed-verdict={len(failed)} ready={len(ready)}")
    for t in "ABC":
        ids = [u for u in units.values() if u["tier"] == t]
        d = sum(1 for u in ids if u["id"] in done)
        print(f"  tier {t}: {d}/{len(ids)} done")
    if failed:
        print("failed verdicts:", ", ".join(sorted(failed)))
    print("ready:", ", ".join(f"{r}[{units[r]['effort']}]" for r in ready) or "(none)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
