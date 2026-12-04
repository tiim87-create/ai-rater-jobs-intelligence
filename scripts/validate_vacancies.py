#!/usr/bin/env python3
"""Validate the unified vacancy feed before publication."""
import json
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "data"
jobs_doc = json.loads((DATA / "jobs.json").read_text(encoding="utf-8"))
summary_doc = json.loads((DATA / "summary.json").read_text(encoding="utf-8"))
history_doc = json.loads((DATA / "history.json").read_text(encoding="utf-8"))
jobs = jobs_doc.get("jobs")
sources = summary_doc.get("sources")
assert isinstance(jobs, list) and jobs, "Vacancy feed is empty"
assert isinstance(sources, dict) and sources, "Missing source diagnostics"
assert isinstance(history_doc.get("events"), list), "Invalid history"
ids = [j.get("id") for j in jobs]
assert all(isinstance(i, str) and i for i in ids), "Missing vacancy IDs"
assert len(ids) == len(set(ids)), "Duplicate vacancy IDs"
assert all(j.get("vendor") and j.get("title") and j.get("url") for j in jobs), "Incomplete vacancy"
assert set(sources) >= {"RWS", "Welo Data", "TELUS Digital", "Meridial"}, "Missing source status"
assert all(s.get("status") in ("ok", "stale", "warning") for s in sources.values()), "Fatal source error"
assert sources["TELUS Digital"]["status"] != "stale" or any(j["vendor"] == "TELUS Digital" for j in jobs), "Stale TELUS without retained records"
print(json.dumps({"validation": "ok", "total_jobs": len(jobs), "sources": {k:v["status"] for k,v in sources.items()}}))

# Cross-file publication invariants.
from collections import Counter
from datetime import datetime, timezone
from urllib.parse import urlparse
vendors = {"RWS", "Welo Data", "TELUS Digital", "Meridial", "OneForma"}
assert vendors <= set(sources), "Missing vendor diagnostics"
assert all(j.get("status") in {"active", "archived", "needs_recheck"} for j in jobs), "Unknown lifecycle status"
active = [j for j in jobs if j["status"] == "active"]
counts = Counter(j["vendor"] for j in active)
assert set(counts) <= vendors, "Unexpected active vendor"
keys = [(j["vendor"], j["url"]) for j in active]
assert len(keys) == len(set(keys)), "Duplicate active URLs"
for j in active:
    u = urlparse(j["url"])
    assert u.scheme == "https" and u.netloc, f"Invalid URL: {j['id']}"
    codes = j.get("countries")
    assert isinstance(codes, list) and len(codes) == len(set(codes)), f"Invalid geography: {j['id']}"
    assert all(isinstance(c, str) and len(c) == 2 and c.isalpha() and c.isupper() for c in codes), f"Invalid country code: {j['id']}"
    assert j.get("geography_status") in {"mapped", "global", "unmapped"}, f"Unknown geography: {j['id']}"
    assert bool(codes) == (j["geography_status"] == "mapped"), f"Geography mismatch: {j['id']}"
for vendor in sorted(vendors):
    source = sources[vendor]
    assert source.get("count") == counts[vendor], f"{vendor}: summary count mismatch"
    stamp = datetime.fromisoformat(source["last_successful_at"])
    assert stamp.tzinfo is not None, f"{vendor}: timestamp lacks timezone"
    age = (datetime.now(timezone.utc) - stamp).total_seconds() / 86400
    limit = 8 if vendor == "TELUS Digital" else 3
    if age > limit or source["status"] != "ok":
        print(f"FRESHNESS WARNING: {vendor}, age={age:.2f} days, status={source['status']}")
    assert age >= -0.25, f"{vendor}: future timestamp"
    print(f"INTEGRITY PASS: {vendor}: {counts[vendor]} active")
telus = json.loads((DATA / "telus_manual_latest.json").read_text(encoding="utf-8"))
if telus["date"] == sources["TELUS Digital"].get("snapshot_date"):
    assert telus["reported_total"] == len(telus["jobs"]) == counts["TELUS Digital"], "TELUS snapshot count mismatch"
    expected = {(r["fields"][3], r["url"]) for r in telus["jobs"]}
    actual = {(j["source_id"], j["url"]) for j in active if j["vendor"] == "TELUS Digital"}
    assert expected == actual, "TELUS snapshot identity mismatch"
print("MATRIX DATA INTEGRITY PASS")
