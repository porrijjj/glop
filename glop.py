"""The `glop` command: find and update a project's tasks, epics and assets by name. `python glop.py help` lists what it can do.

It answers from the dashboard's own data, which it syncs first, so the two always say the same. Every rule is in the files it calls.
Its names and sentences are in words.py.
"""
import json
import re
import subprocess
import sys
from collections import namedtuple
from datetime import date, datetime
from difflib import SequenceMatcher
from pathlib import Path

import comments
import dashboard
import find
import records
import task_comments
from calculate import finished
from disk import when, write
from nesting import TYPES, a, link
from status import Invalid, confirm_area, digest, fits, key, listed, names, notes, read_json, stages_of, status, tools_for, validations_for, validator, with_missing
from tasks import confirm_shared, save_task
from words import COMMANDS, NAMES, NOBODY, NONE, count, help_for, say

MOST = 20  # rows in a list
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
    return plain(text).replace(" ", "") in [plain(o).replace(" ", "") for o in others]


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
    if len(words) > len(takes) and name not in ("find", "tool"):
        raise Invalid(say("too-many", command=called, words=COMMANDS[name][0]) if takes else say("takes-nothing", command=called, word=words[0]))
    return words, {k: v if v is True or k in command.many or k not in known else v[0] for k, v in options.items()}


def need(name, options, *wanted):
    for option in wanted:
        if option not in options:
            raise Invalid(say("needs", command=NAMES[name], option=NAMES[f"--{option}"]))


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


def newest(rows):
    """What is not done first, then what changed last."""
    return sorted(rows, key=lambda i: (not finished(i.record), i.record.get("at", "")), reverse=True)


class Board:
    """Everything on a project's dashboard, up to date."""

    def __init__(self, project, uses=()):
        self.project, self.uses = project, [*dashboard.own_skill(), *uses]
        self.sync()

    def sync(self):
        _, self.notices = dashboard.publish_everyone(self.project, self.uses)
        self.feeds = dashboard.read_feeds(self.project / "dashboard")
        if "project" not in self.feeds:
            raise Invalid(say("other-version"))
        own = self.feeds["project"]["collections"]
        self.team = {r["id"]: r["name"] for r in own["team"]["records"]}
        self.areas = {id: f["name"] for id, f in self.feeds.items() if f.get("area") and "assets" in f["collections"]}
        self.under = {child: ways for f in self.feeds.values() for child, ways in f["under"].items()}
        rows = [Item(f"tasks/{r['id']}", r["id"], None, r, own["tasks"]) for r in own["tasks"]["records"]]
        for area in self.areas:
            c = self.feeds[area]["collections"]["assets"]
            rows += [Item(f"{area}.assets/{r['id']}", f"{area}.{r['id']}", area, r, c) for r in c["records"]]
        self.items = {i.link: i for i in newest(rows)}
        # What skills add with data.py. A record there goes by its address on the dashboard, since any name can also be that of a task.
        self.added = {f"{id}.{name}": newest(Item(f"{id}.{name}/{r['id']}", f"{id}.{name}/{r['id']}", None, r, c) for r in c["records"])
                      for id, f in self.feeds.items() if id != "project" for name, c in f["collections"].items() if not (f["area"] and name in records.AREA_HAS)}
        self.skills = skills(self.project)

    def collection(self, text):
        """The records of a collection a skill adds."""
        if text not in self.added:
            raise Invalid(say("no-collection", name=text, names=names(self.added)) if self.added else say("no-collections"))
        return self.added[text]

    def one_added(self, text):
        """The record of such a collection that has this address, or None when it is not an address there."""
        rows = self.added.get(text.partition("/")[0]) if "/" in text else None
        if rows is None:
            return None
        if found := next((i for i in rows if i.id == text), None):
            return found
        raise nearest(text, {i.id: [i.record["id"], i.record["name"]] for i in rows}, text.partition("/")[2])

    def save(self, item, change):
        """Change the file of an epic or task."""
        known = {f"team/{id}": ("user", name) for id, name in self.team.items()} | {i.link: (i.record.get("type"), i.record["name"]) for i in self.items.values()}
        return save_task(Path(item.record["detail"]["file"]), change, known)

    def lookup(self, text, *types):
        """The one record with this name or ID, or the only one of these types it is enough for."""
        if self.one_added(text):
            raise Invalid(say("only-shown", name=text))
        rows = [i for i in self.items.values() if not types or i.record.get("type") in types]
        exact = [i for i in rows if text == i.id] or [i for i in rows if same(text, i.record["id"], i.record["name"])]
        found = exact or [i for i in rows if plain(text) and all(w in plain(f"{i.id} {i.record['name']}") for w in plain(text).split())]
        if len(found) == 1:
            return found[0]
        if found:
            raise Invalid("\n".join([say("several", name=text, n=len(found)), *self.rows(found)]))
        if types and any(same(text, i.id, i.record["id"], i.record["name"]) for i in self.items.values()):
            raise Invalid(say("wrong-type", name=text, type=" or ".join(map(a, types))))
        raise nearest(text, {i.id: [i.id, i.record["id"], i.record["name"]] for i in rows})

    def task(self, text, command):
        """The epic or task with this name. Its file has to be readable, or there is nothing to change."""
        item = self.lookup(text)
        if item.area:
            raise Invalid(say("asset-status", name=item.record["name"]) if command == "move" else say("asset-only-tasks", name=item.record["name"], command=NAMES[command]))
        if "type" not in item.record:
            raise Invalid("\n".join([self.row(item), *(say("problem", text=p) for p in item.record["problems"])]))
        return item

    def user(self, text):
        """The ID of someone on the team."""
        for id, name in self.team.items():
            if same(text, id, name):
                return id
        raise Invalid(say("no-user", name=text, names=names(self.team) or NOBODY))

    def called(self, text):
        """The name of whoever this is. Someone who is not on the team keeps the name as it was written."""
        return next((name for id, name in self.team.items() if same(text, id, name)), text)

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
            raise Invalid(say("no-property", name=typed, names=ids) if ids else say("no-properties"))
        picked = {c["id"] for text in wanted for p in about for c in p["choices"] if same(text, c["id"], c["name"])}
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
    return board.rows([i for i in rows if all_in(" ".join(words), said(i))], all) or [say("nothing")]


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
        first.append(say("requested", who=own["requested-by"]))
    if r.get("type") != "epic" and (above := board.chosen(item, "epic")):
        first.append(say("epic", names=", ".join(above)))
    facts = " ".join([*([", ".join(found) + "."] if (found := list(own_facts(board, item))) else []), *([say("branch", branch=own["branch"])] if "branch" in own else []),
                      *([say("pull-request", link=own["pull-request"]["link"])] if "pull-request" in own else [])])
    head = [r["name"], *([" ".join(first)] if first else []), *([facts] if facts else []), *(say("problem", text=p) for p in r.get("problems", []))]
    parts = [head, [r["about"]] if "about" in r else [], *(show_added if added else show_asset if item.area else show_task)(board, item, all)]
    return "\n\n".join("\n".join(p) for p in parts if p).split("\n")


def own_facts(board, item):
    """The properties a project or an area gave a record. A choice says enough by itself, and anything else needs its name."""
    said_before = {"type", "status", "assignee", "requested-by", "epic", "branch", "pull-request", "stage", "progress", "open-work", "comments", "at", "created"}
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
    file = Path(r["detail"]["file"])
    task, (written, _) = read_json(file), task_comments.read(file)
    below = [i for i in board.items.values() if r["type"] == "epic" and item.link in board.under.get(i.link, {}).get("epic", [])]
    left = [i for i in below if not finished(i.record)]
    yield [say("done-of", done=len(below) - len(left), all=len(below)), *board.rows(below if all else left, all)] if below else []
    about = [id if link("asset", id) in board.items else say("missing", id=id) for id in task.get("mentions", [])]
    yield [say("about", assets=", ".join(about))] if about else []
    # A comment on a task can't be resolved yet, so the newest one stands for those still open.
    told = [say("comment", by=c["by"], date=day(c["at"]), text=c["text"]) for c in reversed(written)]
    files = [*task.get("files", []), *(f for c in written for f in c.get("files", []))]
    yield [*(told if all else told[:1]), *tail(("older", len(told) - 1), ("files", len(files)), all=all)]
    yield files_in(file.parent, files) if all else []


def step_names(item):
    """What each step of an asset is called, by its ID."""
    detail = item.record["detail"]
    return {s["id"]: records.step_name(detail, detail, s["id"]) for s in detail["steps"]}


def show_asset(board, item, all):
    r = item.record
    if "steps" not in r["detail"]:  # its file breaks a rule, so nobody can say more
        return
    file, steps = Path(r["detail"]["file"]), r["detail"]["steps"]
    asset, called = read_json(file), step_names(item)
    area = board.skills[item.area][1] if item.area in board.skills else None
    whole = {key(s): s for s in with_missing(area, asset)["steps"]} if area else {}
    lines = []
    for s in steps:
        if idle(s):
            continue
        lines.append(say("step", step=called[s["id"]], status=s["status"].capitalize()))
        if s["status"] == "needs changes":
            review = (s["report"] or {}).get("review")
            if review and review["verdict"] == "needs changes":
                lines += inside(say("review", by=review["by"], text=review["finding"]))
            for v in s["validations"]:
                lines += [line for x in v["results"] if x["outcome"] != "pass" for line in inside(say("result", validation=v["name"], outcome=x["outcome"], text=x["finding"]))]
        elif area:
            lines += [line for n in notes(area, asset, whole[s["id"]], s) for line in inside(n[0].upper() + n[1:])]
        if "note" in s:
            lines += inside(say("note", text=s["note"]))
    for what, those in (("waiting", [s for s in steps if idle(s) and not finished(s)]), ("finished", [s for s in steps if finished(s)])):
        if found := [called[s["id"]] for s in those]:
            lines.append(say(what, steps="; ".join(found)))
    yield lines
    if area and (now := Now(board, item)).steps:
        optional = [v["id"] for v in now.validations if not v["required"]]
        yield [say("tools-now", stages=now.stages, ids=", ".join(t["id"] for t in now.tools), name=item.id)] if now.tools else []
        yield [say("validations-now", stages=now.stages), *(say("validation", id=v["id"], needs=needs_of(v), proves=re.split(r"(?<=[.!?])\s", v["proves"])[0]) for v in now.validations if v["required"]),
               *([say("optional-now", ids=", ".join(optional), name=item.id)] if optional else [])] if now.validations else []
    rows = sorted(comments.read(file), key=lambda c: datetime.fromisoformat(c["at"]), reverse=True)
    settled = [c for c in rows if "resolved" in c]
    files = [f for _, f in listed(asset)]
    yield [*(line for c in rows if all or "resolved" not in c for line in on_file(file, c)), *tail(("settled", len(settled)), ("files", len({f.get("path") or f["link"] for f in files})), all=all)]
    yield files_in(file.parent, files) if all else []


def inside(text):
    return [f"  {line}" for line in text.split("\n") if line.strip()]


def on_file(file, c):
    """A comment on a file with its answers. The spot is said without where it was seen from, since nobody acts on that."""
    path = file.parent / c["file"]["path"]
    name = path.name if path.is_file() and digest(path) == c["file"]["sha256"] else say("changed-since", file=path.name)
    spot = {k: v for k, v in c.get("spot", {}).items() if k != "camera"}
    yield say("at-spot" if spot else "on-file", id=c["id"], by=c["by"], file=name, text=c["text"], **({"spot": comments.place(spot)} if spot else {}))
    for r in c.get("replies", []):
        yield from inside(say("answer", by=r["by"], text=r["text"]))
    if "resolved" in c:
        yield from inside(say("resolved", by=c["resolved"]["by"], text=c["resolved"]["text"]))


# ---------- tools and validations ----------

class Now:
    """The steps of an asset that something can be done on now, or all of one stage, with the tools and validations for them."""

    def __init__(self, board, item, stage=None):
        self.area, asset = board.skills[item.area][1], read_json(asset_file(item))
        own = stages_of(self.area, asset)
        if stage:
            stage = pick(own, stage, "no-stage", name=item.record["name"], stage=stage)
        self.stand = {s["id"]: s for s in item.record["detail"]["steps"]}
        self.steps = [s for s in with_missing(self.area, asset)["steps"] if (s["stage"] == stage if stage else not idle(self.stand[key(s)]))]
        if stage and not self.steps:  # an optional one that has not begun
            self.steps = [{"stage": stage}]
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
        raise Invalid(say(id, names=names([c["id"] for c in choices]), **values))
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
    apart = ("requested-by", "status", "assignee", "epic", "mentions", "asset", "id")
    assets = {k: [board.lookup(x, "asset").id for x in options.get(option, [])] for k, option in (("mentions", "mentions"), ("assets", "asset"))}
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
    board.save(Item(f"tasks/{id}", id, None, {"detail": {"file": own}}, None), new)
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
    tags = [t for t in area["tags"] if type["id"] in t["types"]]
    if options.get("tag") and not tags:
        raise Invalid(say("no-tags", type=type["name"]))
    folder = (board.project / options["in"] / id).resolve()
    if not folder.is_relative_to(board.project):
        raise Invalid(say("outside", folder=options["in"]))
    if folder.exists() or f"{area['id']}.assets/{id}" in board.items:
        raise Invalid(say("taken", id=id))
    asset = {"format": validator("asset").schema["properties"]["format"]["const"], "area": area["id"], "type": type["id"], "id": id, "name": name,
             **({"tags": [pick(tags, x, "no-tag", tag=x, type=type["name"]) for x in options["tag"]]} if "tag" in options else {}),
             **({"about": text_of(options["description"])} if "description" in options else {}), "steps": []}
    asset["steps"] = with_missing(area, asset)["steps"] or [{"stage": stages_of(area, asset)[0]["id"]}]
    status(area, asset, folder)  # refuses what breaks a rule before anything is written
    write(folder / "asset.json", json.dumps(asset, indent=2, ensure_ascii=False) + "\n")
    return added(board, f"{area['id']}.assets/{id}", asset.get("about", ""))


def synced(board):
    """Sync after a change that is already saved. Returns what to say when that did not work."""
    try:
        board.sync()
    except (Invalid, OSError, SystemExit) as e:
        return [say("not-synced", text=e)]
    return []


def move(board, words, options):
    item = board.task(words[0], "move")
    shared = shared_by(Path(item.record["detail"]["file"]).with_name("tasks.json"))
    to, called = pick(shared["statuses"], words[1], "no-status", status=words[1]), {s["id"]: s["name"] for s in shared["statuses"]}
    old = []
    board.save(item, lambda task: old.append(task["status"]) or {**task, "status": to})
    if old == [to]:
        return [say("already", name=item.record["name"], status=called[to])]
    return [say("moved", name=item.record["name"], old=called.get(old[0], old[0]), new=called[to]), *synced(board)]


def assign(board, words, options):
    item, nobody = board.task(words[0], "assign"), same(words[1], NOBODY)
    who = None if nobody else board.user(words[1])
    board.save(item, lambda task: {k: v for k, v in task.items() if k != "assignee"} | ({} if nobody else {"assignee": who}))
    return [say("unassigned", name=item.record["name"]) if nobody else say("assigned", name=item.record["name"], who=board.team[who]), *synced(board)]


def set_(board, words, options):
    item, changed = board.task(words[0], "set"), []
    if not options:
        raise Invalid(say("nothing-to-set"))
    options = {k: [text_of(v[0]), *v[1:]] if isinstance(v, list) else text_of(v) for k, v in options.items()}
    shared = shared_by(Path(item.record["detail"]["file"]).with_name("tasks.json"))

    def change(task):
        changed[:] = put("set", task, shared, options)
        return task
    board.save(item, change)
    return [say("changed", name=item.record["name"], what=", ".join(changed)), *nudge(options.get("description", "")), *synced(board)]


# ---------- comment ----------

def comment(board, words, options):
    need("comment", options, "by")
    item, text, by = board.lookup(words[0]), text_of(words[1]), board.called(options["by"])
    if not item.area:
        if "on" in options:
            raise Invalid(say("task-only-assets", name=item.record["name"], command=NAMES["--on"]))
        task_comments.add(board.task(words[0], "comment").record["detail"]["file"], by, text, options.get("file", []))
        return [say("commented", name=item.record["name"]), *nudge(text), *synced(board)]
    if "file" in options:
        raise Invalid(say("asset-only-tasks", name=item.record["name"], command=NAMES["--file"]))
    need("comment", options, "on")
    file = asset_file(item)
    asset, wanted = read_json(file), options["on"].replace("\\", "/")
    own = {}  # the first step that lists each file
    for step, f in listed(asset):
        if "path" in f:
            own.setdefault(f["path"], (step, f))
    found = [p for p in own if p == wanted] or [p for p in own if p.endswith(f"/{wanted}")]
    if len(found) != 1:
        raise Invalid("\n".join([say("several", name=options["on"], n=len(found)), *found]) if found else say("no-file", name=item.record["name"], file=options["on"], names=names(own) or NONE))
    (step, f), path = own[found[0]], file.parent / found[0]
    stands = next((s["status"] for s in item.record["detail"].get("steps", []) if s["id"] == step), None)
    at = when()
    row = {"id": comments.new_id(at), "step": step, "file": {"path": found[0], "sha256": digest(path) if path.is_file() else f.get("sha256")}, "at": at, "text": text, **({"status": stands} if stands else {})}
    comments.add(file, [row], by)
    return [say("commented-on", name=item.record["name"], step=step_names(item).get(step, step) if "steps" in item.record["detail"] else step), *nudge(text), *synced(board)]


def asset_file(item):
    """The file of an asset, or Invalid with what is wrong with it."""
    if "file" not in item.record["detail"]:
        raise Invalid("\n".join([item.record["name"], *(say("problem", text=p) for p in item.record["problems"])]))
    return Path(item.record["detail"]["file"])


def answering(what):
    def answer(board, words, options):
        need(what, options, "by")
        item, id, text = board.lookup(words[0]), words[1], text_of(words[2])
        if not item.area:
            raise Invalid(say("task-only-assets", name=item.record["name"], command=NAMES[what]))
        file = asset_file(item)
        step = next((c["step"] for c in comments.read(file) if c["id"] == id), None)
        stands = next((s["status"] for s in item.record["detail"].get("steps", []) if s["id"] == step), None)
        comments.answer(file, id, what, board.called(options["by"]), text, stands)
        return [say(what, id=id, name=item.record["name"]), *nudge(text), *synced(board)]
    return answer


def paste(board, words, options):
    by, out, wrong = board.called(options.get("by", "Reviewer")), [], []
    for type, id, rows in comments.pasted(text_of("-")):
        item = next((i for i in board.items.values() if i.id == id and bool(i.area) == (type == "asset")), None)
        name = item.record["name"] if item else id
        try:
            if not item:
                raise Invalid(say("unknown", name=id))
            if item.area:
                new, answers = map(len, comments.add(asset_file(item), rows, by))
            else:
                new, answers = len(task_comments.paste(item.record["detail"]["file"], rows, by)), 0
            said = [count(what, n) for what, n in (("new-comments", new), ("new-answers", answers)) if n]
            out.append(say("pasted", name=name, what=", ".join(said) or say("nothing-new")))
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
    "add": Command(add, once=("requested-by", "description", "epic", "assignee", "status", "branch", "pull-request", "id", "type", "in", "area"), many=("mentions", "asset", "tag"), any=True),
    "set": Command(set_, once=("description", "branch", "pull-request"), any=True),
    "move": Command(move),
    "assign": Command(assign),
    "tool": Command(offered("tool"), once=("for", "stage"), any=True),
    "validation": Command(offered("validation"), once=("for", "stage"), any=True),
    "comment": Command(comment, once=("by", "on"), many=("file",)),
    **{what: Command(answering(what), once=("by",)) for what in comments.ANSWERS},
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
        raise Invalid(say("no-project"))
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
