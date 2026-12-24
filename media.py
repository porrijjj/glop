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
from io import BytesIO
from pathlib import Path
from urllib.parse import parse_qs, quote, unquote

from PIL import Image, ImageOps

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
PACKED = 150 << 20  # the largest file that is packed for a page to read, since it holds all of it at once
LARGEST = {"3d": PACKED, "text": 200 << 10}
BARS = 160
THUMBNAIL = 512  # pixels on the longer side: a card is up to 290 wide, and a sharp screen has two for each
PART = 4 << 20  # how much of a packed file is in one script. A page stands still while it reads one
RECENT = 600  # seconds an unused copy stays, since an open page may still be loading it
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


def frame(data, webm, inside=(b"moov", b"trak", b"\x18\x53\x80\x67", b"\x16\x54\xae\x6b", b"\xae", b"\xe0")):
    """The width and height of a video, so its place has the right size before it loads. The file is boxes in boxes, and WebM gives a box the shortest name and length that hold them."""
    at, found = 0, {}
    while at < len(data):
        if webm:
            long = 9 - data[at].bit_length()
            name, at = bytes(data[at:at + long]), at + long
            long = 9 - data[at].bit_length()
            size, at = int.from_bytes(data[at:at + long], "big") - (1 << 7 * long), at + long
            size = len(data) if size == (1 << 7 * long) - 1 else size  # one that was streamed doesn't say how long it is
        else:
            size, name, at = int.from_bytes(data[at:at + 4], "big"), bytes(data[at + 4:at + 8]), at + 8
            if size == 1:
                size, at = int.from_bytes(data[at:at + 8], "big") - 8, at + 8
            size = size - 8 if size else len(data)
            if size < 0:
                return ()
        box, at = data[at:at + size], at + size
        if name in (b"\xb0", b"\xba"):
            found[name] = int.from_bytes(box, "big")
        elif name == b"tkhd":
            w, h = (int.from_bytes(box[i:i + 4], "big") >> 16 for i in (len(box) - 8, len(box) - 4))
            if w and h:  # a track of sound has none
                return (w, h) if any(box[-44:-40]) else (h, w)  # a phone held upright saves it lying down
        elif name in inside and (size := frame(box, webm)):
            return size
    return tuple(found[n] for n in (b"\xb0", b"\xba")) if len(found) == 2 else ()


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


def rate(data):
    """How many samples a second a sound has, for the kinds that can repeat without a gap of their own. A page can't find it out, and unpacked at another rate its two ends wouldn't meet any more."""
    if data[:4] == b"RIFF" and (at := data.find(b"fmt ", 12, 1 << 16)) > 0:
        return int.from_bytes(data[at + 12:at + 16], "little")
    if data[:4] == b"fLaC":
        return int.from_bytes(data[18:21], "big") >> 4
    if data[:4] == b"OggS" and (at := data.find(b"\x01vorbis", 0, 1 << 10)) > 0:
        return int.from_bytes(data[at + 12:at + 16], "little")
    return 0


def shrunk(data):
    """A picture as (width, height, its thumbnail). The thumbnail is None when it is small already, and so is all of it when this can't be read here.

    A page opened from disk may show a picture but never read it back, so it can't keep a smaller one itself.
    """
    try:
        with Image.open(BytesIO(data)) as im:
            icc, turned = im.info.get("icc_profile"), im.getexif().get(0x112, 1) > 4
            size = im.size[::-1] if turned else im.size
            if max(size) <= THUMBNAIL:
                return *size, None
            im.draft("RGB", (THUMBNAIL * 2,) * 2)  # a JPEG can be opened at a fraction of its size
            im = ImageOps.exif_transpose(im)
            if im.mode.startswith("I;16"):  # two bytes for each shade, and Pillow cuts off what is over one instead of scaling it
                clear = im.info.get("transparency")
                im = im.point(lambda shade: shade / 257).convert("L")
                if clear is not None:
                    im.info["transparency"] = clear // 257
            im = im.convert("RGBA" if im.has_transparency_data else "RGB")
            im.thumbnail((THUMBNAIL, THUMBNAIL))
            out = BytesIO()
            im.save(out, "WEBP", quality=88, icc_profile=icc)
            return *size, out.getvalue()
    except Exception:  # a damaged file can fail anywhere in Pillow, and then the page shows the file itself
        return None, None, None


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
        """Another program is holding this file. Remember it as different, so a watcher syncs again."""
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

    def within(self, path):
        """A file of the project, as its path from the folder of the project."""
        return Path(path).relative_to(self.project).as_posix()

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

        `place` tells it from every other, so a link has one too: where it is listed. A file from outside gets none, and the dashboard leaves it out.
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
        id, memory = full[:24], self.seen[path.as_posix()]
        file = self.out / (id + (".js" if what == "3d" else path.suffix.lower()))
        self.used.add(id)
        made = memory.get("made", {})
        if not file.exists() or not all((self.out / n).exists() for n in made.get("files", [])) or what != "text" and not made:
            data = path.read_bytes()
            if sha256(data).hexdigest() != full:  # it changed after we looked
                return None
            memory["made"] = made = self.make(id, what, data)
            if what != "3d":
                write(file, data)
        if what == "sound":
            if "sound" not in memory:
                memory["sound"] = loudness(path)
            row.update(memory["sound"])
        return {**row, "src": f"dashboard/media/{file.name}", **made.get("row", {})}

    def make(self, id, what, data):
        """Write what goes with a copy. Return those `files`, and what the page has to know about them in `row`."""
        if what == "sound" and len(data) > PACKED:
            return {"row": {"parts": 0}}
        if what in ("3d", "sound"):  # a sound only so that it can repeat, since it plays from its copy
            packed = base64.b64encode(gzip.compress(data, 6)).decode()
            parts = [packed[i:i + PART] for i in range(0, len(packed), PART)]
            files = [f"{id}{f'-{n}' if n else ''}.js" for n in range(len(parts))]
            for name, part in zip(files, parts):
                write(self.out / name, f'glop.bytes("{name[:-3]}","{part}")\n')
            return {"files": files, "row": {"parts": len(parts), **({"rate": hertz} if what == "sound" and (hertz := rate(data)) else {})}}
        if what in ("image", "gif"):
            w, h, small = shrunk(data)
            size = {"w": w, "h": h} if w else {}
            if not small:
                return {"row": size}
            write(self.out / f"{id}-thumbnail.webp", small)
            return {"files": [f"{id}-thumbnail.webp"], "row": {**size, "thumbnail": f"dashboard/media/{id}-thumbnail.webp"}}
        if what == "video":
            try:
                size = frame(memoryview(data), data[:4] == b"\x1a\x45\xdf\xa3")
            except (IndexError, RecursionError):
                size = ()
            return {"row": dict(zip("wh", size))}
        return {}

    def tidy(self, feeds):
        """Remove every copy no feed shows, with its thumbnail and all its parts."""
        wanted = set(self.used)
        for text in feeds:
            wanted |= set(re.findall(r"dashboard/media/([0-9a-f]{24})\b", text))
        for f in self.out.iterdir():
            if f != self.memory and f.name[:24] not in wanted and f.stat().st_mtime < time.time() - RECENT:
                try:
                    f.unlink()
                except OSError:  # a page has it open, so it goes next time
                    pass
        # Other skills share this memory, so keep what they read too.
        write(self.memory, json.dumps({p: v for p, v in sorted(self.seen.items()) if Path(p).is_file()}))
