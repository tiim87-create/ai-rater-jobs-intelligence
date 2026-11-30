#!/usr/bin/env python3
"""Build geographic observations from weekly market data; missing is not zero."""
import json
from pathlib import Path
from collections import Counter
from market_segments import CORE
from argi_regions import region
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
            listings = row.get("geographic_listings")
            regional = None
            statuses = None
            if listings is not None:
                regional = {}
                statuses = {}
                seen = set()
                for listing in listings:
                    if listing["id"] in seen:
                        raise ValueError("Duplicate geographic listing ID")
                    seen.add(listing["id"])
                    family = listing["family"]
                    codes = set(listing["countries"])
                    regional.setdefault(family, Counter()).update({region(c) for c in codes})
                    raw_status = listing.get("geography_status")
                    status = str(raw_status) if raw_status is not None else "missing_status"
                    bucket = statuses.setdefault(family, {"mapped": 0, "no_country": 0, "raw_statuses": Counter()})
                    bucket["mapped" if codes else "no_country"] += 1
                    bucket["raw_statuses"][status] += 1
                    if not codes:
                        bucket.setdefault("no_country_statuses", Counter())[status] += 1
            vendors[name] = {
                "observed_at": row["observed_at"],
                "coverage": row.get("coverage"),
                "countries": row.get("country_associations"),
                "families": joint,
                "regions_by_family": regional,
                "geographic_status_by_family": statuses,
            }
        result.append({"week": week["week"], "date": week["friday"], "vendors": vendors})
    return {"schema_version": 1, "unit": "listing-country associations",
            "core_families": sorted(CORE), "weeks": result}

if __name__ == "__main__":
    target = DATA / "market_geography.json"
    tmp = target.with_suffix(".tmp")
    tmp.write_text(json.dumps(build(json.loads((DATA / "market_weekly.json").read_text())), indent=2, ensure_ascii=False)+"\n")
    tmp.replace(target)
