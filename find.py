"""Find work anywhere in the project, with no setup. An asset is a folder with asset.json, and the tasks are in a folder with tasks.json."""
import os
import stat
import subprocess
from pathlib import Path

SKIP = {".git", "dist", ".venv", "venv", "node_modules", "__pycache__", ".cache", ".ruff_cache", ".pytest_cache"}
MARKS = ("asset.json", "tasks.json")
OURS = b"dashboard/app/glop.js"  # what only a page of glop loads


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



def shows_project(folder):
    """Whether this folder has a dashboard, which makes it a project. The core keeps the same page beside its own code."""
    page = folder / "Dashboard.html"
    return page.is_file() and not (folder / "glop.js").is_file() and OURS in page.read_bytes()


def worktree(folder):
    """The Git worktree this folder is in and the main copy of it, or None when it is in none. A submodule belongs to the checkout around it."""
    for root in (folder, *folder.parents):
        mark = root / ".git"
        if mark.is_dir():
            return None
        try:
            here = (root / mark.read_text("utf-8").partition("gitdir:")[2].strip()).resolve()
            shared = (here / (here / "commondir").read_text("utf-8").strip()).resolve()  # only a worktree has this file
        except (OSError, UnicodeDecodeError):
            continue
        return (root, shared.parent) if shared.name == ".git" else None
    return None


def main_copy(folder):
    """The same folder in the main copy of its project, or None when it is not in a worktree. A folder Git ignores is in no other copy."""
    if not (found := worktree(folder)):
        return None
    try:
        if folder != found[0] and not subprocess.run(["git", "-C", str(folder), "check-ignore", "-q", "."], capture_output=True).returncode:
            return None
    except OSError:  # no Git here, so nobody can say
        pass
    return found[1] / folder.relative_to(found[0])


def project_around(folder):
    """The project a folder is in, always its main copy, or None. A submodule is another project's work, so its own dashboard is not it."""
    folder = Path(folder).resolve()
    for around in (folder, *folder.parents):
        if imported(around):
            folder = around.parent
    for around in (folder, *folder.parents):
        main = main_copy(around)
        for place in (main, around) if main else (around,):
            if shows_project(place):
                return place
    return None


def find(project):
    """Return every asset.json, every tasks.json and notices."""
    project, checkouts = Path(project).resolve(), []
    files = list(walk(project, checkouts))
    assets, tasks = ([f for f in files if f.name == name] for name in MARKS)
    hidden = [c for c in checkouts if not imported(c) and any(f.name in MARKS for f in walk(c))]
    notices = [f"Skipped other Git checkouts: {', '.join(c.relative_to(project).as_posix() for c in hidden)}."] if hidden else []
    return assets, tasks, notices
