"""Read, add and answer the comments people leave on an asset's files. They are saved in comments.json beside the asset.

Comments never change a step's status. Only a review does.
"""
import json
import re
from contextlib import contextmanager
from pathlib import Path
from uuid import uuid4

from disk import alone, when, write
from status import Invalid, key, read_json, shape, unique

ANSWERS = ("reply", "resolve", "reopen")
OPENING = re.compile("{")


def read(asset_file):
    file = Path(asset_file).with_name("comments.json")
    if not file.is_file():
        return []
    doc = read_json(file)
    confirm(doc)
    return doc["comments"]


def confirm(doc):
    shape("comments", doc)
    found = unique(doc["comments"], "comment")
    if found:
        raise Invalid("\n".join(found))


def save(asset_file, rows):
    doc = {"format": 1, "comments": rows}
    confirm(doc)
    write(Path(asset_file).with_name("comments.json"), json.dumps(doc, indent=2, ensure_ascii=False) + "\n")


@contextmanager
def changing(asset_file):
    """The comments, while nobody else can change them. It holds the asset's own file, so nothing extra is left beside it."""
    if not Path(asset_file).is_file():
        raise Invalid(f"Asset file not found: {asset_file}")
    with alone(asset_file):
        yield read(asset_file)


def pasted(text):
    """What was copied from the dashboard, as (type, ID, comments and answers) for each asset and task. Words around it may hold brackets too.

    The dashboard copies {"asset": "AREA.ASSET", "comments": [...]} for each asset, and {"task": "TASK", ...} for each task.
    """
    out, at, reader = [], 0, json.JSONDecoder()
    while start := OPENING.search(text, at):
        at = start.end()
        try:
            found, stop = reader.raw_decode(text, start.start())
        except ValueError:
            continue
        type = next((t for t in ("asset", "task") if isinstance(found.get(t), str)), None)
        rows = found.get("comments")
        if type and rows and isinstance(rows, list) and all(isinstance(r, dict) and isinstance(r.get("id"), str) for r in rows):
            out.append((type, found[type], rows))
            at = stop
    if not out:
        raise Invalid("No comments found in pasted text")
    return out


def new_id(at):
    """When a comment was written and something no other one has, so a folder of them is in order."""
    return f"{re.sub(r'[-:Z]', '', at).replace('T', '-')}-{uuid4().hex[:8]}"


def said(by, text, at=None, status=None):
    return {"at": at or when(), "by": by, "text": text, **({"status": status} if status else {})}


def apply(comment, what, words):
    """Add an answer. When it would change nothing, such as resolving twice, its words are kept as a reply."""
    replies = comment.get("replies", [])
    if what == "resolve" and "resolved" not in comment:
        comment["resolved"] = words
        return
    if what == "reopen" and "resolved" in comment:
        replies.append(comment.pop("resolved"))
    comment["replies"] = [*replies, words]


def add(asset_file, new, by):
    """Save pasted comments and answers. Return both, without the ones that were already there."""
    with changing(asset_file) as rows:
        added, answered = merge(rows, read_json(asset_file), new, by)
        if added or answered:
            save(asset_file, rows + added)
    return added, answered


def merge(rows, asset, new, by):
    """Put new answers on the comments they answer. Return the new comments and answers."""
    shape("asset", asset)
    new = [{"by": by, **r} for r in new]
    shape("comments", {"format": 1, "comments": [r for r in new if "answer" not in r]})
    known, steps = {c["id"]: c for c in rows}, {key(s) for s in asset["steps"]}
    added, answered, found = [], [], []
    for row in new:
        old = known.get(row["id"])
        if "answer" in row:
            if not old or row["answer"] not in ANSWERS:
                found.append(f"Comment {row['id']}: {'unknown action ' + str(row['answer']) if old else 'comment not found'}")
            elif not row.get("at"):
                found.append(f"Comment {row['id']}: reply is missing a timestamp")
            elif (words := said(row["by"], row.get("text"), row["at"], row.get("status"))) not in [*old.get("replies", []), old.get("resolved")]:
                apply(old, row["answer"], words)
                answered.append(row)
        elif not old:
            if row["step"] not in steps:
                found.append(f"Comment {row['id']}: asset has no step {row['step']}")
            known[row["id"]] = row
            added.append(row)
        elif old["at"] != row["at"]:
            found.append(f"Comment {row['id']}: duplicate comment ID")
    if found:
        raise Invalid("\n".join(found))
    return added, answered


def answer(asset_file, comment_id, what, by, text, status=None):
    """Answer one comment now. `status` is where its step stands."""
    with changing(asset_file) as rows:
        row = next((c for c in rows if c["id"] == comment_id), None)
        if not row:
            raise Invalid(f"Comment {comment_id} not found")
        if what == "resolve" and "resolved" in row:
            raise Invalid(f"Comment {comment_id} is already resolved")
        if what == "reopen" and "resolved" not in row:
            raise Invalid(f"Comment {comment_id} is already open")
        apply(row, what, said(by, text, status=status))
        save(asset_file, rows)


def clock(seconds):
    seconds = round(seconds, 2)
    return f"{int(seconds // 60)}:{seconds % 60:05.2f}"


def place(spot):
    """A spot in words, for whoever has to act on it."""
    out = []
    if "time" in spot:
        out.append(f"at {clock(spot['time'])}" + (f" to {clock(spot['until'])}" if "until" in spot else "") + (f" of {spot['clip']}" if "clip" in spot else ""))
    if "box" in spot:
        x, y, w, h = spot["box"]
        out.append(f"{x:.0%} across and {y:.0%} down" + (f", {w:.0%} wide and {h:.0%} tall" if w or h else ""))
    if "position" in spot:
        out.append((f"on {spot['object']} " if "object" in spot else "") + "at " + ", ".join(f"{n:.3f}" for n in spot["position"]))
    if "camera" in spot:
        out.append("seen from " + ", ".join(f"{n:.3f}" for n in spot["camera"]["position"]))
    return "; ".join(out) or "the whole file"
