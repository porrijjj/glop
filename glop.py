"""The `glop` command: find and update a project's tasks, epics and assets by name. `python glop.py help` lists what it can do.

It answers from the dashboard's own data, which it syncs first, so the two always say the same. Every rule is in the files it calls.
Its names and sentences are in words.py.
"""
import json
import os
import re
import subprocess
import sys
from collections import Counter, namedtuple
from datetime import date, datetime
from difflib import SequenceMatcher
from pathlib import Path

import activity
import comments
import dashboard
import find
import records
import reviews
import steps
from calculate import finished
from disk import when, write
from nesting import TYPES, a, link
from status import INFO, Invalid, choices_of, confirm_area, current, digest, fits, key, listed, listed_as, member, names, notes, read_json, stages_of, status, tools_for, undercuts, validations_for, validator, with_missing
from status import plain as spelled
from tags import beside, choose, own_problems, read_tags, together
from tasks import WHO, confirm_shared, read_team, save_task
from words import COMMANDS, NAMES, NOBODY, NONE, count, help_for, say

MOST = 20  # rows in a list
FEW = 6  # files in a line
MANY = 120  # words, from which a shorter text is easier to start from
HELP = ("-h", NAMES["--help"])
TYPED = {typed: name for name, typed in NAMES.items()}
Item = namedtuple("Item", "link id area record collection")


# ---------- what was typed ----------

class Command(namedtuple("Command", "run once many flags any", defaults=((), (), (), False))):
    """How a command is run: its function, and its options with one value, with several and with none. `any` is for one that takes every property."""


def plain(text):
    return re.sub(r"[\W_]+", " ", str(text)).casefold().strip()


def same(text, *others):
    """Whether these are one name, however it is written: In review, in-review."""
    return spelled(str(text)) in [spelled(str(o)) for o in others]


def parse(name, argv):
    """The words and the options of a command, or Invalid. What comes after the ID of a tool is for the tool, whatever it looks like."""
    command, called, words, options, rest = RUN[name], NAMES[name], [], {}, list(argv)
    known = {*command.once, *command.many, *command.flags, "project"}
    while rest:
        word = rest.pop(0)
        if word == "--" or not word.startswith("--") and name == "tool":
            words += rest if word == "--" else [word, *rest]
            break
        if not word.startswith("--"):
            words.append(word)
            continue
        typed, given, value = word.partition("=")
        option = TYPED.get(typed, typed).removeprefix("--")
        if option not in known and not command.any:
            raise Invalid(say("no-option", command=called, option=typed))
        if option in command.flags:
            options[option] = True
            continue
        if not given:
            if not rest or rest[0].startswith("--"):
                raise Invalid(say("no-value", option=typed, command=called))
            value = rest.pop(0)
        if option in options and option in known and option not in command.many:
            raise Invalid(say("once", option=typed, command=called))
        options.setdefault(option, []).append(value)
    takes = COMMANDS[name][0].split()  # the names of the words in its help, which are in brackets when they can be left out
    if lacking := [w for w in takes[len(words):] if w[0] != "[" and w[-1] != "]"]:
        raise Invalid(say("lacks", command=called, word=lacking[0]))
    if len(words) > len(takes) and name not in ("find", "tool", "hand-in"):
        raise Invalid(say("too-many", command=called, words=COMMANDS[name][0]) if takes else say("takes-nothing", command=called, word=words[0]))
    return words, {k: v if v is True or k in command.many or k not in known else v[0] for k, v in options.items()}


def need(name, options, *wanted):
    for option in wanted:
        if option not in options:
            raise Invalid(say("needs", command=NAMES[name], option=NAMES[f"--{option}"]))


def told(rows, option):
    """What NAME=VALUE texts say about an event, by the ID of each property. `option` is what they came with."""
    out = {}
    for row in rows:
        name, _, value = row.partition("=")
        id = next((id for id, p in INFO.items() if same(name, id, p["name"])), None)
        if not id or not value.strip():
            raise Invalid(say("no-info", option=option, names=names(INFO), given=row))
        out[id] = value.strip()
    return out


def who_did(board, name, options, needed=False):
    """Who does this, as who.schema.json has it: what was typed, then what is set for the session, then what can be found out. Nothing is guessed, so what is left open is left out, and None is nobody known.

    Someone can have an agent do it for them. It is still theirs, and what is known about the session says that an agent did it.
    """
    info = told(options.get("info", []), NAMES["--info"])
    if by := options.get("by") or os.environ.get("GLOP_BY"):
        by = board.called(by)
    elif needed or info:
        need(name, {}, "by")
    else:
        return None
    signs = {id: {value for sign, value in p.get("signs", {}).items() if os.environ.get(sign)} for id, p in INFO.items()}
    found = {id: next(iter(values)) for id, values in signs.items() if len(values) == 1}  # a program started by another has the signs of both
    session = os.environ.get("GLOP_INFO")
    info = {**found, **told(re.split(r",\s*(?=[^,=]+=)", session) if session else [], "GLOP_INFO"), **info}
    return {"by": by, **({"info": info} if info else {})}


def text_in(file):
    """What a text file says. PowerShell writes UTF-16 when it saves what a command prints."""
    data = Path(file).read_bytes()
    try:
        return data.decode("utf-16" if data[:2] in (b"\xff\xfe", b"\xfe\xff") else "utf-8-sig")
    except UnicodeDecodeError:
        raise Invalid(say("no-text", file=file)) from None


def text_of(value):
    """A text someone typed, or what comes in when it is only a hyphen."""
    if value != "-":
        return value
    sys.stdin.reconfigure(encoding="utf-8-sig")
    return sys.stdin.read().replace("\r\n", "\n").strip()


def nudge(text):
    """One line of advice about a long text. Nothing is ever refused for it."""
    n = len(text.split())
    return [say("long", n=n)] if n > MANY else []


# ---------- the project ----------

def skills(project):
    """The folder and the area file of each skill on the dashboard that this core can read, by the ID of its area."""
    out = {}
    for id, row in dashboard.sources(project / "dashboard")["extensions"].items():
        try:
            area = read_json(Path(row["folder"]) / "area.json")
            confirm_area(area)
            out[id] = Path(row["folder"]), area
        except Invalid:  # it has none, or the dashboard says what is wrong with it
            continue
    return out


def nearest(text, wanted, part=None):
    """What to say about a name nothing has. `wanted` maps each ID to the names it goes by, and `part` is what to compare with those when it is not all of the text."""
    alike = {id: max(SequenceMatcher(None, plain(part or text), n).ratio() for c in called for n in (plain(c), *plain(c).split())) for id, called in wanted.items()}
    near = sorted((id for id in alike if alike[id] > .6), key=alike.get, reverse=True)[:3]
    return Invalid(say("nearest", name=text, ids=", ".join(near)) if near else say("unknown", name=text))


def written(item):
    """The ID a record has in its file. Two copies of an asset have the same, and then each goes by its folder, see `Board`."""
    return item.id if item.area is None else f"{item.area}." + re.sub(r"~\d+$", "", item.record["id"])


def newest(rows):
    """What is not done first, then what changed last."""
    return sorted(rows, key=lambda i: (not finished(i.record), i.record.get("at", "")), reverse=True)


class Board:
    """Everything on a project's dashboard, up to date."""

    def __init__(self, project, uses=()):
        self.project, self.uses = project, [*dashboard.own_skill(), *uses]
        self.sync()

    def sync(self):
        _, self.notices = dashboard.sync_everyone(self.project, self.uses)
        self.feeds = dashboard.read_feeds(self.project / "dashboard")
        if "project" not in self.feeds:
            raise Invalid(say("other-version"))
        own = self.feeds["project"]["collections"]
        self.team = {r["id"]: r["name"] for r in own["team"]["records"]}
        self.members = [{"id": r["id"], "name": r["name"], "type": r["properties"]["user-type"]} for r in own["team"]["records"]]
        self.hidden = [n for n in self.notices if "asset.json" in n]  # an asset whose file doesn't even say its area
        self.areas = {id: f["name"] for id, f in self.feeds.items() if f.get("area") and "assets" in f["collections"]}
        self.under = {child: ways for f in self.feeds.values() for child, ways in f["under"].items()}
        rows = [Item(f"tasks/{r['id']}", r["id"], None, r, own["tasks"]) for r in own["tasks"]["records"]]
        for area in self.areas:
            c = self.feeds[area]["collections"]["assets"]
            rows += [Item(f"{area}.assets/{r['id']}", f"{area}.{r['id']}", area, r, c) for r in c["records"]]
        ids = Counter(map(written, rows))
        rows = [i._replace(id=Path(i.record["detail"]["file"]).parent.as_posix()) if ids[written(i)] > 1 and "file" in i.record.get("detail", {}) else i for i in rows]
        self.items = {i.link: i for i in newest(rows)}
        # What skills add with data.py. A record there goes by its address on the dashboard, since any name can also be that of a task.
        self.added = {f"{id}.{name}": newest(Item(f"{id}.{name}/{r['id']}", f"{id}.{name}/{r['id']}", None, r, c) for r in c["records"])
                      for id, f in self.feeds.items() if id != "project" for name, c in f["collections"].items() if not (f["area"] and name in records.AREA_HAS)}
        self.skills = skills(self.project)

    def collection(self, text):
        """The records of a collection a skill adds."""
        if text not in self.added:
            wrong = [n for id, feed in self.feeds.items() if id != "project" for n in feed["notices"]]  # maybe the reason it isn't there
            raise Invalid("\n".join([say("no-collection", name=text, names=names(self.added)), *wrong]))
        return self.added[text]

    def one_added(self, text):
        """The record of such a collection that has this address, or None when it is not an address there."""
        rows = self.added.get(text.partition("/")[0]) if "/" in text else None
        if rows is None:
            return None
        if found := next((i for i in rows if i.id == text), None):
            return found
        raise nearest(text, {i.id: [i.record["id"], i.record["name"]] for i in rows}, text.partition("/")[2])

    def save(self, item, change, who=None):
        """Change the file of an epic or task. The log keeps `who` moved or assigned it."""
        known = {f"team/{id}": ("user", name) for id, name in self.team.items()} | {i.link: (i.record.get("type"), i.record["name"]) for i in self.items.values()}
        file = self.file(item)
        with dashboard.paused(self.project):
            task = save_task(file, change, known)
            if who:
                self.tell(file, {item.record["id"]: task["status"], activity.assignee(item.record["id"]): task.get("assignee")}, who)

    def tell(self, file, moved, who, files=None):
        try:
            activity.tell(file.parent, moved, who, files=files)
        except (Invalid, OSError):  # the change is saved, and the next sync says what is wrong with the log
            pass

    def file(self, item):
        """The file of an epic, a task or an asset, or Invalid with what is wrong with it. The feeds say where it is from the folder of the project."""
        if "file" not in item.record.get("detail", {}):
            raise Invalid("\n".join([item.record["name"], *(say("problem", text=p) for p in item.record["problems"])]))
        return self.project / item.record["detail"]["file"]

    def lookup(self, text, *types):
        """The one record with this name or ID, or the only one of these types it is enough for."""
        if self.one_added(text):
            raise Invalid(say("only-shown", name=text))
        rows = [i for i in self.items.values() if not types or i.record.get("type") in types]
        exact = [i for i in rows if text == i.id] or [i for i in rows if text == written(i)] or [i for i in rows if same(text, written(i).rpartition(".")[2], i.record["name"])]
        found = exact or [i for i in rows if plain(text) and all(w in plain(f"{i.id} {i.record['name']}") for w in plain(text).split())]
        if len(found) == 1:
            return found[0]
        if found:
            raise Invalid("\n".join([say("several", name=text, n=len(found)), *self.rows(found)]))
        if types and any(same(text, i.id, i.record["id"], i.record["name"]) for i in self.items.values()):
            raise Invalid(say("wrong-type", name=text, type=" or ".join(map(a, types))))
        raise Invalid("\n".join([str(nearest(text, {i.id: [i.id, i.record["id"], i.record["name"]] for i in rows})), *self.hidden]))

    def only(self, item):
        """Refuse an asset whose ID another one has too, where only the ID can say which is meant."""
        if len(twins := [i for i in self.items.values() if written(i) == written(item)]) > 1:
            raise Invalid(say("doubled", id=written(item), n=len(twins), names=names([i.id for i in twins])))
        return written(item)

    def task(self, text, command):
        """The epic or task with this name. Its file has to be readable, or there is nothing to change."""
        item = self.lookup(text)
        if item.area:
            raise Invalid(say("asset-only-tasks", name=item.record["name"], command=NAMES[command]))
        if "type" not in item.record:
            raise Invalid("\n".join([self.row(item), *(say("problem", text=p) for p in item.record["problems"])]))
        return item

    def user(self, text):
        """The ID of someone on the team."""
        if user := member(self.members, text):
            return user["id"]
        raise Invalid(say("no-user", name=text, names=names(self.team)))

    def called(self, text):
        """What files call whoever this is: a user by ID, and someone who is not on the team by the name as it was written."""
        return (member(self.members, text) or {"id": text})["id"]

    def name(self, who):
        """What people call whoever a file names."""
        return self.team.get(who["by"], who["by"]) if who else say("unknown-user")

    def chosen(self, item, property):
        """The names of the choices a record has for a property."""
        p = next((p for p in item.collection["properties"] if p["id"] == property), {})
        value = item.record["properties"].get(property, [])
        return [c["name"] for v in (value if isinstance(value, list) else [value]) for c in p.get("choices", []) if c["id"] == v]

    def row(self, item):
        facts = ", ".join(self.stands(item))
        return say("row" if facts else "row-plain", id=item.id, name=item.record["name"], facts=facts)

    def stands(self, item):
        """What a record is, where it stands and who works on it, as far as it has any of those. A type of a skill's own has no name."""
        r = item.record
        return [*([TYPES[r["type"]]["name"]] if r.get("type") in TYPES else []), *([r["status"]["name"]] if "status" in r else []), *self.chosen(item, "assignee")]

    def rows(self, items, all=False):
        items = list(items)
        left = 0 if all else max(0, len(items) - MOST)
        return [*map(self.row, items[:len(items) - left]), *([say("more", n=left)] if left else [])]


# ---------- look ----------

def narrow(board, rows, options):
    """The records that have one of the values asked for in each property, as a filter on the dashboard does it."""
    kinds = list({id(i.collection): i.collection for i in rows}.values())
    areas = {"id": "area", "name": "Area", "choices": [{"id": id, "name": name} for id, name in board.areas.items()]}
    for typed, wanted in options.items():
        about = [areas] if typed == "area" else [p for c in kinds for p in c["properties"] if p["kind"] == "choice" and same(typed, p["id"], p["name"])]
        if not about and rows:
            ids = names(dict.fromkeys(p["id"] for c in kinds for p in c["properties"] if p["kind"] == "choice"))
            raise Invalid(say("no-property", name=typed, names=ids))
        picked = {id for text in wanted for p in about for id in ([c["id"] for c in p["choices"] if c["id"] == text] or [c["id"] for c in p["choices"] if same(text, c["id"], c["name"])])}
        picked |= {c for text in wanted for p in about for g in p.get("groups", []) if same(text, g["id"], g["name"]) for c in g["choices"]}
        if not picked and rows:
            raise Invalid(say("no-choice", value=", ".join(wanted), name=about[0]["name"], names=names(dict.fromkeys(c["name"] for p in about for c in p["choices"]))))
        rows = [i for i in rows if picked & {v for p in about for v in values(i, p["id"])}]
    return rows


def values(item, property):
    own = item.area if property == "area" else item.record["status"]["id"] if property == "status" and "status" in item.record else item.record["properties"].get(property, [])
    return own if isinstance(own, list) else [own]


def look_for(board, words, options):
    all, rows = options.pop("all", False), board.collection(options.pop("collection")) if "collection" in options else list(board.items.values())
    rows = narrow(board, rows, options)

    def said(i):
        """The same words the search on the dashboard looks in, and the ID."""
        own = [v for p in i.collection["properties"] if not p["kind"].startswith("date") for v in (board.chosen(i, p["id"]) if p["kind"] == "choice" else values(i, p["id"]))]
        return " ".join(map(str, [i.id, i.record["name"], i.record.get("about", ""), i.record.get("status", {}).get("name", ""), *own])).casefold()
    return [*(board.rows([i for i in rows if all_in(" ".join(words), said(i))], all) or [say("nothing")]), *board.hidden]


def idle(step):
    """Whether there is nothing to do on a step now."""
    return finished(step) or step["status"] == "waiting"


def all_in(words, text):
    return all(w in text for w in words.casefold().split())


def day(text):
    """A date the way the dashboard writes it, with the year when it isn't this one. A time is that of this computer."""
    at = datetime.fromisoformat(text).astimezone() if "T" in text else date.fromisoformat(text)
    return f"{at:%b} {at.day}" + (f", {at.year}" if at.year != date.today().year else "")


def show(board, words, options):
    added, all = board.one_added(words[0]), "all" in options
    item = added or board.lookup(words[0])
    r, own = item.record, item.record["properties"]
    first = [", ".join(stands) + "."] if (stands := board.stands(item)) else []
    if "requested-by" in own:
        first.append(say("requested", who=board.name({"by": own["requested-by"]})))
    if r.get("type") != "epic" and (above := board.chosen(item, "epic")):
        first.append(say("epic", names=", ".join(above)))
    facts = " ".join([*([", ".join(found) + "."] if (found := list(own_facts(board, item))) else []), *([say("branch", branch=own["branch"])] if "branch" in own else []),
                      *([say("pull-request", link=own["pull-request"]["link"])] if "pull-request" in own else [])])
    head = [r["name"], *([" ".join(first)] if first else []), *([facts] if facts else []), *(say("problem", text=p) for p in r.get("problems", []))]
    parts = [head, [r["about"]] if "about" in r else [], *(show_added if added else show_asset if item.area else show_task)(board, item, all)]
    return "\n\n".join("\n".join(p) for p in parts if p).split("\n")


def own_facts(board, item):
    """The properties a project or an area gave a record. A choice says enough by itself, and anything else needs its name."""
    said_before = {"type", "status", "status-category", "assignee", "requested-by", "epic", "branch", "pull-request", "stage", "progress", "open-work", "comments", "at", "created"}
    for p in item.collection["properties"]:
        value = item.record["properties"].get(p["id"])
        if p["id"] in said_before or value in (None, []):
            continue
        if p["kind"] == "choice":
            yield from board.chosen(item, p["id"])
        else:
            yield say("value", name=p["name"], value=day(value) if p["kind"].startswith("date") else f"{value:.0%}" if p["kind"] == "share" else value["link"] if p["kind"] == "link" else value)


def tail(*counts, all):
    """How much there is that was not said."""
    parts = [count(what, n) for what, n in counts if n > 0]
    return [say("tail", parts=", ".join(parts))] if parts and not all else []


def files_in(folder, rows):
    paths = list(dict.fromkeys(f if isinstance(f, str) else f.get("path") or f["link"] for f in rows))
    return [say("files-in", folder=Path(folder).as_posix()), *paths] if paths else []


def show_added(board, item, all):
    """The files of a record a skill adds. The first folder of a file's place says whose it is."""
    homes = {id: row["folder"] for id, row in dashboard.sources(board.project / "dashboard")["extensions"].items()} | {"project": board.project}
    held = {}
    for f in item.record.get("files", []):
        home, _, path = f["place"].partition("/")
        held.setdefault(homes[home], []).append({"link": f["link"]} if "link" in f else {"path": path})
    yield tail(("files", sum(map(len, held.values()))), all=all)
    yield from (files_in(home, rows) for home, rows in held.items() if all)


def show_task(board, item, all):
    r = item.record
    if "type" not in r:
        return []
    file = board.file(item)
    task, written = read_json(file), comments.read(file)[0]
    below = [i for i in board.items.values() if r["type"] == "epic" and item.link in board.under.get(i.link, {}).get("epic", [])]
    left = [i for i in below if not finished(i.record)]
    yield [say("done-of", done=len(below) - len(left), all=len(below)), *board.rows(below if all else left, all)] if below else []
    about = [id if link("asset", id) in board.items else say("missing", id=id) for id in task.get("mentions", [])]
    yield [say("about", assets=", ".join(about))] if about else []
    files = [*task.get("files", []), *(f for c in written for f in c.get("files", []))]
    yield talked(board, file, written, len(files), all)
    yield files_in(file.parent, files) if all else []


def talked(board, file, written, files, all):
    """The comments on a record, newest first. Those on a file stay in view until they are resolved, and of those on the record itself the newest open one says where things are."""
    rows = comments.threads(written)[::-1]
    open = [c for c in rows if not c["resolved"]]
    whole = [c for c in open if "about" not in c]
    seen = rows if all else [c for c in open if c not in whole[1:]]
    return [*(line for c in seen for line in one_comment(board, file, c)), *tail(("older", len(whole) - 1), ("settled", len(rows) - len(open)), ("files", files), all=all)]


def step_names(item):
    """What each step of an asset is called, by its ID."""
    detail = item.record["detail"]
    return {s["id"]: records.step_name(detail, detail, s["id"]) for s in detail["steps"]}


def on_step(board, area, asset, step, s, name, earlier, all):
    """What to know about a step that something can be done on: its files, what was said about them, and what it still needs."""
    yield say("step", step=name, status=s["status"].capitalize())
    if "files" in step:
        handed = [f["listed"] for f in s["files"] + s["attachments"]]
        few = handed if all or len(handed) <= FEW + 1 else [*handed[:FEW], say("more", n=len(handed) - FEW)]
        yield from inside(say("handed", revision=s["revision"][:steps.SHORT], by=board.name(s["maker"]), files=", ".join(few)))
    report = step.get("report", {"results": []})
    if s["status"] == "needs changes":
        if review := report.get("review"):
            yield from inside(say("review", by=board.name(review["who"]), text=review["finding"]))
        yield from faults(area, step, report)
    yield from needs(area, asset, step, s)
    if "review" in report and not current(step, s["revision"]) or "review" not in report and (report := next((r["report"] for r in reversed(earlier) if r["step"] == key(step)), None)):
        review = report["review"]  # about other files, so whoever looks next knows what was wrong
        yield from inside(say("last-review", by=board.name(review["who"]), date=day(review["at"]), verdict=review["verdict"], text=review["finding"]))
        yield from faults(area, step, report)


def faults(area, step, report):
    called = {v["id"]: v["name"] for v in area["validations"]}
    return [line for r in report["results"] if r["outcome"] != "pass" for line in inside(say("finding", validation=called.get(r["validation"], r["validation"]), outcome=r["outcome"], text=r["finding"]))]


def needs(area, asset, step, s):
    """What a step lacks. One that needs changes says so with what was found."""
    return [] if s["status"] == "needs changes" else [line for n in notes(area, asset, step, s) for line in inside(n[0].upper() + n[1:])]


def to_choose(item):
    """The tags an asset still has to choose, and how. One choice is for all of it, so each comes once."""
    for g in {g["id"]: g for s in item.record["detail"]["steps"] for g in s.get("unchosen", [])}.values():
        yield say("choose", group=g["name"], about=g["about"])
        yield from (f"  {say('choice', id=t['id'], about=t['about'])}" for t in g["tags"])
        yield f"  {say('choose-how', name=item.id, group=g['id'])}"


def show_asset(board, item, all):
    r = item.record
    if gone := r["detail"].get("canceled"):
        yield [say("canceled", by=board.name(gone["who"]), date=day(gone["at"]), why=gone["why"]), say("resume", id=item.id)]
    if "steps" not in r["detail"]:  # its file breaks a rule, so nobody can say more
        return
    file, own = board.file(item), r["detail"]["steps"]
    asset, called = read_json(file), step_names(item)
    area = board.skills[item.area][1] if item.area in board.skills else None
    if not gone:
        whole = {key(s): s for s in with_missing(area, asset)["steps"]} if area else {}
        lines = []
        try:
            earlier = reviews.read(file)
        except Invalid:  # its problem is said above
            earlier = []
        for s in own:
            if not idle(s):
                lines += on_step(board, area, asset, whole[s["id"]], s, called[s["id"]], earlier, all) if area else [say("step", step=called[s["id"]], status=s["status"].capitalize())]
                if "note" in s:
                    lines += inside(say("note", text=s["note"]))
        for what, those in (("waiting", [s for s in own if idle(s) and not finished(s)]), ("finished", [s for s in own if finished(s)])):
            if found := [called[s["id"]] for s in those]:
                lines.append(say(what, steps="; ".join(found)))
        yield lines
        yield list(to_choose(item))
    if area and (now := Now(board, item)).steps:
        optional = [v["id"] for v in now.validations if not v["required"]]
        yield [say("tools-now", stages=now.stages, ids=", ".join(t["id"] for t in now.tools), name=item.id)] if now.tools else []
        yield [say("validations-now", stages=now.stages), *(say("validation", id=v["id"], needs=needs_of(v), proves=re.split(r"(?<=[.!?])\s", v["proves"])[0]) for v in now.validations if v["required"]),
               *([say("optional-now", ids=", ".join(optional), name=item.id)] if optional else [])] if now.validations else []
    written = comments.read(file)[0]
    files = [*(f for _, f in listed(asset)), *(f for c in written for f in c.get("files", []))]
    yield talked(board, file, written, len({f if isinstance(f, str) else listed_as(f) for f in files}), all)
    yield files_in(file.parent, files) if all else []


def inside(text):
    return [f"  {line}" for line in text.split("\n") if line.strip()]


def words_of(c):
    """What a comment says, or the files it shows when it has no words."""
    return c.get("text") or ", ".join(f if isinstance(f, str) else listed_as(f) for f in c.get("files", []))


def one_comment(board, file, c):
    """A comment with its answers. A spot is said without where it was seen from, since nobody acts on that."""
    said, about = {"id": c["id"], "by": board.name(c.get("who")), "date": day(c["at"]), "text": words_of(c)}, c.get("about")
    if about:
        path = file.parent / about["path"]
        name = path.name if path.is_file() and digest(path) == about["sha256"] else say("changed-since", file=path.name)
        spot = {k: v for k, v in about.get("spot", {}).items() if k != "camera"}
        yield say("at-spot" if spot else "on-file", **said, file=name, spot=comments.place(spot))
    else:
        yield say("comment", **said)
    for r in c["replies"]:
        what = {None: "answer", True: "resolved", False: "reopened-by"}[r.get("resolved")]
        yield from inside(say(what if words_of(r) else f"{what}-only", by=board.name(r.get("who")), text=words_of(r)))


# ---------- tools and validations ----------

class Now:
    """The steps of an asset that something can be done on now, or all of one stage, with the tools and validations for them. On a canceled one nothing is left to do."""

    def __init__(self, board, item, stage=None):
        self.area, asset = board.skills[item.area][1], read_json(board.file(item))
        own = stages_of(self.area, asset)
        if stage:
            stage = pick(own, stage, "no-stage", name=item.record["name"], stage=stage)
        self.stand = {s["id"]: s for s in item.record["detail"]["steps"]}
        self.steps = [s for s in with_missing(self.area, asset)["steps"] if (s["stage"] == stage if stage else not idle(self.stand[key(s)]))]
        if stage and not self.steps:  # an optional one that has not begun
            self.steps = [{"stage": stage}]
        if "canceled" in asset:
            self.steps = []
        self.stages = ", ".join(s["name"] for s in own if s["id"] in [x["stage"] for x in self.steps])
        self.tools = [t for t in self.area["tools"] if any(t["id"] in tools_for(self.area, asset, s) for s in self.steps)]
        needs = {key(s): validations_for(self.area, asset, s) for s in self.steps}
        self.validations = [v for v in self.area["validations"] if any(v["id"] in found for found in needs.values())]
        self.on = {v["id"]: [k for k, found in needs.items() if v["id"] in found] for v in self.validations}

    def went(self, v, parts):
        """How a validation went on each of these steps."""
        def outcome(k):
            return next((x["outcome"] for x in self.stand.get(k, {}).get("validations", []) if x["id"] == v["id"]), None) or say("no-result")
        on, one = self.on[v["id"]], len({s["stage"] for s in self.steps}) == 1
        if len(self.steps) == 1:
            return outcome(on[0])
        return "; ".join(say("went", step=parts[k].rpartition(", ")[0] or say("whole") if one else parts[k], outcome=outcome(k)) for k in on)


def tool_row(t, id=None):
    return say("tool", id=id or t["id"], use=t["use"])


def validation_row(v, id=None):
    return say("validation", id=id or v["id"], needs=needs_of(v), proves=v["proves"])


def needs_of(v):
    return ", ".join([say("required" if v["required"] else "optional"), *([say("evidence")] if v["evidence"] else [])])


def run_line(t, id=None):
    return say("run", id=id or t["id"], args=t.get("args", "")).rstrip()


def offered(kind):
    """The command that lists the tools or validations of every skill, or those for one asset."""
    row = {"tool": tool_row, "validation": validation_row}[kind]

    def list_them(board, words, options):
        if "for" in options:
            if extra := [o for o in options if o not in ("for", "stage")]:
                raise Invalid(say("no-option", command=f"{NAMES[kind]} {NAMES['--for']}", option=f"--{extra[0]}"))
            item = board.lookup(options["for"], "asset")
            if item.area not in board.skills:
                raise Invalid(say("no-skill"))
            now = Now(board, item, options.get("stage"))
            if not now.steps:
                return [say("nothing-now", name=item.record["name"])]
            lines = [[row(t), f"  {run_line(t)}"] for t in now.tools] if kind == "tool" else [[row(v), f"  {now.went(v, step_names(item))}"] for v in now.validations]
            return [say("now-for", stages=now.stages), *(line for pair in lines for line in pair)] if lines else [say("nothing")]
        known = {(area, r["id"]): r for area, (_, a) in board.skills.items() for r in a[f"{kind}s"]}
        rows = [Item(f"{area}.{kind}s/{r['id']}", r["id"], area, r, c) for area in board.areas for c in [board.feeds[area]["collections"][f"{kind}s"]] for r in c["records"] if (area, r["id"]) in known]
        ids, options = [i.id for i in rows], {k: [v] if isinstance(v, str) else v for k, v in options.items()}
        return [row(known[i.area, i.id], i.id if ids.count(i.id) == 1 else f"{i.area}.{i.id}") for i in narrow(board, rows, options)] or [say("nothing")]
    return list_them


def by_id(project, kind, text):
    """The one tool or validation with this ID or name, with the folder and the area of its skill. Part of a name is never enough, since a tool does something."""
    rows = [(folder, area, r) for folder, area in skills(project).values() for r in area[f"{kind}s"]]
    found = [x for x in rows if text == f"{x[1]['id']}.{x[2]['id']}"] or [x for x in rows if same(text, x[2]["id"], x[2]["name"])]
    if len(found) == 1:
        return found[0]
    if found:
        raise Invalid("\n".join([say("several", name=text, n=len(found)), *(f"{area['id']}.{r['id']}" for _, area, r in found)]))
    raise nearest(text, {r["id"]: [r["id"], r["name"]] for _, _, r in rows}) if rows else Invalid(say("no-skill"))


def explain(project, kind, id):
    """What a skill says about one of its tools or validations."""
    folder, area, r = by_id(project, kind, id)
    called = lambda what, ids: ", ".join(x["name"] for x in area[what] if x["id"] in ids)  # noqa: E731
    fit = say("fits-tags" if "tags" in r else "fits", types=called("types", r["types"]), stages=called("stages", r["stages"]), tags=called("tags", r.get("tags", [])))
    top = [run_line(r, id), f"{r['name']}. {r['use']}"] if kind == "tool" else [f"{r['name']}, {needs_of(r)}", r["proves"]]
    return "\n".join([*top, "", fit if kind == "tool" else f"{fit} {say('on-both' if len(r['on']) == 2 else 'on-' + r['on'][0])}", *(["", *files_in(folder, r["files"])] if "files" in r else [])])


def run_tool(project, id, args):
    """Run the script of a tool from the folder someone is in. What it prints and how it ends are its own."""
    folder, _, tool = by_id(project, "tool", id)
    script = folder / tool["script"]
    if not script.is_file():
        raise Invalid(say("no-script", name=tool["name"], file=script.as_posix()))
    raise SystemExit(subprocess.run([sys.executable, str(script), *args]).returncode)


# ---------- change ----------

def slug(name):
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def id_for(name, options):
    id = options.get("id") or slug(name)
    if not id or id != slug(id):
        raise Invalid(say("bad-id", id=id or name))
    return id


def add(board, words, options):
    type, name = words
    if (kind := next((t for t in ("task", "epic", "asset") if same(type, t)), None)) is None:
        raise Invalid(say("types", type=type))
    return (add_asset if kind == "asset" else add_task)(board, kind, name, options)


def tasks_file(board):
    found = sorted(find.find(board.project)[1])
    if not found:
        raise Invalid(say("no-tasks"))
    return found[0]


def shared_by(file):
    """What tasks.json says for all tasks, once it is sure to be right."""
    shared = read_json(file)
    confirm_shared(shared)
    return shared


def pick(choices, text, id, **values):
    """The ID of the choice someone means."""
    found = next((c["id"] for c in choices if same(text, c["id"], c["name"])), None)
    if found is None:
        raise Invalid(say(id, names=names([c["id"].replace(" ", "-") for c in choices]), **values))
    return found


def property_value(p, text):
    """What someone typed as a value of a property. None takes it away."""
    if p["kind"] == "choice":
        if text == NONE and NONE not in [c["id"] for c in p["choices"]]:
            return None
        return pick(p["choices"], text, "no-choice", value=text, name=p["name"])
    if text == NONE:
        return None
    value = text
    if p["kind"] in ("number", "share"):
        try:
            value = int(text) if re.fullmatch(r"-?\d+", text) else float(text)
        except ValueError:
            pass
    if not fits(p, value):
        raise Invalid(say("wrong-kind", value=text, kind=p["kind"], name=p["name"]))
    return value


def put(command, task, shared, options):
    """Write options into an epic or task. Return the names of what changed."""
    done, own = [], {p["id"]: p for p in shared.get("properties", [])}
    for typed, value in options.items():
        plainly = {"description": "about", "branch": "branch", "pull-request": "pull_request"}.get(typed)
        if plainly:
            value, where, k = text_of(value), task, plainly
            rule = validator("task").schema["properties"][k].get("description")
            if value != NONE and rule and any([*e.path] == [k] for e in validator("task").iter_errors({**task, k: value})):
                raise Invalid(say("not-that", value=value, option=NAMES[f"--{typed}"], rule=rule))
            done.append(typed.replace("-", " "))
        else:
            p = next((p for p in own.values() if same(typed, p["id"], p["name"])), None)
            if p is None:
                raise Invalid(say("no-property", name=typed, names=names([*(("description", "branch", "pull-request")), *own])))
            if len(value) > 1:
                raise Invalid(say("once", option=f"--{typed}", command=NAMES[command]))
            value, where, k = property_value(p, text_of(value[0])), task.setdefault("properties", {}), p["id"]
            done.append(p["name"].lower())
        if value is None or plainly and value == NONE:
            where.pop(k, None)
        else:
            where[k] = value
    if not task.get("properties", True):
        del task["properties"]
    return done


def add_task(board, kind, name, options):
    need("add", options, "requested-by")
    file = tasks_file(board)
    shared, id = shared_by(file), id_for(name, options)
    own = file.with_name(f"{id}.json")
    apart = ("requested-by", "status", "assignee", "epic", "mentions", "asset", "id", *WHO)
    who = who_did(board, "add", options)
    assets = {k: [board.only(board.lookup(x, "asset")) for x in options.get(option, [])] for k, option in (("mentions", "mentions"), ("assets", "asset"))}
    if extra := [o for o in ("type", "in", "tag", "area") if o in options]:
        raise Invalid(say("no-option", command=f"{NAMES['add']} {kind}", option=NAMES[f"--{extra[0]}"]))
    task = {"format": validator("task").schema["properties"]["format"]["const"], "type": kind, "name": name,
            "status": pick(shared["statuses"], options["status"], "no-status", status=options["status"]) if "status" in options else shared["statuses"][0]["id"],
            "requested_by": board.called(options["requested-by"]),
            **({"assignee": board.user(options["assignee"])} if "assignee" in options else {}),
            **({"epic": board.lookup(options["epic"], "epic").id} if "epic" in options else {}), **{k: v for k, v in assets.items() if v}}
    put("add", task, shared, {k: v for k, v in options.items() if k not in apart})

    def new(there):
        if there is not None or own == file:
            raise Invalid(say("taken", id=id))
        return task
    board.save(Item(f"tasks/{id}", id, None, {"id": id, "detail": {"file": own.relative_to(board.project)}}, None), new, who)
    return added(board, f"tasks/{id}", task.get("about", ""))


def added(board, at, about):
    if trouble := synced(board):
        return trouble
    return [say("added", row=board.row(board.items[at])), *nudge(about)]


def add_asset(board, kind, name, options):
    need("add", options, "type", "in")
    if extra := [o for o in options if o not in ("type", "in", "tag", "area", "description", "id")]:
        raise Invalid(say("no-option", command=f"{NAMES['add']} {kind}", option=f"--{extra[0]}"))
    areas = {id: area for id, (_, area) in board.skills.items() if "area" not in options or same(options["area"], id, area["name"])}
    fitting = [(area, t) for area in areas.values() for t in area["types"] if same(options["type"], t["id"], t["name"])]
    if not fitting:
        raise Invalid(say("no-asset-type", type=options["type"], names=names([t["id"] for area in areas.values() for t in area["types"]])))
    if len(fitting) > 1:
        raise Invalid(say("several-areas", type=options["type"], names=names([area["id"] for area, _ in fitting])))
    (area, type), id = fitting[0], id_for(name, options)
    own = own_tags(board, area)
    tags = [t for t in together(area, own)["tags"] if type["id"] in t["types"]]
    folder = (board.project / options["in"] / id).resolve()
    if not folder.is_relative_to(board.project):
        raise Invalid(say("outside", folder=options["in"]))
    asset = {"format": validator("asset").schema["properties"]["format"]["const"], "area": area["id"], "type": type["id"], "id": id, "name": name}
    choose(area, own, asset, (), [pick(tags, x, "no-tag", tag=x, type=type["name"]) for x in options.get("tag", [])])
    if found := own_problems(own, asset):
        raise Invalid("\n".join(found))
    asset |= {
             **({"about": text_of(options["description"])} if "description" in options else {}), "steps": []}
    asset["steps"] = with_missing(area, asset)["steps"] or [{"stage": stages_of(area, asset)[0]["id"]}]
    status(area, asset, folder)  # refuses what breaks a rule before anything is written
    with dashboard.paused(board.project):  # nobody else can add one now, so what is free stays free
        if folder.exists() or any(has_id(file, area, id) for file in find.find(board.project)[0]):
            raise Invalid(say("taken", id=id))
        write(folder / "asset.json", json.dumps(asset, indent=2, ensure_ascii=False) + "\n")
    return added(board, f"{area['id']}.assets/{id}", asset.get("about", ""))


def has_id(file, area, id):
    """Whether this is the asset with that ID. One nobody can read has that of its folder."""
    try:
        there = records.read_asset(file)[0]
    except Invalid:
        return file.parent.name == id
    return there["area"] == area["id"] and there.get("id", file.parent.name) == id


def synced(board):
    """Sync after a change that is already saved. Returns what to say when that did not work."""
    try:
        board.sync()
    except (Invalid, OSError, SystemExit) as e:
        return [say("not-synced", text=e)]
    return []


def move(board, words, options):
    known = next((p["choices"] for p in board.feeds["project"]["collections"]["tasks"]["properties"] if p["id"] == "status"), [])
    if words[2:] and not same(words[1], "canceled", *(x for s in known for x in (s["id"], s["name"]))):  # more likely a name without quotes than a reason
        raise Invalid(say("too-many", command=NAMES["move"], words=COMMANDS["move"][0]))
    item, why = board.lookup(words[0]), text_of(words[2]) if words[2:] else None
    if item.area:
        if not same(words[1], "canceled"):
            raise Invalid(say("asset-status", name=item.record["name"]))
        return cancel(board, item, why, options)
    item = board.task(words[0], "move")
    file = board.file(item)
    shared = shared_by(file.with_name("tasks.json"))
    to = pick(shared["statuses"], words[1], "no-status", status=words[1])
    called, gone = {s["id"]: s["name"] for s in shared["statuses"]}, next(s["category"] for s in shared["statuses"] if s["id"] == to) == "canceled"
    old = []
    if gone:
        reason(why, words[1])
    elif why:
        raise Invalid(say("no-why"))
    who = who_did(board, "move", options, needed=gone)
    board.save(item, lambda task: old.append(task["status"]) or {**task, "status": to}, who)
    if old == [to]:
        return [say("already", name=item.record["name"], status=called[to])]
    if gone:
        comments.add(file, who, why, to)
    return [say("moved", name=item.record["name"], old=called.get(old[0], old[0]), new=called[to]), *synced(board)]


def reason(why, status):
    """Nothing is canceled without a reason. Who decided it has to be known too."""
    if not (why or "").strip():
        raise Invalid(say("why", status=status))


def cancel(board, item, why, options):
    reason(why, "canceled")
    file, who = board.file(item), who_did(board, "move", options, needed=True)
    if "canceled" in item.record["detail"]:
        return [say("already", name=item.record["name"], status=item.record["status"]["name"])]
    steps.changing(skill_of(board, item), file, lambda asset, _: asset.update(canceled={"who": who, "at": when(), "why": why}), board.members)
    return [say("canceled-now", name=item.record["name"]), *synced(board)]


def assign(board, words, options):
    item, nobody = board.task(words[0], "assign"), same(words[1], NOBODY)
    to = None if nobody else board.user(words[1])
    board.save(item, lambda task: {k: v for k, v in task.items() if k != "assignee"} | ({} if nobody else {"assignee": to}), who_did(board, "assign", options))
    return [say("unassigned", name=item.record["name"]) if nobody else say("assigned", name=item.record["name"], who=board.team[to]), *synced(board)]


def set_(board, words, options):
    item, changed = board.lookup(words[0]), []
    if not options:
        raise Invalid(say("nothing-to-set"))
    options = {k: [text_of(v[0]), *v[1:]] if isinstance(v, list) else text_of(v) for k, v in options.items()}
    if item.area:
        return set_asset(board, item, options)
    item = board.task(words[0], "set")
    shared = shared_by(board.file(item).with_name("tasks.json"))

    def change(task):
        changed[:] = put("set", task, shared, options)
        return task
    board.save(item, change)
    return [say("changed", name=item.record["name"], what=", ".join(changed)), *nudge(options.get("description", "")), *synced(board)]


def own_tags(board, area):
    """The tags the project adds, as tags.py has them. While its tags.json can't be read there are none, and the dashboard says why."""
    try:
        return beside(area, read_tags(board.project))[0]
    except Invalid:
        return None


def set_asset(board, item, options):
    """Its description, and the tags it has of each tag group. Everything else about it follows from its files."""
    file, area, changed = board.file(item), skill_of(board, item), []
    own = own_tags(board, area)

    def change(asset, _):
        groups = {g["id"]: (g, tags) for g, tags in choices_of(together(area, own), asset)}
        for typed, value in options.items():
            if typed in ("branch", "pull-request"):
                raise Invalid(say("asset-only-tasks", name=item.record["name"], command=NAMES[f"--{typed}"]))
            if typed == "description":
                asset.pop("about", None)
                asset |= {} if value == NONE else {"about": value}
                changed.append("description")
                continue
            group, tags = next((x for x in groups.values() if same(typed, x[0]["id"], x[0]["name"])), (None, None))
            if not group:
                raise Invalid(say("no-property", name=typed, names=names(["description", *groups])))
            if len(value) > 1 and not group.get("several"):
                raise Invalid(say("once", option=f"--{typed}", command=NAMES["set"]))
            choose(area, own, asset, [t["id"] for t in tags], [] if value == [NONE] else [pick(tags, x, "no-choice", value=x, name=group["name"]) for x in value])
            changed.append(group["name"].lower())
    steps.changing(area, file, change, board.members)
    return [say("changed", name=item.record["name"], what=", ".join(changed)), *nudge(options.get("description", "")), *synced(board)]


# ---------- make and review an asset ----------

def skill_of(board, item):
    """The area of an asset, as its skill has it."""
    if item.area not in board.skills:
        raise Invalid(say("no-skill"))
    return board.skills[item.area][1]


class Work:
    """One step of an asset that someone hands in or judges, by the stage and the part they name. Without a part it is always the whole asset, and only the stage can be worked out, when just one fits."""

    def __init__(self, board, text, options, judging):
        self.board, self.item = board, board.lookup(text, "asset")
        self.file, self.name = board.file(self.item), self.item.record["name"]
        self.area, self.asset = skill_of(board, self.item), read_json(self.file)
        if gone := self.item.record["detail"].get("canceled"):
            raise Invalid("\n".join([say("was-canceled", name=self.name, by=board.name(gone["who"]), why=gone["why"]), say("resume", id=self.item.id)]))
        stands, self.called = {s["id"]: s for s in self.item.record["detail"]["steps"]}, step_names(self.item)
        planned = {key(s): s for s in with_missing(self.area, self.asset)["steps"]}
        stage = pick(stages_of(self.area, self.asset), options["stage"], "no-stage", name=self.name, stage=options["stage"]) if "stage" in options else None
        part = pick(self.asset.get("parts", []), options["part"], "no-part", name=self.name, part=options["part"]) if "part" in options else None
        if stage:
            self.step = planned.get(f"{part}.{stage}" if part else stage)
            if not self.step and not part and not judging:  # an optional stage begins with its first files
                self.step = {"stage": stage}
            if not self.step:
                raise Invalid(say("no-step", name=self.name, step=f"{options['part']}, {options['stage']}" if part else options["stage"], names="; ".join(self.called[k] for k in planned)))
        else:
            can = [s for s in planned.values() if "files" in s or not judging]
            own, open = [s for s in can if s.get("part") == part], [s for s in can if not idle(stands[key(s)])]
            found = [s for s in own if s in open]
            if not found and part and any(finished(stands[key(s)]) for s in own):  # who names a finished part means to change it
                found = own
            if not found:
                raise Invalid("\n".join(self.nothing(judging, part, [self.called[key(s)] for s in open if "part" in s])))
            if len(found) > 1:
                raise Invalid(say("which-step", name=self.name, n=len(found), steps="; ".join(self.called[key(s)] for s in found)))
            self.step = found[0]
        self.key = key(self.step)
        self.called.setdefault(self.key, next(s["name"] for s in self.area["stages"] if s["id"] == self.step["stage"]))

    def nothing(self, judging, part, parts):
        """That the whole asset, or the part someone named, can't be handed in or judged now. For the whole it also says which parts can."""
        name = self.name
        if part:
            name = say("part-of", part=next(p["name"] for p in self.asset["parts"] if p["id"] == part), name=name)
        elif parts:
            name = say("as-a-whole", name=name)
        yield say("nothing-to-judge" if judging else "nothing-now", name=name)
        if parts and not part:
            yield say("parts-can", names="; ".join(parts))

    @property
    def title(self):
        return self.called[self.key]

    def after(self):
        """Sync, and say where the step stands now and what it needs."""
        if trouble := synced(self.board):
            return trouble
        item, asset = self.board.items[self.item.link], read_json(self.file)
        s = next(s for s in item.record["detail"]["steps"] if s["id"] == self.key)
        step = next(s for s in asset["steps"] if key(s) == self.key)
        return [say("step", step=self.title, status=s["status"].capitalize()), *needs(self.area, asset, step, s), *to_choose(item)]


def hand_in(board, words, options):
    who, work = who_did(board, "hand-in", options, needed=True), Work(board, words[0], options, False)
    changed, left, asset, stands = steps.hand_in(work.area, work.file, work.step, words[1:], who, options.get("attach", []), text_of(options["note"]) if "note" in options else None, board.members)
    revision = stands[work.key]["revision"][:steps.SHORT]
    return [say("handed-in" if changed else "same-files", name=work.name, step=work.title, revision=revision), *([say("left-out", files=", ".join(left))] if changed and left else []), *work.after()]


def renamed(evidence, places):
    """Which copies got another name, because a different file already has theirs."""
    return [say("kept-as", file=given, place=place) for given, place in zip(dict.fromkeys(evidence), places) if Path(given).name != Path(place).name]


def result(board, words, options):
    need("result", options, "revision")
    work, evidence = Work(board, words[0], options, True), options.get("evidence", [])
    fit = validations_for(work.area, work.asset, work.step)
    id = pick(fit.values(), words[1], "not-here", validation=words[1], step=work.title, name=work.name)
    outcome = pick([{"id": x, "name": x} for x in ("pass", "fail", "open")], words[2], "no-outcome", outcome=words[2])
    if fit[id]["evidence"] and not evidence:
        raise Invalid(say("no-evidence", validation=fit[id]["name"]))
    if "against" in options and not evidence:
        raise Invalid(say("alone-against"))
    who = who_did(board, "result", options)
    row = {"validation": id, **({"file": handed_file(work, options["file"])} if "file" in options else {}), **({"where": options["where"]} if "where" in options else {}), "outcome": outcome, "finding": text_of(words[3]), **({"who": who} if who else {})}
    with dashboard.paused(board.project):
        places, asset, stands = steps.record(work.area, work.file, work.step, options["revision"], row, evidence, options.get("against"), board.members)
        if who:  # the asset doesn't say who moved it when that took a review away
            own = activity.asset_files(asset)
            board.tell(work.file, {work.key: activity.asset_now(stands, own)[work.key]}, who, {work.key: own[work.key]})
    before, now = work.step.get("report", {}), next(s for s in asset["steps"] if key(s) == work.key)["report"]
    again = [say("review-again", by=board.name(before["review"]["who"]))] if "review" in before and "review" not in now and before["revision"] == now["revision"] else []
    return [say("result", name=work.name, validation=fit[id]["name"], step=work.title, outcome=outcome), *renamed(evidence, places), *again, *work.after()]


def handed_file(work, text):
    """The one file of this step someone means, by its path, its address or the end of either."""
    return one_file(work.name, [listed_as(f) for f in work.step.get("files", []) + work.step.get("attachments", [])], text)


def one_file(name, own, text):
    wanted = text.replace("\\", "/")
    found = [p for p in own if p == wanted] or [p for p in own if p.endswith(f"/{wanted}")]
    if len(found) != 1:
        raise Invalid("\n".join([say("several", name=text, n=len(found)), *found]) if found else say("no-file", name=name, file=text, names=names(own)))
    return found[0]


def review(board, words, options):
    need("review", options, "revision")
    team, kind = read_team(board.project), pick([{"id": x, "name": x} for x in ("person", "agent")], options["type"], "types-of-user", type=options["type"]) if "type" in options else None
    who, evidence = who_did(board, "review", options, needed=True), options.get("evidence", [])
    work = Work(board, words[0], options, True)
    verdict = pick([{"id": x, "name": x} for x in ("approved", "needs changes")], words[1], "no-verdict", verdict=words[1])
    if (known := member(team, who["by"])) and kind not in (None, known["type"]):
        raise Invalid(say("other-type", name=known["name"], type=known["type"]))
    if not (kind := known["type"] if known else kind):
        raise Invalid(say("person-or-agent", name=who["by"]))

    def sure(asset, step):
        """An approval that leaves the step where it is only looks like one."""
        if verdict == "approved" and (why := undercuts(work.area, asset, step, step["report"]["revision"])):
            raise Invalid(say("would-not-count", why=", ".join(why)))
    places, asset, _ = steps.review(work.area, work.file, work.step, options["revision"], {"who": who, "kind": kind, "verdict": verdict, "finding": text_of(words[2])}, evidence, sure, team)
    saw = next(s for s in asset["steps"] if key(s) == work.key)["report"]["review"]["validations"]
    called = {v["id"]: v["name"] for v in work.area["validations"]}
    return [say(verdict, name=work.name, step=work.title, by=board.name(who), covers=say("covers", names=names(called[v] for v in saw)) if saw else ""), *renamed(evidence, places), *work.after()]


# ---------- comment ----------

def comment(board, words, options):
    who = who_did(board, "comment", options, needed=True)
    item, text, more = board.lookup(words[0]), text_of(words[1]), {}
    file, step = board.file(item), None
    if "on" in options:
        if not item.area:
            raise Invalid(say("task-only-assets", name=item.record["name"], command=NAMES["--on"]))
        own = {}  # the first step that lists each file
        for step, f in listed(read_json(file)):
            if "path" in f:
                own.setdefault(f["path"], (step, f))
        path = one_file(item.record["name"], [*own], options["on"])
        (step, f), here = own[path], file.parent / path
        more = {"about": {"step": step, "path": path, "sha256": digest(here) if here.is_file() else f.get("sha256")}}
    comments.add(file, who, text, stands(item, step), options.get("file", []), **more)
    return [say("commented-on", name=item.record["name"], step=step_names(item).get(step, step)) if step else say("commented", name=item.record["name"]), *nudge(text), *synced(board)]


def stands(item, step=None):
    """Where a record stands, or one of its steps, the way a comment keeps it. None for a step that is gone."""
    return next((s["status"] for s in item.record["detail"]["steps"] if s["id"] == step), None) if step else item.record["status"]["id"]


def answering(what):
    def answer(board, words, options):
        if what == "reopen" and not words[1:]:
            return resume(board, words[0], options)
        who = who_did(board, what, options, needed=True)
        item, id, text = board.lookup(words[0]), words[1], text_of(words[2]) if words[2:] else None
        file = board.file(item)
        about = next((c.get("about", {}) for c in comments.read(file)[0] if c["id"] == id), {})
        comments.answer(file, id, what, who, text, stands(item, about.get("step")))
        return [say(what, id=id, name=item.record["name"]), *nudge(text or ""), *synced(board)]
    return answer


def resume(board, text, options):
    """Go on with an asset that was canceled. Its steps stand where they were."""
    item = board.lookup(text)
    if not item.area:
        raise Invalid(say("not-asset", name=item.record["name"]))
    file, who = board.file(item), who_did(board, "reopen", options)
    if "canceled" not in item.record["detail"]:
        raise Invalid(say("not-canceled", name=item.record["name"]))
    with dashboard.paused(board.project):
        steps.changing(skill_of(board, item), file, lambda asset, _: asset.pop("canceled") and None, board.members)
        if who:
            board.tell(file, {activity.CANCELED: None}, who)
    return [say("reopened", name=item.record["name"]), *(synced(board) or [board.row(board.items[item.link])])]


def paste(board, words, options):
    who, out, wrong = {"who": {"by": board.called(options["by"])}} if "by" in options else {}, [], []  # they were written on the page, so nothing about this session counts
    for id, rows in comments.pasted(text_in(words[0]) if words else text_of("-")):
        found = [i for i in board.items.values() if id == i.id] or [i for i in board.items.values() if id == written(i)]
        item = found[0] if found else None
        name = item.record["name"] if item else id
        try:
            if not item:
                raise Invalid("\n".join([say("unknown", name=id), *board.hidden]))
            if id == written(item):
                board.only(item)
            if len(found) > 1:
                raise Invalid("\n".join([say("several", name=id, n=len(found)), *board.rows(found)]))
            new = comments.save(board.file(item), [{**who, **r} for r in rows])
            out.append(say("pasted", name=name, what=count("new-comments", len(new)) if new else say("nothing-new")))
        except Invalid as e:
            wrong.append(say("not-pasted", name=name, text=e))
    out += synced(board)
    if wrong:
        print(*out, sep="\n")
        raise Invalid("\n".join(wrong))
    return out


# ---------- run ----------

def sync(board, words, options):
    print(say("synced", page=(board.project / "Dashboard.html").as_posix()), *board.notices, sep="\n", flush=True)
    if "watch" in options:
        try:
            dashboard.watch(board.project, board.uses)
        except KeyboardInterrupt:
            pass
    return []


RUN = {
    "find": Command(look_for, once=("collection",), flags=("all",), any=True),
    "show": Command(show, flags=("all",)),
    "add": Command(add, once=("requested-by", "description", "epic", "assignee", "status", "branch", "pull-request", "id", "type", "in", "area", "by"), many=("mentions", "asset", "tag", "info"), any=True),
    "set": Command(set_, once=("description", "branch", "pull-request"), any=True),
    "move": Command(move, once=("by",), many=("info",)),
    "assign": Command(assign, once=("by",), many=("info",)),
    "tool": Command(offered("tool"), once=("for", "stage"), any=True),
    "validation": Command(offered("validation"), once=("for", "stage"), any=True),
    "hand-in": Command(hand_in, once=("by", "stage", "part", "note"), many=("attach", "info")),
    "result": Command(result, once=("by", "revision", "file", "where", "against", "stage", "part"), many=("evidence", "info")),
    "review": Command(review, once=("by", "revision", "type", "stage", "part"), many=("evidence", "info")),
    "comment": Command(comment, once=("by", "on"), many=("file", "info")),
    **{what: Command(answering(what), once=("by",), many=("info",)) for what in comments.ANSWERS},
    "paste": Command(paste, once=("by",)),
    "sync": Command(sync, many=("use",), flags=("watch",)),
}


def place_for(name, options):
    """The project a command is for: the one it names, or the main copy of the one around this folder."""
    if "project" not in options:
        if not (project := find.project_around(Path.cwd())):
            raise Invalid(say("no-project"))
        return project
    project = Path(options.pop("project")).resolve()
    if not project.is_dir():
        raise Invalid(say("no-folder", folder=project))
    if name != "sync" and not find.shows_project(project):  # so a wrong folder never gets a dashboard
        raise Invalid(say("no-dashboard", folder=project))
    return project


def hand_over(project, argv):
    """From a worktree, the core of the main copy does the work, so one that is not merged yet never runs everyone's dashboard. Returns how that went, or None when this core is the right one."""
    here = find.worktree(dashboard.CORE)
    if not here or not project.is_relative_to(here[1]) or project.is_relative_to(here[0]):
        return None
    theirs = here[1] / dashboard.CORE.relative_to(here[0]) / "glop.py"
    if not theirs.is_file():
        raise Invalid(say("no-glop"))
    return subprocess.run([sys.executable, str(theirs), argv[0], NAMES["--project"], str(project), *argv[1:]]).returncode


def main(argv):
    if not argv or argv[0] in HELP or TYPED.get(argv[0]) == "help" and not argv[1:]:
        return help_for()
    if TYPED.get(argv[0]) == "help":  # `help tool ID` is `tool ID --help`
        argv = argv[:2] if argv[1] in HELP else [*argv[1:3], HELP[1]]
    name = TYPED.get(argv[0])
    if name not in COMMANDS:
        raise Invalid(say("no-command", name=argv[0]))
    first, rest = (argv[1:3], argv[3:]) if argv[1:2] == [NAMES["--project"]] else ([], argv[1:])
    one = name in ("tool", "validation") and rest[1:2] and rest[1] in HELP and rest[0] not in HELP  # a tool gets any later one itself
    if name == "help" or not one and {*HELP} & {*(rest[:1] if name == "tool" else rest)}:
        return help_for(name)
    words, options = parse(name, [*first, rest[0], *rest[2:]] if one else argv[1:])
    named = "project" in options
    project = place_for(name, options)
    if not named and (code := hand_over(project, argv)) is not None:
        raise SystemExit(code)
    if words and name in ("tool", "validation"):  # what a skill says about one needs no sync
        return run_tool(project, words[0], words[1:]) if name == "tool" and not one else explain(project, name, words[0])
    board = Board(project, [Path(u).resolve() for u in options.pop("use", [])])
    return "\n".join(RUN[name].run(board, words, options))


if __name__ == "__main__":
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8", errors="replace")
    try:
        if text := main(sys.argv[1:]):
            print(text)
    except (Invalid, OSError) as e:
        raise SystemExit(str(e)) from None
