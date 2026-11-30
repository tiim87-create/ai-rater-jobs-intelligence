#!/usr/bin/env python3
"""Build geographic observations from weekly market data; missing is not zero."""
import json
from pathlib import Path
from collections import Counter
from market_segments import CORE
DATA = Path(__file__).resolve().parents[1] / "data"

def build(weekly):
    result = []
    for week in weekly["weeks"]:
        vendors = {}
        for name, row in week["vendors"].items():
            if row is None:
                vendors[name] = None
                continue
            joint = row.get("country_by_project_family")
            if joint is not None:
                total = Counter()
                for counts in joint.values():
                    total.update(counts)
                if dict(total) != (row.get("country_associations") or {}):
                    raise ValueError(f"Geography mismatch: {week['week']} {name}")
            vendors[name] = {
                "observed_at": row["observed_at"],
                "coverage": row.get("coverage"),
                "countries": row.get("country_associations"),
                "families": joint,
            }
        result.append({"week": week["week"], "date": week["friday"], "vendors": vendors})
    return {"schema_version": 1, "unit": "listing-country associations",
            "core_families": sorted(CORE), "weeks": result}

if __name__ == "__main__":
    target = DATA / "market_geography.json"
    tmp = target.with_suffix(".tmp")
    tmp.write_text(json.dumps(build(json.loads((DATA / "market_weekly.json").read_text())), indent=2, ensure_ascii=False)+"\n")
    tmp.replace(target)
