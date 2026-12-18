#!/usr/bin/env python3
"""Regenerate the plan-derived tables in FRAMEWORK-SPEC.md and check its headline numbers.

  python3 tools/render_spec_tables.py            print the headline measures (the numbers section 0 must state)
  python3 tools/render_spec_tables.py --write    rewrite Appendix A (the unit table) in FRAMEWORK-SPEC.md in place
  python3 tools/render_spec_tables.py --check    exit 1 when the spec disagrees with BUILD-PLAN.json

The kit test `spec-plan-consistency` (kit-conformance) performs the same --check as part of node --test tests/kit.
"""
import collections
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SPEC = ROOT / "FRAMEWORK-SPEC.md"
PLAN = ROOT / "BUILD-PLAN.json"


def measures(units):
    by = {u["id"]: u for u in units}
    mods = [u for u in units if u["dest"].startswith("modules/")]
    cnt = lambda f, xs: collections.Counter(f(u) for u in xs)

    def chain(tier):
        memo = {}

        def d(n):
            if n in memo:
                return memo[n]
            deps = [x for x in by[n]["depends_on"] if by[x]["tier"] == tier]
            memo[n] = 1 + max([d(x) for x in deps] or [0])
            return memo[n]

        return max(d(u["id"]) for u in units if u["tier"] == tier)

    m = {
        "units": len(units),
        "modules": len(mods),
        "module_layers": cnt(lambda u: u["layer"], mods),
        "layers": cnt(lambda u: u["layer"], units),
        "tracks": cnt(lambda u: u["track"], units),
        "tiers": cnt(lambda u: u["tier"], units),
        "cut": cnt(lambda u: u["cut"], units),
        "priority": cnt(lambda u: u["priority"], units),
        "effort": cnt(lambda u: u["effort"], units),
        "max_wave": max(u["wave"] for u in units),
        "weight_total": round(sum(u["weight"] for u in units), 1),
        "weight_above_2": sum(1 for u in units if u["weight"] > 2.0),
        "weight_at_4": sum(1 for u in units if u["weight"] >= 4.0),
        "tooling_outside_modules": sum(1 for u in units if u["layer"] == "tooling" and not u["dest"].startswith("modules/")),
        "tooling_modules": sum(1 for u in units if u["layer"] == "tooling" and u["dest"].startswith("modules/")),
        "tier_chain": {t: chain(t) for t in "ABC"},
        "tier_waves": {t: (min(u["wave"] for u in units if u["tier"] == t), max(u["wave"] for u in units if u["tier"] == t)) for t in "ABC"},
        "saas_compose": len(by["tpl-saas-dashboard"].get("compose", [])),
    }
    return m


def fmt(c, order=None):
    items = sorted(c.items(), key=lambda kv: (-kv[1], kv[0]))
    return ", ".join("%s %d" % (k, v) for k, v in items)


def appendix(units):
    lines = ["| id | layer | track | tier | cut | effort | pri | wave | destination | also writes |", "|---|---|---|---|---|---|---|---|---|---|"]
    for u in units:
        aw = ", ".join("`%s`" % x for x in u.get("also_writes", [])) or ""
        lines.append("| `%s` | %s | %s | %s | %s | %s | %s | %d | `%s` | %s |" % (u["id"], u["layer"], u["track"], u["tier"], u["cut"], u["effort"], u["priority"], u["wave"], u["dest"], aw))
    return "\n".join(lines)


def main():
    units = json.loads(PLAN.read_text())["units"]
    m = measures(units)
    text = SPEC.read_text()
    if "--write" in sys.argv:
        head = "## Appendix A: the %d units" % len(units)
        new = re.sub(r"## Appendix A: the \d+ units", head, text)
        start = new.index("| id | layer | track | tier | cut | effort | pri | wave | destination")
        end = new.index("\n\n---", start)
        new = new[:start] + appendix(units) + new[end:]
        SPEC.write_text(new)
        print("rewrote Appendix A with %d rows" % len(units))
        return
    if "--check" in sys.argv:
        problems = []
        need = [
            ("units in header", "(%d units)" % m["units"]),
            ("tier counts", "%d: Tier A %d, Tier B %d, Tier C %d" % (m["units"], m["tiers"]["A"], m["tiers"]["B"], m["tiers"]["C"])),
            ("module count", "%d units under `modules/`" % m["modules"]),
            ("cut", "core %d, stretch %d" % (m["cut"]["core"], m["cut"]["stretch"])),
            ("priority", "P0 %d, P1 %d, P2 %d" % (m["priority"]["P0"], m["priority"]["P1"], m["priority"]["P2"])),
            ("effort", "S %d, M %d, L %d" % (m["effort"]["S"], m["effort"]["M"], m["effort"]["L"])),
            ("waves", "waves 0 to %d" % m["max_wave"]),
            ("appendix title", "## Appendix A: the %d units" % m["units"]),
            ("weights", "total raw weight is %s across %d units" % (m["weight_total"], m["units"])),
            ("saas compose", "Composes (%d units)" % m["saas_compose"]),
        ]
        for what, s in need:
            if s not in text:
                problems.append("spec does not state %s: expected the text %r" % (what, s))
        ids_in_spec = set(re.findall(r"^\| `([a-z0-9-]+)` \| (?:tooling|foundation|platform|ui|design|process|vertical|template) \|", text, re.M))
        ids_in_plan = {u["id"] for u in units}
        if ids_in_spec != ids_in_plan:
            problems.append("Appendix A ids differ from the plan: missing %s, extra %s" % (sorted(ids_in_plan - ids_in_spec), sorted(ids_in_spec - ids_in_plan)))
        for p in problems:
            print("-", p)
        print("spec-plan-consistency: %d problem(s)" % len(problems))
        sys.exit(1 if problems else 0)
    for k, v in m.items():
        print("%-26s %s" % (k, dict(v) if isinstance(v, collections.Counter) else v))


if __name__ == "__main__":
    main()
