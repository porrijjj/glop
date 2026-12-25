"""Sync a project's dashboard: a page that opens from disk and keeps itself up to date. glop.py is how people and agents run it.

It shows every asset and task in the project. Arrange pages in PROJECT/dashboard.json, or leave that out.
Several skills can share one dashboard. Whichever runs also updates the others, and finds installed ones whose assets are here.
"""
import argparse
import importlib.util
import json
import re
import subprocess
import sys
import time
from contextlib import redirect_stdout
from datetime import datetime
from hashlib import sha256
from pathlib import Path

import comments
import find
import nesting
import records
from calculate import calculate, finished
from disk import alone, reason, when, write
from media import Shelf, with_places
from status import Invalid, confirm_area, confirm_format, read_json, shape, validator
from tags import beside, read_tags
from tasks import read_team

CORE = Path(__file__).resolve().parent
APP = 41  # Raise this with every change to the page, because the newest copy runs the dashboard.
FEED = 7  # Raise this when a feed means something else than before. A page shows only feeds with its own number.
OWN = {"project", "overview", "work", "tasks", "team", "activity"}
NOT_CODE = re.compile(  # comments, words in quotes, addresses and escapes. A bracket inside one means nothing
    r"""/\*.*?(?:\*/|\Z)|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?|(?<![\w-])url\(\s*(?!["'\s])(?:\\.|[^)\\])*\)?|\\.""", re.S | re.I)
NOBODY = "No installed skill handles"


def script(call, *values):
    """Data as a script, the only thing a page on disk can load. `<` is escaped so text can never end the script."""
    return f"glop.{call}({','.join(json.dumps(v, ensure_ascii=False, separators=(',', ':')).replace('<', chr(92) + 'u003c') for v in values)})\n"


def digest(*paths):
    return sha256(b"\0".join(p.read_bytes() for p in paths)).hexdigest()[:16]


def own_id(folder):
    """The ID an extension goes by, also when only its own core can read the rest."""
    file = next((f for f in (folder / "area.json", folder / "dashboard" / "layout.json") if f.is_file()), None)
    return read_json(file).get("id") if file else None


class Extension:
    """A folder that adds to a dashboard: a skill, or anything with dashboard/layout.json.

    layout.json arranges pages. data.py adds collections. views.js adds views and widgets. views.css styles only those.
    """

    FILES = ("area.json", *(f"dashboard/{n}" for n in ("layout.json", "data.py", "views.js", "views.css")))

    def __init__(self, folder):
        self.folder = folder
        home = self.folder / "dashboard"
        area = self.folder / "area.json"
        self.area = read_json(area) if area.is_file() else None
        if self.area:
            confirm_area(self.area)
        layout = home / "layout.json"
        self.layout = read_layout(layout)
        self.id = own_id(folder)
        if not self.id:
            raise Invalid(f"{self.folder.name} has no area.json and no ID in dashboard/layout.json")
        if self.id in OWN or self.area and self.layout.get("id", self.id) != self.id:
            raise Invalid(f"{self.folder.name} cannot use reserved ID {self.layout.get('id', self.id)}")
        self.name = self.layout.get("name") or (self.area["name"] if self.area else self.id)
        self.code = [p for p in (home / "views.js", home / "views.css") if p.is_file()]
        self.data = home / "data.py"

    def pages(self):
        """The pages it suggests. An area gets these without writing any."""
        if "pages" in self.layout:
            return [p for p in self.layout["pages"] if isinstance(p, dict)]
        if not self.area:
            return []

        def tab(name, icon, data, **more):
            return {"id": name.lower(), "name": name, "icon": icon, "data": f"{self.id}.{data}", **more}
        return [{"id": self.id, "name": self.name, "icon": "shapes", "tabs": [
            tab("Assets", "shapes", "assets", sort="-at"),
            tab("Activity", "clock", "activity", views=["timeline"]),
            tab("Validations", "check", "validations"),
            tab("Tools", "wrench", "tools")]}]

    def collections(self, project, shelf):
        if not self.data.is_file():
            return {}
        spec = importlib.util.spec_from_file_location(f"dashboard_data_{self.id.replace('-', '_')}", self.data)
        module = importlib.util.module_from_spec(spec)
        with redirect_stdout(sys.stderr):  # whoever asked this skill to sync reads its answer from stdout
            spec.loader.exec_module(module)
            found = module.collections(project, shelf)
        for name, c in found.items():
            if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", name):
                raise Invalid(f"{name} is not a valid collection name")
            try:
                shape("collection", c)
            except Invalid as e:
                raise Invalid(f"{name}: {e}") from None
            for r in c["records"]:
                if "type" in r and r["type"] not in nesting.TYPES and not r["type"].startswith(f"{self.id}-"):
                    raise Invalid(f"{name}: {r['type']} is not a type of record, so use one from types.json or start its name with {self.id}-.")
        json.dumps(found)  # refuses anything a page cannot load
        return found

    def script_or_styles(self, file):
        """One of its files as the page loads it."""
        try:
            text = file.read_text("utf-8-sig")
        except UnicodeError:
            raise Invalid("Save the file as UTF-8.") from None
        if file.suffix != ".css":
            return text
        depth = 0
        for brace in re.findall("[{}]", NOT_CODE.sub(" ", text)):
            depth += 1 if brace == "{" else -1
            if depth < 0:  # it would end the scope, and the rest would restyle everyone's records
                break
        if depth:
            raise Invalid("Unclosed '{' in stylesheet." if depth > 0 else "Extra '}' in stylesheet.")
        return f'@scope ([data-from="{self.id}"]) {{\n{text}\n}}\n'


WORDS = {"array": "a list", "object": "an object", "string": "text", "number": "a number", "boolean": "true or false"}


def misshapen(layout, e):
    """What is wrong with a layout and where, in one sentence. Pages and tabs go by their id, and nothing long is repeated."""
    at, place = layout, []
    for k in e.absolute_path:
        at = at[k]
        place.append(str(at["id"] if isinstance(k, int) and isinstance(at, dict) and isinstance(at.get("id"), str) else k))
    where, rule = ".".join(place) or "the layout", e.validator_value
    if e.validator == "additionalProperties":
        return f"{where} cannot have {', '.join(sorted(set(at) - set(e.schema['properties'])))}."
    if e.validator == "required":
        return f"{where} needs {next(k for k in rule if k not in at)}."
    if e.validator == "type":
        return f"{where} has to be {' or '.join(WORDS[t] for t in ([rule] if isinstance(rule, str) else rule))}."
    if e.validator == "minItems":
        return f"{where} needs at least one entry."
    if e.validator == "uniqueItems":
        return f"{where} lists something twice."
    return f"{where} cannot be {json.dumps(at, ensure_ascii=False)[:60]}."


def read_layout(file):
    layout = read_json(file) if file.is_file() else {"format": 1}
    confirm_format("layout", layout)
    for e in validator("layout").iter_errors(layout):
        raise Invalid(misshapen(layout, e))
    for tab in (t for p in layout.get("pages", []) if isinstance(p, dict) for t in p["tabs"]):
        views = tab.get("views", [])
        if not views and "data" not in tab:
            raise Invalid(f"Tab {tab['name']} has nothing to show, so give it data or an extension's own view.")
        if "timeline" in views and len(views) > 1:
            raise Invalid(f"Tab {tab['name']} can only show its activity as a timeline, so leave the other views out.")
        if "records" in tab.get("nest", [])[:-1]:
            raise Invalid(f"Tab {tab['name']} splits its records after nesting them, so put records last under nest.")
        if "columns" in tab and "group" not in tab:
            raise Invalid(f"Tab {tab['name']} lists board columns, so set group to say which property they are from.")
    return layout


def own_pages(feeds):
    """The project's own pages, from every feed together: all of its work once there is any, and its tasks once it has some."""
    own, of = feeds["project"]["collections"], lambda c, id: next((p.get("choices", []) for p in c["properties"] if p["id"] == id), [])
    tasks, team = own["tasks"], own["team"]["records"]
    held = [c for id, f in feeds.items() if id != "project" and f["area"] and (c := f["collections"].get("assets"))]
    done = lambda *some: any(finished(r) for c in some for r in c["records"])  # noqa: E731
    left, over = {"status-category": "open"}, {"status-category": ["done", "canceled"]}

    def tab(id, name, icon, data, **more):
        return {"id": id, "name": name, "icon": icon, "data": data, **more}

    def work(id, name, icon, filter, **more):
        return tab(id, name, icon, "work", nest=["records"], views=["grid", "list", "table", "board"], filter=filter, sort="-at", **more)
    pages, statuses, assets = [], of(tasks, "status"), any(c["records"] for c in held)
    if statuses or team or assets:
        pages.append({"id": "overview", "name": "Overview", "icon": "house", "tabs": [
            work("open", "Open work", "board", left, group="status-category", columns="all"),
            *([work("completed", "Completed work", "check", over)] if done(tasks, *held) else []),
            *([tab("assets", "Assets", nesting.TYPES["asset"]["icon"], "work", filter={"type": "asset"}, sort="-at")] if assets else []),
            *([tab("team", "Team", "people", "team", nest=["records"], views=["list", "grid", "table", "board"], sort="name")] if team else []),
            tab("activity", "Activity", "clock", "activity", views=["timeline"])]})
    if statuses:
        pages.append({"id": "tasks", "name": "Tasks", "icon": "board", "tabs": [
            tab("board", "Board", "board", "tasks", views=["board", "list", "grid", "table"], group="status", columns="all", filter=left),
            *([tab("completed", "Completed", "check", "tasks", filter=over, sort="-at")] if done(tasks) else []),
            tab("activity", "Activity", "clock", "tasks.activity", views=["timeline"])]})
    return pages


def install_app(out):
    """Put this core's page in place."""
    home = CORE / "dashboard"
    wanted = {p.relative_to(home).as_posix(): p for p in home.rglob("*") if p.is_file() and p.name != "Dashboard.html"}
    for name, p in wanted.items():
        write(out / "app" / name, p.read_bytes())
    for p in (out / "app").rglob("*"):
        if p.is_file() and p.relative_to(out / "app").as_posix() not in wanted:
            p.unlink()
    write(out.parent / "Dashboard.html", (home / "Dashboard.html").read_bytes())


def confirm_ours(out, page):
    """Refuse to write over anything else. Every dashboard has had its version.js from the start, and only glop writes one like it."""
    version = out / "version.js"
    if page.is_file() and find.OURS not in page.read_bytes():
        raise SystemExit(f"{page} is not a glop dashboard. Move or rename it first.")
    if {p.name for p in out.glob("*")} - {"publishing"} and not (version.is_file() and version.read_bytes().startswith(b"glop.version(")):
        raise SystemExit(f"{out} already contains other files. Move or rename that folder first.")


def paused(project):
    """While this is held nobody syncs here, so a change and what the log says about it go in together. Every core has to use the same name, or two could write at once."""
    return alone(project / "dashboard" / "publishing")


def sync(project, uses=()):
    """Write whatever changed. Return (what to watch, notices)."""
    project = Path(project).resolve()
    out, page = project / "dashboard", project / "Dashboard.html"
    try:
        confirm_ours(out, page)
    except (SystemExit, OSError):
        if not (out / "publishing").is_file():  # nobody is syncing here right now, so leave everything as it was
            raise
    out.mkdir(exist_ok=True)
    with paused(project):  # several skills may sync here at once
        confirm_ours(out, page)
        if not (out / "version.js").is_file():
            write(out / "version.js", script("version", {"at": when(), "app": "", "feeds": {}, "code": {}}))
        write(out / ".gitignore", "*\n")
        return sync_all(project, out, uses)


def sync_extension(e, assets, project, out, shelf, tags):
    """The feed of one extension. Its code is put in place. `tags` is what the project's tags.json declares, or None when it can't be read."""
    added, own = beside(e.area, tags) if e.area and tags else (None, [])
    found = records.area_collections(e.area, e.folder, assets, shelf, added) if e.area else {}
    try:
        added, lost = with_places(e.collections(project, shelf))
        own += [f"{e.name}: left out {name}. data.py can only show files with shelf.show, using a path inside the project or the extension's own folder." for name in lost]
        clash = sorted(set(found) & set(added))
        if clash:
            raise Invalid(f"Collection name {clash[0]} is already taken")
        found |= added
    except (Exception, SystemExit) as problem:  # one extension's mistake must not take the dashboard down
        own.append(f"{e.name}: data.py failed ({type(problem).__name__}: {reason(problem)})")
    own += [f"{e.name}: tool {t['id']} has no script at {t['script']}." for t in (e.area or {}).get("tools", []) if not shelf.look(e.folder / t["script"])]
    code = {}
    for p in e.code:
        try:
            code[e.id + p.suffix] = e.script_or_styles(p)
        except Invalid as problem:
            own.append(f"{e.name}: skipped {p.name}. {problem}")
    for p in (out / "code").glob(f"{e.id}.*"):
        if p.name not in code:
            p.unlink()
    for name, text in code.items():
        write(out / "code" / name, text)
    return {"format": FEED, "name": e.name, "area": bool(e.area), "pages": e.pages(), "collections": found, "under": {}, "notices": own}


def sources(out):
    """Who is on this dashboard: the core that runs the page, every extension, the folders the project lists, and areas nobody has shown yet.

    An extension is `used` when the core that runs the page brings it. A listed skill with its own core is not, which is why `listed` is kept apart.
    """
    try:
        return json.loads((out / "sources.json").read_text("utf-8"))
    except (FileNotFoundError, ValueError):  # a damaged one is written again
        return {"page": None, "extensions": {}, "missing": []}


def own_core(folder):
    """The copy of the core a skill brought with it, or None."""
    core = (Path(folder) / "core").resolve()
    return core if (core / "dashboard.py").is_file() else None


def runs_page(known):
    """The newest page wins, whichever skill brought it. It also syncs everything that belongs to no skill.

    A core that no skill here uses any more is never run again, so it cannot keep the page.
    """
    page = known["page"]
    used = page and any(r["core"] == page["core"] and not r["used"] for r in known["extensions"].values())
    return not used or page["core"] == CORE.as_posix() or page["number"] < APP or not (Path(page["core"]) / "dashboard.py").is_file()


def drop_removed(out, known, used):
    """Forget an extension once its folder is gone, or the project stops listing it. `used` is None when that list cannot be read."""
    listed = {Path(p) for p in known.get("listed", [])}
    for id, row in list(known["extensions"].items()):
        folder = Path(row["folder"])
        gone = not any((folder / n).is_file() for n in ("area.json", "dashboard/layout.json"))
        if gone or used is not None and folder not in used and (row["used"] or folder in listed):
            del known["extensions"][id]
            for p in [out / "feeds" / f"{id}.js", *(out / "code").glob(f"{id}.*")]:
                p.unlink(missing_ok=True)
    if used is not None:
        known["listed"] = [p.as_posix() for p in used]


def sync_all(project, out, uses):
    known, shelf, notices = sources(out), Shelf(out), []
    shelf.look(project / "dashboard.json")
    layout, used = {"format": 1}, None
    try:
        layout = read_layout(project / "dashboard.json")
        used = [(project / u).resolve() for u in layout.get("use", [])]
    except Invalid as e:
        notices.append(f"Ignored dashboard.json: {e}")
    shelf.look(project / "tags.json")
    try:
        tags = read_tags(project)
    except Invalid as e:
        tags = None
        notices.append(f"Ignored tags.json: {e}")
    assets, tasks, more = find.find(project)
    notices += more

    extensions = {}

    def join(folders, listed=False):
        """`listed` folders are here because the project names them. One with its own core is left to it, see `others`."""
        for folder in dict.fromkeys(Path(p).resolve() for p in folders):
            if listed and own_core(folder) not in (None, CORE):
                continue
            for name in Extension.FILES:
                shelf.look(folder / name)
            try:
                e = Extension(folder)
                if extensions.setdefault(e.id, e).folder != folder:
                    raise Invalid(f"Extension ID {e.id} is already in use")
                known["extensions"][e.id] = {"folder": folder.as_posix(), "used": listed, "core": CORE.as_posix()}
            except Invalid as problem:
                notices.append(f"Skipped {folder.name}: {problem}")
    drop_removed(out, known, used)
    join(uses)
    first = runs_page(known)
    if first:
        install_app(out)
        known["page"] = {"core": CORE.as_posix(), "number": APP}
        join((p for p in used or () if p not in [Path(u).resolve() for u in uses]), listed=True)
    shelf.homes |= {id: Path(row["folder"]) for id, row in known["extensions"].items()}
    for folder in used or ():  # one with its own core may not have synced yet
        try:
            if isinstance(id := own_id(folder), str):
                shelf.homes.setdefault(id, folder)
        except (Invalid, AttributeError):  # it says so itself when it syncs
            continue
    feeds = {e.id: sync_extension(e, assets, project, out, shelf, tags) for e in extensions.values()}

    shown_areas, lost, named = {*feeds, *(p.stem for p in (out / "feeds").glob("*.js"))}, {}, {}
    for file in assets:
        shelf.look(file)
        try:
            asset = read_json(file)
            if not isinstance(asset, dict) or not isinstance(asset.get("area"), str):
                raise Invalid("asset.json does not name an area")
            named[nesting.link("asset", f"{asset['area']}.{asset.get('id', file.parent.name)}")] = str(asset.get("name") or file.parent.name)
            if asset["area"] not in shown_areas:
                lost.setdefault(asset["area"], []).append(file.parent.name)
        except Invalid as e:
            notices.append(f"Skipped {file.parent.relative_to(project).as_posix()}: {e}")
    known["missing"] = sorted(lost)
    write(out / "sources.json", json.dumps(known, indent=1))
    if first:
        feeds["project"] = project_feed(layout, project, shelf, tasks, lost, named, notices)
        notices = feeds["project"]["notices"]
    write_feeds(out, feeds)
    write_version(out)
    shelf.tidy([p.read_text("utf-8") for p in (out / "feeds").glob("*.js")])
    return shelf.watched, [*notices, *(n for id in extensions for n in feeds[id]["notices"])]


def read_feeds(out, but=()):
    """Every feed on a dashboard that this core can read, by who it is from, `but` those it is about to replace. The page says what to update for any other."""
    found = {}
    for file in sorted((out / "feeds").glob("*.js")):
        if file.stem not in but:
            try:
                id, feed = json.loads(f"[{file.read_text('utf-8').strip().removeprefix('glop.feed(').removesuffix(')')}]")
            except ValueError:  # a damaged one is written again when its own skill syncs
                continue
            if feed.get("format") == FEED:
                found[id] = feed
    return found


def write_feeds(out, feeds):
    """Put the new feeds beside those other skills left here, and work out in all of them what takes several."""
    feeds |= read_feeds(out, but=feeds)
    calculate(feeds)
    if "project" in feeds:
        feeds["project"]["pages"] = own_pages(feeds)
    for id, feed in feeds.items():
        write(out / "feeds" / f"{id}.js", script("feed", id, feed))


def project_feed(layout, project, shelf, tasks, lost, named, notices):
    """Everything that belongs to no skill: the layout, the tasks, the team, what sits under what and what needs attention. `named` maps the link of every asset to its name."""
    notices = [*notices, *(f"{NOBODY} {area}, so {len(names)} {'asset is' if len(names) == 1 else 'assets are'} not shown." for area, names in lost.items())]

    shelf.look(project / "team.json")
    team = None  # while its file cannot be read
    try:
        team = read_team(project)
    except Invalid as e:
        notices.append(f"Ignored team.json: {e}")
    collections, under, more = records.project_collections(project, tasks, shelf, team, named)
    notices += more
    return {"format": FEED, "name": layout.get("name") or project.name, "layout": layout.get("pages"), "pages": [],  # its own are made from every feed
            "types": nesting.DEFINED, "collections": collections, "under": under, "notices": notices}


def others(project, uses):
    """The rest of this dashboard as {core: folders}: skills the project lists, skills that synced here before, and installed neighbours whose assets are here.

    Each is run with its own core, so skills never have to agree on a version.
    """
    project = Path(project).resolve()
    known, mine = sources(project / "dashboard"), {Path(u).resolve() for u in uses}
    try:
        listed = {(project / u).resolve() for u in read_layout(project / "dashboard.json").get("use", [])}
    except Invalid:  # whoever runs the page says what is wrong with it
        listed = set()
    found = {}
    for folder in sorted(listed - mine):
        if own_core(folder) not in (None, CORE):
            found.setdefault(own_core(folder).as_posix(), []).append(folder.as_posix())
            mine.add(folder)  # so it is not found again below
    for row in known["extensions"].values():
        if not row["used"] and Path(row["folder"]) not in mine and (Path(row["core"]) / "dashboard.py").is_file():
            found.setdefault(row["core"], []).append(row["folder"])
    for near in sorted({p for u in uses for p in Path(u).resolve().parent.iterdir()} - mine) if known["missing"] else []:
        try:
            if (near / "core" / "dashboard.py").is_file() and read_json(near / "area.json").get("id") in known["missing"]:
                found.setdefault((near / "core").as_posix(), []).append(near.as_posix())
        except (Invalid, AttributeError):
            continue
    return found


def sync_everyone(project, uses):
    """Sync, then have every other skill on this dashboard do the same."""
    watched, notices = sync(project, uses)
    more, said = others(project, uses), []
    for core, folders in more.items():
        command = [sys.executable, str(Path(core) / "dashboard.py"), str(project), "--report", *(a for f in folders for a in ("--use", f))]
        names = " and ".join(Path(f).name for f in folders)
        try:
            done = subprocess.run(command, capture_output=True, timeout=120, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
            row = json.loads(done.stdout)
        except subprocess.TimeoutExpired:
            said.append(f"{names} timed out while syncing; previous data kept.")
            continue
        except ValueError:
            said.append(f"{names} failed to sync: {(done.stderr.decode('utf-8', 'replace').strip().splitlines() or ['No error output.'])[-1]}")
            continue
        watched |= {Path(p): mark for p, mark in row["watched"].items()}
        said += row["notices"]
    if more and any(n.startswith(NOBODY) for n in [*notices, *said]):  # it may have just turned up
        again, notices = sync(project, uses)
        watched |= again
        missing = tuple(f"{NOBODY} {area}," for area in sources(Path(project).resolve() / "dashboard")["missing"])
        said = [n for n in said if n.startswith(missing) or not n.startswith(NOBODY)]
    return watched, list(dict.fromkeys([*notices, *said]))


def write_version(out):
    """Say what is on disk now, whoever wrote it. Pages poll this small file and load only what changed."""
    now = {"app": digest(*sorted(p for p in (out / "app").rglob("*") if p.is_file())),
           "feeds": {p.stem: digest(p) for p in sorted((out / "feeds").glob("*.js"))},
           "code": {p.name: digest(p) for p in sorted((out / "code").glob("*.*")) if p.suffix in (".js", ".css")}}
    file = out / "version.js"
    old = re.fullmatch(r"glop\.version\((.*)\)\n", file.read_text("utf-8")) if file.is_file() else None
    if old and {k: v for k, v in json.loads(old[1]).items() if k != "at"} == now:
        return
    write(file, script("version", {"at": when(), **now}))


def watch(project, uses, idle=7200):
    """Sync again when something moves. Waits for a file to stop changing, but not forever."""
    def stamp(path):
        try:
            s = path.stat()
            return [s.st_mtime_ns, s.st_size]
        except OSError:
            return None

    def listing():
        assets, tasks, _ = find.find(project)
        folders = {p.parent for p in tasks}
        return {*assets, *tasks, *(f for d in folders for at in ("*.json", "comments/*/*.json") for f in d.glob(at)), *(f for a in assets for f in comments.home(a).glob("*.json"))}

    known = listing()  # before syncing, so anything that appears meanwhile is noticed
    watched, _ = sync_everyone(project, uses)
    quiet, pending, next_walk, tried, retry = time.time(), None, 0, None, 0
    while time.time() - quiet < idle:
        time.sleep(0.5)
        now = {p: stamp(p) for p in watched}
        moved = {str(p): v for p, v in now.items() if v != watched[p]}
        if time.time() >= next_walk:
            start = time.time()
            fresh = listing()
            moved |= {str(p): "added" if p in fresh else "gone" for p in fresh ^ known}
            next_walk = time.time() + max(2, 10 * (time.time() - start))
        if not moved or moved == tried and time.time() < retry:  # a file nobody can read stays different
            pending = None
            continue
        if pending is None:
            pending = [moved, time.time()]
            next_walk = 0
        elif pending[0] == moved or time.time() - pending[1] > 5:
            news, tried, retry = moved != tried, moved, time.time() + 10
            pending, fresh = None, listing()
            try:
                watched, notices = sync_everyone(project, uses)
            except OSError as e:  # another program is holding a file, so try again
                print(f"Not synced yet. {e}", flush=True)
                continue
            known = fresh
            if news:
                quiet = time.time()
                print(datetime.now().strftime("%H:%M:%S"), "synced", *notices, sep="  ", flush=True)
        else:
            pending[0] = moved
            next_walk = 0


def own_skill():
    """The skill this core is in, as a list. A core by itself is in none."""
    return [CORE.parent] if (CORE.parent / "area.json").is_file() else []


if __name__ == "__main__":  # only for the core of one skill asking that of another. People use glop.py
    ap = argparse.ArgumentParser(description="Bring one skill's part of a dashboard in line with the project's files. To do it for all of them, use glop.py.")
    ap.add_argument("project", type=Path)
    ap.add_argument("--use", type=Path, action="append", default=[])
    ap.add_argument("--report", action="store_true", required=True)
    args = ap.parse_args()
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    marks, found = sync(args.project, args.use)
    print(json.dumps({"watched": {p.as_posix(): m for p, m in marks.items()}, "notices": found}))
