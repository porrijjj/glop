"""Read and write the comments on a task. Each one is a file of its own, so two written at the same moment never touch each other."""
import json
import re
from datetime import datetime
from pathlib import Path

from comments import new_id
from disk import when, write
from status import Invalid, read_json, shape

ID = re.compile(r"\d{8}-\d{6}-[a-z0-9]+")  # when it was written and something no other has, see new_id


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
    id = new_id(at)
    save(task_file, [{"id": id, "at": at, "by": by, "text": text, "status": task["status"], **({"files": list(files)} if files else {})}])
    return id


def paste(task_file, rows, by):
    """Save what was copied from the dashboard. Pasted twice, it is saved once."""
    task_now(task_file)
    return save(task_file, [{"by": by, **r} for r in rows])
