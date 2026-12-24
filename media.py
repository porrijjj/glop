"""Get files ready for a page that opens from disk, where nothing can be fetched.

Each file is copied once under a name made from its contents, so a page never shows a half-written file.
"""
import base64
import gzip
import json
import os
import re
import time
import wave
from array import array
from hashlib import sha256
from pathlib import Path
from urllib.parse import parse_qs, quote, unquote

from disk import when, write
from status import entry

KINDS = {
    ".png": "image", ".jpg": "image", ".jpeg": "image", ".webp": "image", ".avif": "image", ".svg": "image", ".gif": "gif",
    ".mp4": "video", ".webm": "video", ".mov": "video",
    ".wav": "sound", ".mp3": "sound", ".ogg": "sound", ".flac": "sound", ".m4a": "sound",
    ".glb": "3d",
    ".md": "text", ".txt": "text", ".json": "text", ".csv": "text",
}
SHOWN = [*KINDS.values(), "file", "web-video", "web-page", "missing"]
LARGEST = {"3d": 150 << 20, "text": 200 << 10}
BARS = 160
ADDRESS = re.compile(r"https?://(?:www\.)?([^/?#:]+)(?::\d+)?([^?#]*)(?:\?([^#]*))?", re.I)


def kind(path):
    return KINDS.get(Path(path).suffix.lower(), "file")


def complete(path, size):
    """A scene file states its own length, so an export that is still being written shows."""
    if path.suffix.lower() != ".glb":
        return True
    with path.open("rb") as f:
        head = f.read(12)
    return head[:4] == b"glTF" and int.from_bytes(head[8:12], "little") == size


def loudness(path):
    """Heights for a waveform, read sparsely so a long file stays quick. Only WAV can be read without a decoder."""
    try:
        with wave.open(str(path)) as w:
            width, channels, frames, rate = w.getsampwidth(), w.getnchannels(), w.getnframes(), w.getframerate()
            if width not in (2, 3, 4) or not frames:
                return {}
            peaks = []
            for i in range(BARS):
                start = frames * i // BARS
                w.setpos(start)
                raw = w.readframes(min(2048, max(1, frames * (i + 1) // BARS - start)))
                if width > 2:  # keep the two loudest bytes of each sample
                    raw = b"".join(raw[j + width - 2:j + width] for j in range(0, len(raw), width))
                peaks.append(round(max(map(abs, array("h", raw))) / 32768, 3))
            return {"peaks": peaks, "seconds": round(frames / rate, 3), "channels": channels}
    except (wave.Error, EOFError, OSError, ValueError, ZeroDivisionError):
        return {}


def youtube(host, path, query):
    """The ID of the one video an address opens, or None."""
    folder, _, id = path.strip("/").rpartition("/")
    here = f".{host}".endswith((".youtube.com", ".youtube-nocookie.com"))
    if here and path.strip("/") == "watch":
        id = query.get("v", [""])[0]
    elif not (host == "youtu.be" and not folder or here and folder in ("shorts", "live", "embed")):
        return None
    lists = folder == "embed" and id in ("videoseries", "live_stream")  # as long as an ID, and not one
    return id if re.fullmatch(r"[A-Za-z0-9_-]{11}", id) and not lists else None


def linked(link, name=None):
    """What a page needs to show something on another website, worked out from its address alone. Nothing here goes online."""
    host, path, query = ADDRESS.match(link).groups("")
    host, last, query = host.lower(), path.rpartition("/")[2], parse_qs(query)
    row = {"name": name or link.partition("://")[2].rstrip("/"), "link": link, "site": host}
    video = youtube(host, path, query)
    if video:
        if "/embed/" in path:  # that address only works inside another page
            row["link"] = f"https://www.youtube.com/watch?v={video}" + "".join(f"&t={t}" for t in query.get("start", []) if t.isdecimal())
        # A removed video still answers with a picture, only this wide.
        return {**row, "kind": "web-video", "site": "YouTube", "src": f"https://i.ytimg.com/vi/{video}/hqdefault.jpg", "blank": 120}
    what = kind(last)
    if what not in ("image", "gif", "video", "sound"):
        return {**row, "kind": "web-page"}
    return {**row, "kind": what, "name": name or unquote(last), "src": link.partition("#")[0]}


def with_places(found):
    """What an extension adds without the files that have no place, and the names of those. Only Shelf.show gives a place, and a page can open nothing without one."""
    lost = []

    def lacks(v):
        if not isinstance(v, dict) or v.get("kind") not in SHOWN or v.get("place") or not v.keys() & {"listed", "link", "src", "sha256"}:
            return False
        lost.append(str(v.get("name") or v.get("listed") or v.get("link") or "a file without a name"))
        return True

    def keep(v):
        if isinstance(v, dict):
            return {k: keep(x) for k, x in v.items() if not lacks(x)}
        return [keep(x) for x in v if not lacks(x)] if isinstance(v, (list, tuple)) else v
    return keep(found), list(dict.fromkeys(lost))


class Shelf:
    """The copies a dashboard shows. Remembers what it has read, so an unchanged file is never read twice."""

    def __init__(self, out):
        self.project = Path(out).parent
        self.homes = {"project": self.project}  # the folder of every extension joins these, by its ID
        self.out = Path(out) / "media"
        self.out.mkdir(parents=True, exist_ok=True)
        self.memory = self.out / "seen.json"
        try:
            self.seen = json.loads(self.memory.read_text("utf-8"))
        except (OSError, ValueError):
            self.seen = {}
        self.used, self.watched, self.held = set(), {}, set()

    def look(self, path):
        """(modified, size) now, or None. Everything looked at is watched for changes."""
        path = Path(path)
        try:
            s = path.stat()
            mark = [s.st_mtime_ns, s.st_size]
        except OSError:
            mark = None
        self.watched[path] = None if path in self.held else mark
        return mark

    def try_again(self, path):
        """Another program is holding this file. Remember it as different, so a watcher publishes again."""
        self.held.add(Path(path))
        self.watched[Path(path)] = None

    def digest(self, path):
        path = Path(path)
        mark = self.look(path)
        old = self.seen.get(path.as_posix())
        if not old or old["mark"] != mark:
            old = self.seen[path.as_posix()] = {"mark": mark, "sha256": sha256(path.read_bytes()).hexdigest()}
        return old["sha256"]

    def place(self, path):
        """Where a file is, starting from the project or from the extension whose folder it is in, whichever is nearer. No other file has the same, and it does not change in another copy of the project. One from outside has none."""
        path = Path(os.path.normpath(path))
        near = [(len(home.parts), id) for id, home in self.homes.items() if path.is_relative_to(home)]
        if not near:
            return None
        id = max(near)[1]
        return f"{id}/{path.relative_to(self.homes[id]).as_posix()}"

    def address(self, path):
        """What opens the file itself, starting from the page. Outside the project, and without a folder both are in, that would be its full path, so there is none."""
        if not path.is_relative_to(self.project):
            try:
                shared = Path(os.path.commonpath([self.project, path]))
            except ValueError:  # another drive
                return {}
            if shared == Path(shared.anchor):
                return {}
        return {"path": quote(Path(os.path.relpath(path, self.project)).as_posix())}

    def show(self, folder, f):
        """What a page needs to show a file, or a link to another website, that something in `folder` lists: a path, or an object with a path or link and a name.

        `place` tells it from every other, so a link has one too: where it is listed. A file from outside gets none, and publishing leaves it out.
        """
        f = entry(f)
        if "link" in f:
            row, listed, place = linked(f["link"], f.get("name")), f["link"], self.place(folder)
            place = place and f"{place}/{listed}"
        else:
            path, listed = Path(folder) / f["path"], f["path"]
            place = None if os.path.isabs(listed) else self.place(path)  # a full path would be shown as it is listed
            row = place and self.media(path, f.get("name")) or {"kind": "missing", "name": f.get("name") or path.name}
        return {**row, "listed": listed, **({"place": place} if place else {})}

    def media(self, path, name=None):
        """What a page needs to show this file, or None when there is nothing to show yet."""
        try:
            return self.copy(Path(path), name)
        except OSError:
            self.try_again(path)
            return None

    def copy(self, path, name):
        mark, what = self.look(path), kind(path)
        if not mark or not mark[1] or not complete(path, mark[1]):
            return None
        full = self.digest(path)
        row = {"kind": what, "name": name or path.name, **self.address(path), "sha256": full, "bytes": mark[1], "at": when(mark[0] / 1e9)}
        if what == "file" or mark[1] > LARGEST.get(what, 1 << 40):
            return {**row, "kind": "file"}
        if what == "text":
            return {**row, "text": path.read_text("utf-8", errors="replace"), "markdown": path.suffix.lower() == ".md"}
        file = self.out / (full[:24] + (".js" if what == "3d" else path.suffix.lower()))
        self.used.add(file.name)
        if not file.exists():
            data = path.read_bytes()
            if sha256(data).hexdigest() != full:  # it changed after we looked
                return None
            write(file, f'glop.bytes("{full[:24]}","{base64.b64encode(gzip.compress(data, 6)).decode()}")\n' if what == "3d" else data)
        if what == "sound":
            memory = self.seen[path.as_posix()]
            if "sound" not in memory:
                memory["sound"] = loudness(path)
            row.update(memory["sound"])
        return {**row, "src": f"dashboard/media/{file.name}"}

    def tidy(self, feeds):
        """Forget copies no feed shows. Recent ones stay, since an open page may still be loading them."""
        wanted = set(self.used)
        for text in feeds:
            wanted |= set(re.findall(r"dashboard/media/([0-9a-f]{24}\.\w+)", text))
        for f in self.out.iterdir():
            if f != self.memory and f.name not in wanted and f.stat().st_mtime < time.time() - 600:
                try:
                    f.unlink()
                except OSError:  # a page has it open, so it goes next time
                    pass
        # Other skills share this memory, so keep what they read too.
        write(self.memory, json.dumps({p: v for p, v in sorted(self.seen.items()) if Path(p).is_file()}))
