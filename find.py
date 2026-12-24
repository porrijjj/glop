"""Find work anywhere in the project, with no setup. An asset is a folder with asset.json, and the tasks are in a folder with tasks.json."""
import json
import os
import stat
from pathlib import Path

SKIP = {".git", "dist", ".venv", "venv", "node_modules", "__pycache__", ".cache", ".ruff_cache", ".pytest_cache"}


def leads_away(entry):
    """A link or junction shows files that live somewhere else, or loops back."""
    try:
        return entry.is_symlink() or getattr(entry.stat(follow_symlinks=False), "st_reparse_tag", 0) == getattr(stat, "IO_REPARSE_TAG_MOUNT_POINT", -1)
    except OSError:  # it was just deleted
        return True


def walk(root, checkouts=None):
    """Every file below root, skipping tools' own folders, published dashboards and other checkouts. Those are added to `checkouts`."""
    stack = [Path(root)]
    while stack:
        here = stack.pop()
        try:
            rows = sorted((e for e in os.scandir(here) if not leads_away(e)), key=lambda e: e.name)
        except OSError:
            continue
        names = {e.name for e in rows}
        if here != Path(root) and ".git" in names:  # a file in a worktree or submodule, a folder in a clone
            if checkouts is not None:
                checkouts.append(here)
            continue
        if here != Path(root) and {"version.js", "feeds"} <= names:
            continue
        stack += [Path(e.path) for e in reversed(rows) if e.is_dir() and e.name not in SKIP]
        for e in rows:
            if e.is_file():
                yield Path(e.path)


def imported(checkout):
    """A submodule is another project's work that this one uses, so nobody expects to see it here."""
    mark = checkout / ".git"
    try:
        return mark.is_file() and "/modules/" in mark.read_text("utf-8").replace("\\", "/")
    except (OSError, UnicodeDecodeError):
        return False


def shared(root, files, name="tasks.json"):
    """The files with this name that say something for a whole folder of ours.

    Other programs have files called that too, such as the tasks.json of an editor. Ours is never in a hidden folder, and it says its format.
    One nobody can read right now may be ours, so whoever reads it says what is wrong.
    """
    def ours(file):
        if any(part.startswith(".") for part in file.relative_to(root).parts):
            return False
        try:
            value = json.loads(file.read_text("utf-8-sig"))
        except (OSError, ValueError):
            return True
        return isinstance(value, dict) and "format" in value
    return [f for f in files if f.name == name and ours(f)]


def work(root, checkouts=None):
    """Every asset.json and every tasks.json of ours below root."""
    files = list(walk(root, checkouts))
    return [f for f in files if f.name == "asset.json"], shared(root, files)


def find(project):
    """Return every asset.json, every tasks.json and notices."""
    project, checkouts = Path(project).resolve(), []
    assets, tasks = work(project, checkouts)
    hidden = [c for c in checkouts if not imported(c) and any(work(c))]
    notices = [f"Skipped other Git checkouts: {', '.join(c.relative_to(project).as_posix() for c in hidden)}."] if hidden else []
    return assets, tasks, notices
