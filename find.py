"""Find work anywhere in the project, with no setup. An asset is a folder with asset.json, and the tasks are in a folder with tasks.json."""
import os
import stat
from pathlib import Path

SKIP = {".git", "dist", ".venv", "venv", "node_modules", "__pycache__", ".cache", ".ruff_cache", ".pytest_cache"}
MARKS = ("asset.json", "tasks.json")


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


def find(project):
    """Return every asset.json, every tasks.json and notices."""
    project, checkouts = Path(project).resolve(), []
    files = list(walk(project, checkouts))
    assets, tasks = ([f for f in files if f.name == name] for name in MARKS)
    hidden = [c for c in checkouts if not imported(c) and any(f.name in MARKS for f in walk(c))]
    notices = [f"Skipped other Git checkouts: {', '.join(c.relative_to(project).as_posix() for c in hidden)}."] if hidden else []
    return assets, tasks, notices
