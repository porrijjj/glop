"""Read and answer the comments people leave on an asset's files.

python comments.py ASSET.json                        open comments, and where each one points
python comments.py ASSET.json add [--by NAME]        save comments and answers copied from the dashboard, read from standard input
                                                     text that names another asset is refused
python comments.py ASSET.json reply ID TEXT --by NAME
python comments.py ASSET.json resolve ID TEXT --by NAME    say what changed
python comments.py ASSET.json reopen ID TEXT --by NAME

Comments never change a step's status. Only a review does.
"""
import argparse
import json
import re
import sys
from contextlib import contextmanager
from pathlib import Path

from disk import alone, when, write
from status import Invalid, digest, handed_in, key, read_json, shape, status, unique

AREA = Path(__file__).resolve().parent.parent / "area.json"  # of the skill this core is in
ANSWERS = ("reply", "resolve", "reopen")
OPENING = re.compile(r"[\[{]")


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
    """The comments and answers inside whatever was copied. Words around them may hold brackets too.

    The dashboard copies {"asset": "AREA.ASSET", "comments": [...]} for each asset, and {"task": "BOARD/TASK", ...} for each task. Every row then says which it is `for`.
    A list by itself names none, so it is for whatever it is added to.
    """
    out, at, reader = [], 0, json.JSONDecoder()
    while start := OPENING.search(text, at):
        at = start.end()
        try:
            found, stop = reader.raw_decode(text, start.start())
        except ValueError:
            continue
        named = isinstance(found, dict) and (found.get("asset") or found.get("task"))
        rows = found.get("comments") if named else found
        if rows and isinstance(rows, list) and all(isinstance(r, dict) and isinstance(r.get("id"), str) for r in rows):
            out += [{**r, "for": named} if named else r for r in rows]
            at = stop
    if not out:
        raise Invalid("No comments found in pasted text")
    return out


def standing(asset_file, step):
    """The status of a step right now, with its files as they are. Nothing when this core belongs to the skill of another area."""
    try:
        area, asset = read_json(AREA), read_json(asset_file)
        if area["id"] != asset["area"]:
            return None
        for s in asset["steps"]:
            for f in handed_in(s):
                if (path := Path(asset_file).parent / f["path"]).is_file():
                    f["sha256"] = digest(path)
        return status(area, asset)[step]["status"]
    except (Invalid, KeyError):  # the comment matters more
        return None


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
    own = f"{asset['area']}.{asset['id']}"
    found = [f"Comment {r['id']}: belongs to {r['for']}, expected {own}. Add it to that file." for r in new if r.get("for", own) != own]
    if found:
        raise Invalid("\n".join(found))
    new = [{**{k: v for k, v in r.items() if k != "for"}, "by": r.get("by", by)} for r in new]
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
            elif row["at"] not in [r["at"] for r in [*old.get("replies", []), old.get("resolved", {"at": None})]]:
                apply(old, row["answer"], said(row["by"], row.get("text"), row["at"], row.get("status")))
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


def answer(asset_file, comment_id, what, by, text):
    with changing(asset_file) as rows:
        row = next((c for c in rows if c["id"] == comment_id), None)
        if not row:
            raise Invalid(f"Comment {comment_id} not found")
        if what == "resolve" and "resolved" in row:
            raise Invalid(f"Comment {comment_id} is already resolved")
        if what == "reopen" and "resolved" not in row:
            raise Invalid(f"Comment {comment_id} is already open")
        apply(row, what, said(by, text, status=standing(asset_file, row["step"])))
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


def tell(asset_file, rows):
    for c in rows:
        file = Path(asset_file).parent / c["file"]["path"]
        now = "" if file.is_file() and digest(file) == c["file"]["sha256"] else " (changed since)" if file.is_file() else " (no longer there)"
        print(f"{c['id']}  {c['step']}  {c['file']['path']}{now}\n  {place(c.get('spot', {}))}\n  {c['by']}: {c['text']}")
        for r in c.get("replies", []):
            print(f"    {r['by']}: {r['text']}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("asset", type=Path)
    ap.add_argument("what", nargs="?", default="list", choices=["list", "add", *ANSWERS])
    ap.add_argument("id", nargs="?")
    ap.add_argument("text", nargs="?")
    ap.add_argument("--by", default="Reviewer")
    args = ap.parse_args()
    sys.stdout.reconfigure(encoding="utf-8")
    try:
        if args.what == "list":
            rows = [c for c in read(args.asset) if "resolved" not in c]
            tell(args.asset, rows)
            print(f"{len(rows)} open")
        elif args.what == "add":
            sys.stdin.reconfigure(encoding="utf-8")
            added, answered = add(args.asset, pasted(sys.stdin.read()), args.by)
            for c in added:
                print(f"{c['id']}: added on {c['step']}")
            for a in answered:
                print(f"{a['id']}: {a['answer']}")
            print(f"{len(added)} added, {len(answered)} answered")
        elif not args.id or not args.text:
            raise Invalid(f"{args.what} requires a comment ID and text")
        else:
            answer(args.asset, args.id, args.what, args.by, args.text)
            print(f"{args.id}: done")
    except Invalid as e:
        raise SystemExit(f"{'Not read' if args.what == 'list' else 'Not saved'}\n{e}")
