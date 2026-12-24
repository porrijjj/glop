"""Read and write the comments on a task. Each one is a file of its own, so two written at the same moment never touch each other.

python task_comments.py TASK.json                                     every comment, oldest first
python task_comments.py TASK.json add TEXT --by NAME [--file PATH]    write one. A path starts from the folder the task is in
python task_comments.py TASK.json paste [--by NAME]                   save comments copied from the dashboard, read from standard input
                                                                      text that names another task is refused
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path
from uuid import uuid4

from comments import pasted
from disk import when, write
from status import Invalid, entry, read_json, shape

ID = re.compile(r"\d{8}-\d{6}-[a-z0-9]+")  # when it was written and something no other comment has, so a folder of them is in order


def home(task_file):
    return Path(task_file).parent / "comments" / Path(task_file).stem


def read(task_file):
    """The comments that can be read, oldest first, and what is wrong with any other."""
    rows, problems = [], []
    for file in sorted(home(task_file).glob("*.json")):
        try:
            comment = read_json(file)
            shape("comment", comment)
            rows.append({"id": file.stem, **comment})
        except Invalid as e:
            problems.append(f"Comment {file.stem}: {e}")
    return sorted(rows, key=lambda c: datetime.fromisoformat(c["at"])), problems


def save(task_file, rows):
    """Write each {id, comment}, and return those that were not there yet. Nothing is written when one is wrong."""
    new, found = [], []
    for row in rows:
        id, comment = row["id"], {"format": 1, **{k: v for k, v in row.items() if k != "id"}}
        file = home(task_file) / f"{id}.json"
        try:
            shape("comment", comment)
            if not ID.fullmatch(id):
                raise Invalid("not a valid task comment ID")
            if not file.is_file():
                new.append((file, comment))
            elif read_json(file) != comment:
                raise Invalid("another comment already has this ID")
        except Invalid as e:
            found.append(f"Comment {id}: {e}")
    if found:
        raise Invalid("\n".join(found))
    for file, comment in new:
        write(file, json.dumps(comment, indent=2, ensure_ascii=False) + "\n")
    return [file.stem for file, _ in new]


def task_now(task_file):
    task = read_json(task_file)
    shape("task", task)
    return task


def add(task_file, by, text, files=()):
    """Write one comment now, with the status the task has."""
    task, at = task_now(task_file), when()
    if gone := [f for f in files if not (Path(task_file).parent / f).is_file()]:
        raise Invalid(f"File not found beside the task: {', '.join(gone)}")
    id = f"{re.sub(r'[-:Z]', '', at).replace('T', '-')}-{uuid4().hex[:8]}"
    save(task_file, [{"id": id, "at": at, "by": by, "text": text, "status": task["column"], **({"files": list(files)} if files else {})}])
    return id


def paste(task_file, text, by):
    """Save what was copied from the dashboard. Pasted twice, it is saved once."""
    task_now(task_file)
    own = f"{read_json(Path(task_file).with_name('board.json'))['id']}/{Path(task_file).stem}"
    rows = pasted(text)
    if found := [f"Comment {r['id']}: belongs to {r['for']}, expected {own}." for r in rows if r.get("for", own) != own]:
        raise Invalid("\n".join(found))
    return save(task_file, [{"by": by, **{k: v for k, v in r.items() if k != "for"}} for r in rows])


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("task", type=Path)
    ap.add_argument("what", nargs="?", default="list", choices=["list", "add", "paste"])
    ap.add_argument("text", nargs="?")
    ap.add_argument("--by")
    ap.add_argument("--file", action="append", default=[])
    args = ap.parse_args()
    sys.stdout.reconfigure(encoding="utf-8")
    try:
        if args.what == "list":
            rows, problems = read(args.task)
            for c in rows:
                print(f"{c['at']}  {c['by']}  ({c['status']})\n  {c['text']}", *(f"  {entry(f).get('path') or entry(f)['link']}" for f in c.get("files", [])), sep="\n")
            print(f"{len(rows)} comments", *problems, sep="\n")
        elif args.what == "paste":
            sys.stdin.reconfigure(encoding="utf-8")
            print(f"{len(paste(args.task, sys.stdin.read(), args.by or 'Reviewer'))} added")
        elif not args.text or not args.by:
            raise Invalid("add needs comment text and --by NAME")
        else:
            print(f"{add(args.task, args.by, args.text, args.file)}: added")
    except Invalid as e:
        raise SystemExit(f"{'Not read' if args.what == 'list' else 'Not saved'}\n{e}")
