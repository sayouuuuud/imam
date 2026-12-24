"""Check the scope of an imam SEO run. Offline, Python 3.10+, no packages."""
import argparse
import json
import sys
from collections import Counter
from pathlib import Path
from uuid import UUID

KINDS = {"articles", "books", "lessons", "media", "sermons"}
STATES = {"pending", "review", "blocked", "verified", "withdrawn"}
CHECKS = {"source", "url", "html", "schema", "links", "assets", "sitemap"}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def index(rows):
    out = {}
    for row in rows:
        key = (row["kind"], row["id"])
        require(key[0] in KINDS and str(UUID(key[1])) == key[1], f"Invalid key {key}")
        require(key not in out, f"Duplicate {key}")
        out[key] = row
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("summary", type=Path, help="aggregate audit JSON array from the same run")
    parser.add_argument("inventory", type=Path, help="private per-row JSON array")
    actions = parser.add_mutually_exclusive_group(required=True)
    actions.add_argument("--init", type=Path, help="create a new JSON ledger without overwriting")
    actions.add_argument("--check", type=Path, help="validate the ledger and report outstanding work")
    args = parser.parse_args()
    summary = read(args.summary)
    inventory = index(read(args.inventory))
    require(len(summary) == len(KINDS) and {s["kind"] for s in summary} == KINDS,
            "Expected one summary for each of the five kinds. Investigate any missing kind.")
    for s in summary:
        kind = s["kind"]
        rows = [r for k, r in inventory.items() if k[0] == kind]
        require(len(rows) == s["published"], f"{kind}: wrong inventory size")
        require(sum(not r["flags"] for r in rows) == s["clear_initial"], f"{kind}: clear count mismatch")
        hits = Counter()
        for r in rows:
            flags = r["flags"]
            require(isinstance(flags, list) and len(flags) == len(set(flags)), f"{kind}: invalid flags")
            hits.update(flags)
        require(dict(hits) == (s["findings"] or {}), f"{kind}: flags drifted, refresh snapshot")
    if args.init:
        template = [dict(kind=k[0], id=k[1], state="pending", resolutions={}, checks={}, evidence="")
                    for k in inventory]
        with args.init.open("x", encoding="utf-8") as f:
            json.dump(template, f, ensure_ascii=False, indent=2)
            f.write("\n")
        print(f"Initialized {len(template)} pending. No page verified yet.")
        return 0
    ledger = index(read(args.check))
    require(ledger.keys() == inventory.keys(), "Ledger keys differ from the frozen inventory")
    states = Counter()
    urls = set()
    for key, row in ledger.items():
        state = row["state"]
        require(state in STATES, f"{key}: invalid state")
        states[state] += 1
        if state != "pending":
            require(isinstance(row["evidence"], str) and row["evidence"].strip(), f"{key}: no evidence")
        if state in ("blocked", "review", "withdrawn"):
            require(str(row.get("reason") or "").strip(), f"{key}: no reason")
        if state == "withdrawn":
            require(row["checks"].get("withdrawal") is True, f"{key}: check withdrawal")
        if state == "verified":
            for flag in inventory[key]["flags"]:
                note = row["resolutions"].get(flag)
                require(isinstance(note, str) and note.strip(), f"{key}: unresolved {flag}")
            require(all(row["checks"].get(c) is True for c in CHECKS), f"{key}: missing checks")
            path = row.get("path", "")
            require(path.startswith("/") and not path.startswith("//") and not any(c in path for c in "?#")
                    and path not in urls, f"{key}: missing, invalid or duplicate path")
            urls.add(path)
    print(json.dumps({"total": len(ledger), "states": states}, sort_keys=True))
    return int(bool(states["pending"] + states["review"] + states["blocked"]))


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (ValueError, KeyError, TypeError, OSError, AttributeError) as exc:
        print(f"Invalid run: {exc}", file=sys.stderr)
        sys.exit(2)
