"""Read and write the comments on a task, an epic or an asset. Each one is a file of its own, so two written at the same moment never touch.

A reply, and what resolves or reopens a comment, is a comment that `answers` another. Comments never change a status. Only a review does.
"""
import json
import re
from datetime import datetime
from pathlib import Path
from uuid import uuid4

from disk import when, write
from status import JSON, Invalid, read_json, shape

ANSWERS = {"reply": {}, "resolve": {"resolved": True}, "reopen": {"resolved": False}}  # what each says besides its words
ID, OPENING = re.compile("[a-z0-9][a-z0-9-]*"), re.compile("{")


def home(file):
    """Where the comments on a record are, by the file of that record. An asset has a folder of its own, and tasks share one."""
    file = Path(file)
    return file.parent / "comments" / ("" if file.name == "asset.json" else file.stem)


def read(file):
    """The comments on a record that can be read, oldest first, and what is wrong with any other."""
    rows, problems = [], []
    for f in sorted(home(file).glob("*.json")):
        try:
            comment = read_json(f)
            shape("comment", comment)
            rows.append({"id": f.stem, **comment})
        except Invalid as e:
            problems.append(f"Comment {f.stem}: {e}")
    first = {c["id"] for c in rows if "answers" not in c}
    problems += [f"Comment {c['id']}: comment {c['answers']}, which it answers, is not there" for c in rows if c.get("answers", c["id"]) not in first]
    return sorted(rows, key=lambda c: datetime.fromisoformat(c["at"])), problems


def threads(rows):
    """Each comment with its `replies`, oldest first, and whether it is `resolved`, which the last answer that says so decides."""
    out = {c["id"]: {**c, "replies": [], "resolved": False} for c in rows if "answers" not in c}
    for c in rows:
        if to := out.get(c.get("answers")):
            to["replies"].append(c)
            to["resolved"] = c.get("resolved", to["resolved"])
    return list(out.values())


def new_id(at):
    """When a comment was written and something no other one has, so a folder of them is in order."""
    return f"{re.sub(r'[-:]', '', at)[:15].replace('T', '-')}-{uuid4().hex[:8]}"


def save(file, rows):
    """Write each {id, comment}, and return those that were not there yet. Nothing is written when one is wrong."""
    there, new, found = {c["id"]: c for c in read(file)[0]}, {}, []
    known = {id for id, c in there.items() if "answers" not in c} | {r["id"] for r in rows if "answers" not in r}
    for row in rows:
        id, comment = row["id"], {"format": 2, **{k: v for k, v in row.items() if k != "id"}}
        try:
            shape("comment", comment)
            if not ID.fullmatch(id):
                raise Invalid("not a valid comment ID")
            if row.get("answers", id) not in known:
                raise Invalid(f"comment {row['answers']} not found")
            old = there.get(id) or new.get(id)
            if not old and (home(file) / f"{id}.json").is_file() or old and any(old.get(k) != row.get(k) for k in {*old, *row} - {"id", "format", "who"}):
                raise Invalid("another comment already has this ID")
            if not old:
                new[id] = comment
        except Invalid as e:
            found.append(f"Comment {id}: {e}")
    if found:
        raise Invalid("\n".join(found))
    for id, comment in new.items():
        write(home(file) / f"{id}.json", json.dumps(comment, indent=2, ensure_ascii=False) + "\n")
    return list(new)


def add(file, who, text=None, status=None, files=(), **more):
    """Write one comment now. `status` is where the record stands, or the step whose file it is about. `more` is what it is about or answers."""
    at = when(exact=True)
    if gone := [f for f in files if "://" not in f and not (Path(file).parent / f).is_file()]:
        raise Invalid(f"File not found in {Path(file).parent.name}: {', '.join(gone)}")
    if not (text or "").strip() and not files and "resolved" not in more:
        raise Invalid("Nothing is saved, because a comment needs words or a file")
    said = {"text": text, "status": status, "files": list(files)}
    id, = save(file, [{"id": new_id(at), "at": at, "who": who, **{k: v for k, v in said.items() if v}, **more}])
    return id


def answer(file, id, what, who, text=None, status=None):
    """Answer one comment now. `status` is where what it is about stands now."""
    row = next((c for c in threads(read(file)[0]) if c["id"] == id), None)
    if not row:
        raise Invalid(f"Comment {id} not found")
    if row["resolved"] is ANSWERS[what].get("resolved"):
        raise Invalid(f"Comment {id} is already {'resolved' if row['resolved'] else 'open'}")
    return add(file, who, text, status, answers=id, **ANSWERS[what])


def pasted(text):
    """What was copied from the dashboard, as (ID, comments) for each task, epic and asset. Words around it may hold brackets too.

    The dashboard copies {"on": "ID", "comments": [...]} for each, with the ID that `glop show` takes.
    """
    out, at = [], 0
    while start := OPENING.search(text, at):
        at = start.end()
        try:
            found, stop = JSON.raw_decode(text, start.start())
        except Invalid as e:
            raise Invalid(f"Nothing is saved: {e}") from None
        except ValueError:
            continue
        rows = found.get("comments")
        if isinstance(found.get("on"), str) and rows and isinstance(rows, list) and all(isinstance(r, dict) and isinstance(r.get("id"), str) for r in rows):
            out.append((found["on"], rows))
            at = stop
    if not out:
        raise Invalid("No comments found in pasted text")
    return out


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
