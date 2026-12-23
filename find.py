"""Find work wherever it is: anywhere in the project, and in any other folder the project follows.

Work inside the project needs no setup. An asset is a folder with asset.json, a board is a folder with board.json.
Followed folders can be anywhere. The list stays on this computer, because it holds its paths.
"""
import json
import os
import stat
from contextlib import contextmanager
from hashlib import sha256
from pathlib import Path

from disk import alone, write
from status import Invalid, read_json

SKIP = {".git", ".glop", "dist", ".venv", "venv", "node_modules", "__pycache__", ".cache", ".ruff_cache", ".pytest_cache"}


class Folder:
    def __init__(self, path, name, followed=False, logs=None):
        self.path, self.name, self.followed, self.logs = Path(path), name, followed, logs

    def log(self, folder):
        """Where the log of one asset or board goes: beside it, or in the project when its folder is only followed."""
        if not self.followed:
            return folder
        place = self.logs / sha256(folder.as_posix().encode()).hexdigest()[:16]
        place.mkdir(parents=True, exist_ok=True)
        return place


def followed(project):
    file = Path(project) / ".glop" / "follow.json"
    rows = read_json(file) if file.is_file() else []
    if not isinstance(rows, list) or not all(isinstance(r, dict) and isinstance(r.get("path"), str) and isinstance(r.get("name"), str) for r in rows):
        raise Invalid("follow.json must be a list of folders, each with a path and name.")
    return [Folder((Path(project) / r["path"]).resolve(), r["name"], True, Path(project) / ".glop" / "logs") for r in rows]


@contextmanager
def changing(project):
    """The followed folders, while nobody else can change them. Whatever is in the list afterwards is saved."""
    home = Path(project) / ".glop"
    home.mkdir(exist_ok=True)
    with alone(home / "following"):
        write(home / ".gitignore", "*\n")
        folders = followed(project)
        yield folders
        rows = [{"path": f.path.as_posix(), "name": f.name} for f in folders]
        write(home / "follow.json", json.dumps(rows, indent=2, ensure_ascii=False) + "\n")


def follow(project, path, name=None):
    path = Path(path).resolve()
    if not path.is_dir():
        raise SystemExit(f"Not a folder: {path}")
    if Path(project).resolve().is_relative_to(path):
        raise SystemExit("That folder contains the whole project. Follow a subfolder.")
    name = name or path.name or path.as_posix()
    with changing(project) as folders:
        folders[:] = [f for f in folders if f.path != path]
        if name in [f.name for f in folders]:
            raise SystemExit(f"Another followed folder is already named {name}. Pass a distinct --name.")
        folders.append(Folder(path, name))


def unfollow(project, path):
    path = Path(path).resolve()
    with changing(project) as folders:
        if path not in [f.path for f in folders]:
            raise SystemExit(f"Not a followed folder: {path}")
        folders[:] = [f for f in folders if f.path != path]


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


def find(project, shown):
    """Return assets, boards, loose files and notices. `shown` says whether a loose file can be displayed."""
    project = Path(project).resolve()
    assets, boards, loose, notices, checkouts = {}, {}, {}, [], []
    try:
        others = followed(project)
    except Invalid as e:
        others = []
        notices.append(f"Followed folders could not be loaded: {e}")
    for folder in [Folder(project, project.name), *others]:
        if not folder.path.is_dir():
            notices.append(f"Followed folder {folder.name} was not found on disk.")
            continue
        files = list(walk(folder.path, checkouts))
        for f in files:
            if f.name == "asset.json":
                assets.setdefault(f, folder)
            elif f.name == "board.json":
                boards.setdefault(f, folder)
        if folder.followed:
            owned = {p.parent for p in [*assets, *boards]}
            loose |= {f: folder for f in files if shown(f) and not owned & set(f.parents)}
    shown_anyway = {f.path for f in others}
    hidden = [c for c in dict.fromkeys(checkouts) if c not in shown_anyway and not imported(c) and any(f.name in ("asset.json", "board.json") for f in walk(c))]
    if hidden:
        names = ", ".join(c.relative_to(project).as_posix() if c.is_relative_to(project) else c.name for c in hidden)
        notices.append(f"Skipped other Git checkouts: {names}. Pass a folder to --follow to include it.")
    return assets, boards, loose, notices
