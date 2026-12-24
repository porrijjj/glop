"""Keep every review readable. The latest one of a step is in its report. The earlier ones are in reviews.json beside the asset, each with what it was about.

No status depends on this file.
"""
import json
from pathlib import Path

import activity
from disk import alone, utc, write
from status import handed_in, key, listed_as, read_json, shape


def read(asset_file):
    file = Path(asset_file).with_name("reviews.json")
    if not file.is_file():
        return []
    doc = read_json(file)
    shape("reviews", doc)
    return doc["reviews"]


def about(asset, step, revision, log):
    """The report of a step with the files it is about, the way reviews.json keeps it. `revision` is the one the step has now.

    While it is the one that was reviewed, every file still is what the reviewer saw. Later that is only true for the steps that have the files they had then, as the log says.
    """
    report, own = step["report"], activity.asset_files(asset)
    then = activity.files_at(log, utc(report["review"]["at"])) if "review" in report else {}
    same = lambda s: report["revision"] == revision or then.get(key(s)) == own.get(key(s))  # noqa: E731
    mine, known = {listed_as(f) for f in handed_in(step)}, {listed_as(f): f for s in asset["steps"] if same(s) for f in handed_in(s)}
    named = dict.fromkeys(f["against"] for r in report["results"] for f in r.get("evidence", []) if "against" in f and f["against"] not in mine | {e["path"] for e in r["evidence"]})
    rows = {**({k: step[k] for k in ("files", "attachments") if k in step} if same(step) else {}), "references": [known[p] for p in named if p in known]}
    return {"step": key(step), **{k: v for k, v in rows.items() if v}, "report": report}


def put_away(asset_file, asset, step, revision):
    """Move the review of a step to the earlier ones, before new files or another review take its place. The asset itself is saved by whoever calls this."""
    report = step.pop("report", {})
    if "review" not in report:
        return
    with alone(asset_file):
        rows, new = read(asset_file), about(asset, {**step, "report": report}, revision, activity.read(Path(asset_file).parent))
        if new not in rows:  # it is, when the asset could not be saved after it
            doc = {"format": 1, "reviews": [*rows, new]}
            shape("reviews", doc)
            write(Path(asset_file).with_name("reviews.json"), json.dumps(doc, indent=2, ensure_ascii=False) + "\n")
