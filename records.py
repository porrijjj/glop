"""Turn assets, boards and comments into records any view can show. Nothing here knows how they will look."""
import copy
import posixpath
import re
import unicodedata
from datetime import datetime
from functools import partial
from pathlib import Path
from urllib.parse import unquote
from zlib import crc32

import activity
import comments
import nesting
import task_comments
from boards import read_board
from disk import when
from info import Info, fact, updated
from media import linked
from status import Invalid, counted, current, entry, file_problems, file_status, handed_in, info_problems, key, line_endings_changed, listed, looped, loops, only_line_endings, read_json, results_for, shape, stages_of, status, validations_for, validator, with_missing, worst

COLORS = validator("team").schema["properties"]["team"]["items"]["properties"]["color"]["enum"]

# From least to most: several steps together have the first of these that any of them has. `faint` is a lighter gray than `plain`.
TONES = {"needs changes": "red", "changed": "amber", "in review": "amber", "in progress": "blue", "to do": "plain", "waiting": "faint", "done": "green"}
INVALID = {"id": "invalid", "name": "Invalid", "tone": "invalid"}  # a record with a problem that hides its status
# The same as INLINE and glop.text in the page's widgets.js, so both find the same files in a document.
INLINE = re.compile(r"(`[^`]+`)|\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*|!\[([^\]]*)\]\(([^)]+)\)|\[([^\]]+)\]\(((?:https?://|#)[^\s)]+)\)")  # 5 is the path in ![what it shows](picture.png)
STARTS = re.compile(r"#{1,4} |\s*[-*] |\s*[0-9]+\. |>|```|\|")  # a line that ends the paragraph before it
SHELF, ON_SHELF = re.compile(r"```\s*files\s*"), re.compile(r"\[[^\]]*\]\(([^)]+)\)")  # one [name](path) on each line


def choices(rows):
    return [{k: r[k] for k in ("id", "name", "about", "tone", "done", "types", "record", "page") if k in r} for r in rows]


def prop(name, kind="text", of=None, id=None, all=None, groups=None, names=False, icon=None):
    """`names` is for choices that are names of things, such as boards, and not labels. The rest are pills, each with the `icon` of its property."""
    return {"id": id or name.lower().replace(" ", "-"), "name": name, "kind": kind, **({"names": True} if names else {}), **({"icon": icon} if icon else {}), **({"all": all} if all else {}), **({"choices": choices(of)} if of is not None else {}), **({"groups": groups} if groups else {})}


def stands(rows, *groups):
    """The property of everything with a status: where it stands. Its value is on the record itself, so `rows` are all there are, in order.

    A group holds statuses people look for together. Ticking it in a filter ticks its choices.
    """
    rows = [*rows, INVALID]
    return prop("Status", "choice", rows, groups=[{"id": "not-done", "name": "Not done", "choices": [r["id"] for r in rows if not r.get("done")]}, *groups])


def stood(rows, id):
    """The status of one record, as every kind of record has it."""
    return next({k: r[k] for k in ("id", "name", "tone", "done") if k in r} for r in rows if r["id"] == id)


STATUSES = [{"id": s, "name": s.capitalize(), "tone": t, **({"done": True} if s == "done" else {})} for s, t in TONES.items()]
TOGETHER = [{"id": "needs-work", "name": "Needs work", "choices": ["needs changes", "in progress", "to do"]}, {"id": "to-review", "name": "To review", "choices": ["in review", "changed"]}]


def shown(shelf, folder, f):
    """What a page needs to show one listed file. `place` tells it from every other, so a link to another website has one too: where it is listed."""
    if "link" in f:
        return {**linked(f["link"], f.get("name")), "place": f"{shelf.place(folder)}/{f['link']}", "listed": f["link"]}
    return {**(shelf.media(folder / f["path"], f.get("name")) or {"kind": "missing", "name": f.get("name") or Path(f["path"]).name}), "listed": f["path"]}


def files(shelf, folder, rows, info=None, said=None):
    """What a page needs to show each file and to say about it. `info` knows the files it can be made from, and `said` turns a file into who handed it in."""
    rows, out = [entry(f) for f in rows], []
    info = info or Info(rows)
    for f in rows:
        m = shown(shelf, folder, f)
        out.append({**m, "info": info.of(f, m, said and said(m), lambda path: shown(shelf, folder, {"path": path}))})
    return with_pictures(out)


def asked_for(text):
    """The paths a document writes for the files among its words, and for those on its shelves. It goes line by line, the way the page draws them."""
    lines, words, shelves, i = text.replace("\r", "").split("\n"), [], [], 0

    def more(test):
        nonlocal i
        start = i
        while i < len(lines) and test(lines[i]):
            i += 1
        return lines[start:i]
    while i < len(lines):
        first, i = lines[i], i + 1
        if first.startswith("```"):
            inside, i = more(lambda x: not x.startswith("```")), i + 1
            if SHELF.fullmatch(first):
                shelves += [found[1] if (found := ON_SHELF.search(x)) else x.strip() for x in inside if x.strip()]
        elif first.startswith(">"):
            words.append(" ".join(re.sub("^> ?", "", x) for x in [first, *more(lambda x: x.startswith(">"))]))
        elif re.match(r"\|.*\|\s*$", first):
            words += [cell for row in [first, *more(lambda x: x.startswith("|"))] for cell in row.strip()[1:-1].split("|")]
        elif not first.strip() or STARTS.match(first):
            words.append(first)
        else:
            words.append(" ".join([first, *more(lambda x: x.strip() and not STARTS.match(x))]))
    return [m[5] for x in words for m in INLINE.finditer(x) if m[5]], shelves


def with_pictures(rows):
    """Give each Markdown document `shows`: the files it puts in its text or on a shelf in it, by the path written there.

    Only files listed beside it count, so a page never needs one that nobody listed. A path that leaves the folder, or another website, matches none.
    """
    beside = {posixpath.normpath(f["listed"]): dict(f) for f in rows if "link" not in f}  # copies, since two documents can show each other
    seen = {at: f for at, f in beside.items() if f["kind"] not in ("text", "file")}
    for doc in rows:
        if doc.get("markdown"):
            home, (words, shelves) = posixpath.dirname(doc["listed"]), asked_for(doc["text"])
            doc["shows"] = {w: own[at] for w, own in [*((w, beside) for w in shelves), *((w, seen) for w in words)] for p in (w, unquote(w)) if (at := posixpath.normpath(posixpath.join(home, p))) in own}
    return rows


def cover(shown):
    """The first file with something to see or hear."""
    return next((f for f in shown if f["kind"] not in ("missing", "file", "text", "web-page")), None)


def on_disk(asset, folder, shelf):
    """The asset as its files are now, so an edit after submission counts as a change. Also names those where only Git changed the line endings."""
    now, found = copy.deepcopy(asset), []
    for s in now["steps"]:
        for f in handed_in(s):
            path = folder / f["path"]
            if path.is_file():
                recorded, f["sha256"] = f["sha256"], shelf.digest(path)
                if recorded != f["sha256"] and only_line_endings(path, recorded):
                    found.append(line_endings_changed(key(s), f["path"]))
    return now, found


def changed(shelf, asset, file):
    """When the asset or any file it lists last changed."""
    marks = [shelf.look(p) for p in [file, *(file.parent / f["path"] for s in asset["steps"] for f in handed_in(s))]]
    return max((m[0] for m in marks if m), default=0) / 1e9


def compared(show, evidence, own):
    """Each reference a result names, once, with every file compared with it. `own` holds the files of the asset by path.

    A reference that is gone stays, as missing. One that is no longer what was recorded says it changed.
    """
    known, groups = {**own, **{f["path"]: f for f in evidence}}, {}
    for f in evidence:
        if "against" in f:
            groups.setdefault(f["against"], []).append(f)
    out = []
    for path, after in groups.items():
        kept = known.get(path)
        first, = show([kept]) if kept else [{"kind": "missing", "name": Path(path).name, "listed": path}]
        out.append({"reference": first, "changed": bool(kept) and first.get("sha256", kept["sha256"]) != kept["sha256"], "files": show(after)})
    return out


def outcome(rules, step, path, revision):
    """The worst that was found about one file, or None while nothing found still counts."""
    return worst(r for r in results_for(rules, step) if r.get("file", path) == path) if current(step, revision) else None


def least(steps):
    """The status of several steps together, a stage or a whole asset: the least of theirs."""
    return min((s["status"] for s in steps), key=list(TONES).index)


def stage_now(stage, steps):
    """A stage of an asset: where it stands, how many steps are planned there and how many of them are `finished`, and whether any has a file. One without a step is `optional`, and stands nowhere."""
    if not steps:
        return {**stage, "optional": True, "planned": 0, "finished": 0, "started": False}
    return {**stage, "status": least(steps), "planned": len(steps), "finished": sum(s["status"] == "done" for s in steps), "started": any(s["files"] or s["live"] for s in steps)}


def validated(show, rules, step, revision, own):
    """Every validation that applies to a step, with what it found. Results about earlier files stay visible, but have no outcome."""
    results = results_for(rules, step)

    def result(r):
        evidence = r.get("evidence", [])
        return {**{k: r[k] for k in ("validation", "file", "where", "outcome", "finding", "data") if k in r},
                "name": rules[r["validation"]]["name"], "evidence": show(evidence),
                **({"compared": pairs} if (pairs := compared(show, evidence, own)) else {})}
    out = []
    for v in rules.values():
        mine = [r for r in results if r["validation"] == v["id"]]
        out.append({**{k: v[k] for k in ("id", "name", "proves", "required")}, "outcome": worst(mine) if current(step, revision) else None, "results": [result(r) for r in mine]})
    return out


def reviewed(step, revision):
    """What the review found, in the same words as a validation, or None while there is none about these files."""
    review = step.get("report", {}).get("review")
    return {"approved": "pass", "needs changes": "fail"}[review["verdict"]] if review and current(step, revision) else None


def report(show, step, revision):
    if "report" not in step:
        return None
    review = step["report"].get("review")
    return {"current": current(step, revision), "review": {**review, "evidence": show(review.get("evidence", []))} if review else None}


def asset_record(area, asset, file, shelf, record_id, ruled):
    """One asset. A rule it breaks is shown on it instead of hiding it. `ruled` is when the area's rules last changed."""
    folder = file.parent
    shelf.look(folder / "comments.json")
    row = {"id": record_id, "kind": "asset", "name": str(asset.get("name") or folder.name), "status": INVALID, "properties": {}, "problems": []}
    now, steps, notes, unread, log = {}, None, [], False, []
    try:
        shape("asset", asset)
        now, row["problems"] = on_disk(asset, folder, shelf)
        steps, now = status(area, now), with_missing(area, now)
        row["problems"] += file_problems(counted(now, {k: s["revision"] for k, s in steps.items()}), folder, shelf.digest)
    except Invalid as e:
        row["problems"] += str(e).splitlines()
    except OSError as e:
        shelf.try_again(file)
        steps = None
        row["problems"].append(f"Could not read file: {e}")
    try:
        notes = comments.read(file)
    except Invalid as e:
        unread = True
        row["problems"] += str(e).splitlines()
    row["properties"]["comments"] = sum("resolved" not in c for c in notes)
    try:
        if steps:
            own = activity.asset_files(now)
            log = activity.keep(folder, activity.asset_now(steps, own), changed(shelf, now, file), own, activity.asset_by(now, steps), later=dict.fromkeys(activity.reopened(now, steps), ruled))
        else:  # nobody can say where its steps stand, so only show what was known before
            log = activity.read(folder)
    except (Invalid, OSError) as e:
        row["problems"].append(f"Could not update activity log: {e}")
    if not steps:
        return row, asset_events(area, now, row, log, notes)

    stages = stages_of(area, asset)
    order = [s["id"] for s in stages]
    own, info, handed = {f["path"]: f for s in asset["steps"] for f in handed_in(s)}, Info([f for _, f in listed(asset)], area.get("file_properties", [])), activity.handed_in(log)
    detail, show = [], partial(files, shelf, folder, info=info)
    for s in now["steps"]:
        k, rules = key(s), validations_for(area, asset, s)
        revision = steps[k]["revision"]
        # Read together, so a document can show a file that is listed beside it as an attachment, or the other way round.
        by = [fact("maker", "Handed in by", "text", s["maker"])] if "files" in s else []
        by += [fact("handed-in", "Handed in", "time", handed[k])] if "files" in s and k in handed else []
        given = [{**f, "outcome": outcome(rules, s, f["listed"], revision), "status": file_status(rules, s, f["listed"], revision, steps[k]["status"])} for f in show(handed_in(s), said=lambda _: by)]
        main = len(s.get("files", []))
        detail.append({
            "id": k, "part": s.get("part"), "stage": s["stage"], **steps[k], "maker": s.get("maker"), **({"note": s["note"]} if "note" in s else {}),
            "inherited": k in asset.get("fork", {}).get("inherited", {}),
            "files": given[:main], "attachments": given[main:],
            "live": [{**f, "outcome": None} for f in show(s.get("live", []), said=lambda m: [*([fact("maker", "Made by", "text", s["maker"])] if "maker" in s else []), *updated(m)])],
            "validations": validated(show, rules, s, revision, own),
            "reviewed": reviewed(s, revision), "report": report(show, s, revision), **({"data": s["data"]} if "data" in s else {})})
    done = sum(s["status"] == "done" for s in detail)
    now_at, along = least(detail), [stage_now(g, [s for s in detail if s["stage"] == g["id"]]) for g in stages]
    about = [g for g in along if g.get("status") == now_at][-1 if now_at == "done" else 0]  # the stage its status is about
    started = [s for s in detail if s["files"] or s["live"]]
    newest = sorted(started, key=lambda s: (-order.index(s["stage"]), s["part"] is not None))  # the whole asset before its parts
    picture = cover(f for s in newest for f in s["live"] + s["files"])
    row["properties"] |= {"type": asset["type"], "tags": asset.get("tags", []), "progress": done / len(detail), "stage": about["id"]}
    row["status"] = stood(STATUSES, now_at)
    row["at"] = max([f["at"] for s in started for f in s["live"] + s["files"] + s["attachments"] if "at" in f], default=None) or when(file.stat().st_mtime)
    if picture:
        row["cover"] = picture
    if "about" in asset:
        row["about"] = asset["about"]
    row["detail"] = {"file": file.as_posix(), "stages": along, "parts": asset.get("parts", []), "steps": detail, "comments": notes, **({"commentsUnknown": True} if unread else {}),
                     **({"fork": {**asset["fork"], "stageName": next(s["name"] for s in area["stages"] if s["id"] == asset["fork"]["stage"])}} if "fork" in asset else {}),
                     **({"data": asset["data"]} if "data" in asset else {})}
    return row, asset_events(area, asset, row, log, notes)


def step_name(area, asset, k):
    """A step in words: its stage, after the part it belongs to if it has one."""
    part, _, stage = k.rpartition(".")
    parts = {p["id"]: p["name"] for p in asset.get("parts", [])}
    stages = {s["id"]: s["name"] for s in area["stages"]}
    return (f"{parts.get(part, part)}, " if part else "") + stages.get(stage, stage)


def utc(at):
    """People and agents may write any time zone. Views compare times as text."""
    try:
        return when(datetime.fromisoformat(at).timestamp())
    except (ValueError, OSError, OverflowError):  # a day that does not exist
        return at


def event(owner, n, at, name, kind, by=None, about=None, files=None, tone="plain", status=None, whom=None):
    """`status` is where its asset or task stood then, as the entry itself says. Its color wins over `tone`. `whom` is the member its name ends with, by link."""
    return {"id": f"{owner}#{n}", "kind": "event", "name": name, "at": utc(at), "tone": status["tone"] if status else tone, **({"status": status} if status else {}), "properties": {"kind": kind, **({"by": by} if by else {})},
            **({"about": about} if about else {}), **({"files": files} if files else {}), **({"whom": whom} if whom else {})}


DATES = [prop("Updated", "date", id="at"), prop("Created", "date", id="created")]  # every record keeps these itself
KINDS = [{"id": k, "name": n} for k, n in (("moved", "Status change"), ("assigned", "Assignee change"), ("updated", "File update"), ("plan", "Plan change"), ("comment", "Comment"))]
EVENT_PROPERTIES = [prop("Event", "choice", KINDS, id="kind", all="All activity", names=True), prop("By")]


def asset_events(area, asset, row, log, notes):
    """Everything that happened to an asset. It may be empty when its own file breaks a rule."""
    out = []

    def then(s):
        """A status as an entry has it. The log says approved where the step is done."""
        s = "done" if s == "approved" else s
        return stood(STATUSES, s) if s in TONES else None
    if log:
        fork = asset.get("fork")
        out.append(event(row["id"], 0, log[0]["at"], f"Forked from {fork['origin']['name']}" if fork else "Asset added", "plan"))
    for n, r, what in activity.moves(log):
        step = step_name(area, asset, r["of"])
        said = {"moved": r["to"], "updated": "files updated", "added": "added to plan", "removed": "removed from plan"}[what]
        out.append(event(row["id"], n, r["at"], f"{step}: {said}", what if what in ("moved", "updated") else "plan", r.get("by"),
                         tone="blue" if what == "updated" else "plain", status=then(r["to"]) if what == "moved" else None))
    for s in row.get("detail", {"steps": []})["steps"]:  # only the newest export, so a busy maker does not fill the log
        newest = max((f["at"] for f in s["live"] if "at" in f), default=None)
        if newest:
            out.append(event(row["id"], s["id"] + ".live", newest, f"{step_name(area, asset, s['id'])}: file updated", "updated", s["maker"], tone="blue"))
    for c in notes:
        n = f"comment.{c['id']}"  # people choose a comment's id, so it could be the number of a line in the log
        out.append(event(row["id"], n, c["at"], f"Comment on {step_name(area, asset, c['step'])}", "comment", c["by"], c["text"], status=then(c.get("status"))))
        out += [event(row["id"], f"{n}.{i}", r["at"], f"Reply on {step_name(area, asset, c['step'])}", "comment", r["by"], r["text"], status=then(r.get("status"))) for i, r in enumerate(c.get("replies", []))]
        if "resolved" in c:
            out.append(event(row["id"], n + ".resolved", c["resolved"]["at"], f"Resolved comment on {step_name(area, asset, c['step'])}", "comment", c["resolved"]["by"], c["resolved"]["text"], status=then(c["resolved"].get("status"))))
    return out


def newest_first(events):
    """Events of the same second stay in the order they happened."""
    return sorted(reversed(events), key=lambda e: e["at"], reverse=True)


def log_of(name, rows, extra=()):
    """The log as a collection of its own. Each event says what it is about, so any view can filter it."""
    events = [{**e, "mentions": [f"{collection}/{owner['id']}"],
               "properties": {**e["properties"], "of": owner["name"], **more}} for collection, owner, more, events in rows for e in events]
    events.sort(key=lambda e: e["at"], reverse=True)
    return {"name": name, "properties": [*EVENT_PROPERTIES, prop("Of"), *extra], "records": events[:500]}


def link_forks(rows):
    """Say which origins are here. One that leads back to the fork itself would never end, so it is dropped."""
    here = {r["id"]: r for r in rows}
    origins = {r["id"]: r["detail"]["fork"]["origin"]["id"] for r in rows if "fork" in r.get("detail", {})}
    for ring in loops({k: [at] for k, at in origins.items()}):
        for n, id in enumerate(ring):
            row = here[id]
            row["problems"].append(looped([here[k]["name"] for k in ring[n:] + ring[:n]]))
            del row["detail"]["fork"], origins[id]
            for s in row["detail"]["steps"]:
                s["inherited"] = False
    for id, at in origins.items():
        here[id]["detail"]["fork"]["origin"]["known"] = at in here


def stage_records(prefix, rows):
    """The stages of every asset, each a record of its own that opens the asset there. One nobody has started has nothing to open."""
    out = []
    for r in rows:
        for g in r.get("detail", {}).get("stages", []):
            steps = [s for s in r["detail"]["steps"] if s["stage"] == g["id"]]
            at = max((f["at"] for s in steps for f in s["live"] + s["files"] + s["attachments"] if "at" in f), default=None)
            out.append({"id": f"{r['id']}/{g['id']}", "kind": "stage", "name": g["name"], "properties": {}, "opens": f"{prefix}.assets/{r['id']}?step={g['id']}" if g["started"] else None,
                        **({"status": stood(STATUSES, g["status"])} if "status" in g else {}), **({"at": at} if at else {})})
    return out


def area_collections(area, folder, found, shelf):
    """Everything one area shows. `folder` is where its own files are, and `found` is every asset.json in the project."""
    rows, logs, taken = [], [], set()
    prefix, ruled = area["id"], (shelf.look(folder / "area.json") or [0])[0] / 1e9
    for file in sorted(found, key=lambda f: (len(f.parts), f)):
        try:
            raw = read_json(file)
            if raw.get("area") != area["id"]:
                continue
            record_id = str(raw.get("id", file.parent.name))
        except (Invalid, AttributeError):
            continue
        if record_id in taken:  # a copied folder keeps its id, so show both
            record_id = next(f"{record_id}~{n}" for n in range(2, 10**6) if f"{record_id}~{n}" not in taken)
        taken.add(record_id)
        shelf.look(file)
        row, events = asset_record(area, raw, file, shelf, record_id, ruled)
        row["activity"] = newest_first(events)
        if events:
            row["created"] = row["activity"][-1]["at"]
        rows.append(row)
        logs.append((f"{prefix}.assets", row, {}, row["activity"]))
    link_forks(rows)
    stages = [{"id": s["id"], "name": s["name"], "types": [t["id"] for t in area["types"] if s["id"] in t["stages"]]} for s in area["stages"]]
    kinds = [prop("Type", "choice", area["types"], icon="type"), prop("Tags", "choice", area["tags"], icon="tag")]
    assets = {"name": "Assets", "shows": ["status", "stage", "comments", "at"], "records": rows, "properties": [
        stands(STATUSES, *TOGETHER), *kinds, prop("Stage", "choice", stages, icon="stage"), prop("Progress", "share"),
        prop("Comments", "number"), *DATES]}

    info = Info([entry(f) for r in area["validations"] + area["tools"] for f in r.get("files", [])], area.get("file_properties", []))

    def table(name, kind, items, about, extra, also, shown):
        rows = []
        for r in items:
            row = {"id": r["id"], "kind": kind, "name": r["name"], "about": r[about], "properties": {"type": r["types"], "tags": r.get("tags", []), "stages": r["stages"], **also(r)}}
            if r.get("files"):
                row["files"] = files(shelf, folder, r["files"], info)
                if picture := cover(row["files"]):
                    row["cover"] = picture
            rows.append(row)
        return {"name": name, "about": about.capitalize(), "shows": shown, "properties": [*kinds, prop("Stage", "choice", stages, id="stages", icon="stage"), *extra], "records": rows}
    return {
        "assets": assets, "activity": log_of("Activity", logs),
        "stages": {"name": "Stages", "properties": [stands(STATUSES), DATES[0]], "records": stage_records(prefix, rows)},
        "validations": table("Validations", "validation", area["validations"], "proves",
                              [prop("Requirement", "choice", [{"id": "yes", "name": "Required"}, {"id": "no", "name": "Optional"}], id="needed", icon="requirement", all="Required and optional"),
                               prop("Runs on", "choice", [{"id": "whole", "name": "Whole asset"}, {"id": "part", "name": "Parts"}], id="on", icon="scope", all="Whole asset and parts")],
                              lambda r: {"needed": "yes" if r["required"] else "no", "on": r["on"]}, ["needed", "on", "type", "stages", "tags"]),
        "tools": table("Tools", "tool", area["tools"], "use", [prop("Run")], lambda r: {"run": r["run"]}, ["type", "stages", "tags"])}


def stages_under(prefix, found):
    """What the stages of an area sit under, as their assets say."""
    rows, known = [], {}
    for r in found["assets"]["records"]:
        known[f"{prefix}.assets/{r['id']}"] = ("asset", r["name"])
        rows.append((f"{prefix}.assets/{r['id']}", "asset", r["name"], {"steps": [f"{prefix}.{r['id']}/{g['id']}" for g in r.get("detail", {}).get("stages", [])]}))
    known |= {f"{prefix}.stages/{r['id']}": ("stage", r["name"]) for r in found["stages"]["records"]}
    return nesting.arrange(rows, known)[0]


def letters(name):
    """The two letters in someone's picture: the first of their first two words, or the first two of a single word. A letter keeps the marks written on it."""
    words, at = [], None
    for c in unicodedata.normalize("NFC", name):
        if c.isalnum():
            if at is None:
                words.append([])
            words[-1].append(at := c)
        elif at and unicodedata.category(c)[0] == "M":
            words[-1][-1] += c
        else:
            at = None
    first = [w[0] for w in words[:2]] if len(words) > 1 else (words or [[*name.strip()]])[0][:2]
    return "".join(up if len(up := x.upper()) == len(x) else x for x in first)


def face(member):
    """How the picture of a member looks. Its shape comes from what they are."""
    return {"letters": letters(member["name"]), "color": member.get("color") or COLORS[crc32(member["id"].encode()) % len(COLORS)]}


def works(rows, under):
    """What each member is working on: {member: [whatever sits under them that is not done]}, all by link and what changed last first."""
    out, ways = {}, [w["id"] for w in nesting.KINDS["parents"] if w.get("works")]
    for r in sorted(rows, key=lambda r: r.get("at", ""), reverse=True):
        at = nesting.link("task", r["id"])
        for p in {p for w in ways for p in under.get(at, {}).get(w, [])} if not r["status"].get("done") else ():
            out.setdefault(p, []).append(at)
    return out


def team_collection(team, tasks, under, refused):
    """The people and agents of a project, each a record, in the order of its team.json."""
    rows, doing = [], works(tasks, under)
    for m in team:
        at = nesting.link("member", m["id"])
        rows.append({"id": m["id"], "kind": "member", "name": m["name"], "about": m["about"], "problems": refused.get(at, []), "face": face(m), "works": doing.get(at, []),
                     "properties": {"is": m["is"], **({"lead": m["lead"]} if "lead" in under.get(at, {}) else {})}})
    return {"name": "Team", "shows": [], "records": rows, "properties": [
        prop("Type", "choice", nesting.KIND["member"]["sorts"], id="is", icon="type"), prop("Led by", "choice", members(team), id="lead", names=True)]}


def members(team):
    sorts = {s["id"]: s["name"] for s in nesting.KIND["member"]["sorts"]}
    return [{"id": m["id"], "name": m["name"], "about": f"{sorts[m['is']]}. {m['about']}", "record": nesting.link("member", m["id"])} for m in team]


def project_collections(project, found, shelf, team=(), assets=()):
    """Every epic and task, and the team. Where an epic or task stands is the column someone put it in, so the columns of its board are its statuses, and each board says its own.

    `assets` maps the link of every asset in the project to its name. Returns the collections, the boards, what sits under what, and notices.
    """
    who = "{}/assignee".format  # how the log names who has a task. No task can be called that, since it is a file name
    rows, boards, columns, props, logs, notices, read = [], [], {}, {}, [], [], []
    for file in sorted(found):
        folder = file.parent
        place = folder.relative_to(project).as_posix()
        marks = [shelf.look(f) for f in folder.glob("*.json")]
        try:
            board, tasks = read_board(file)
        except Invalid as e:
            notices.append(f"Skipped board in {place}: {e}")
            continue
        notices += [f"Invalid task {k} on {board['name']}: {t}" for k, t in tasks.items() if isinstance(t, Invalid)]
        if lost := sorted(d.name for d in (folder / "comments").glob("*") if d.is_dir() and d.name not in tasks):
            notices.append(f"Comments on {board['name']} without their task: {', '.join(lost)}. If a task got a new file name, rename its folder in comments too.")
        if any(b["id"] == board["id"] for _, b, _, _ in read):
            notices.append(f"Duplicate board ID {board['id']}. Skipped board in {place}.")
            continue
        read.append((folder, board, tasks, marks))

    link, everything = nesting.link, [(f"{b['id']}/{k}", t) for _, b, tasks, _ in read for k, t in tasks.items()]
    saved = [*((link(t["kind"], k), t["kind"], t["name"], t) for k, t in everything if not isinstance(t, Invalid)), *((link("member", m["id"]), "member", m["name"], m) for m in team)]
    known = {at: ("asset", name) for at, name in dict(assets).items()} | {link("task", k): (None, k) for k, t in everything if isinstance(t, Invalid)} | {at: (kind, name) for at, kind, name, _ in saved}
    under, refused = nesting.arrange(saved, known)
    people, named = {m["id"]: m["name"] for m in team}, {m["name"].casefold(): link("member", m["id"]) for m in team}

    for folder, board, tasks, marks in read:
        own = [{"tone": "plain", **c} for c in board["columns"]]
        boards.append({**board, "status": stands(own)})
        for c in own:
            columns.setdefault(c["id"], c)
        for p in board.get("properties", []):
            seen = props.setdefault(p["id"], copy.deepcopy(p))
            seen.setdefault("choices", []).extend(c for c in p.get("choices", []) if c["id"] not in [k["id"] for k in seen["choices"]])
        good = {k: t for k, t in tasks.items() if not isinstance(t, Invalid)}
        log = []
        try:
            newest = max([m[0] / 1e9 for m in marks if m] + [folder.stat().st_mtime])  # the folder's own time shows when a task was deleted
            now = {k: t["column"] for k, t in good.items()} | {who(k): t["assignee"] for k, t in good.items() if "assignee" in t}
            log = activity.keep(folder, now, newest, unclear={x for k in tasks if k not in good for x in (k, who(k))})
        except (Invalid, OSError) as e:
            notices.append(f"Could not update activity log for {board['name']}: {e}")
        moved = {}  # by task, so the log is read once
        for i, r, what in activity.moves(log):
            moved.setdefault(r["of"], []).append((i, r, what))

        def then(id):
            """The column a task was in, also one the board no longer has."""
            return stood([*own, {"id": id, "name": id, "tone": "plain"}], id)
        for k, t in tasks.items():
            row = {"id": f"{board['id']}/{k}", "name": k, "status": INVALID, "properties": {"board": board["id"], "board/status": f"{board['id']}/invalid"}, "problems": []}
            if isinstance(t, Invalid):
                rows.append({**row, "problems": str(t).splitlines()})
                continue
            at = link(t["kind"], row["id"])
            above = under.get(at, {})
            file = folder / f"{k}.json"
            for f in (home := task_comments.home(file)), *home.glob("*.json"):
                shelf.look(f)
            written, problems = task_comments.read(file)
            all_files = [entry(f) for r in (t, *written) for f in r.get("files", [])]
            info = Info(all_files)
            notes = [event(row["id"], c["id"], c["at"], "Comment", "comment", c["by"], c["text"], files(shelf, folder, c.get("files", []), info), status=then(c["status"])) for c in written]
            moves = [event(row["id"], i, r["at"], f"{'Added to' if what == 'added' else 'Moved to'} {then(r['to'])['name']}", "plan" if what == "added" else "moved", status=then(r["to"]))
                     for i, r, what in moved.get(k, []) if r["to"]]
            given = [event(row["id"], i, r["at"], f"Assigned to {people.get(r['to'], r['to'])}" if r["to"] else "Assignee removed", "assigned", whom=link("member", r["to"]) if r["to"] in people else None) for i, r, _ in moved.get(who(k), [])]
            events = newest_first(notes + moves + given)
            listed = files(shelf, folder, t.get("files", []), info)
            picture = cover([*(f for e in events for f in reversed(e.get("files", []))), *listed])
            row.update(kind=t["kind"], name=t["name"], status=stood(own, t["column"]), files=listed, activity=events, mentions=[link("asset", a) for a in t.get("mentions", [])],
                       problems=[*refused.get(at, []), *problems, *info_problems([(t["name"], f) for f in all_files], "task")],
                       detail={"file": file.as_posix(), "comments": [{"id": c["id"]} for c in written]},
                       properties={"board": board["id"], "board/status": f"{board['id']}/{t['column']}", "requested-by": t["requested_by"], **{f: t[f] for f in ("assignee", "epic") if f in above}, **({"branch": t["branch"]} if "branch" in t else {}),
                                   **({"pull-request": {"link": t["pull_request"], "name": "#" + t["pull_request"].rsplit("/", 1)[1]}} if "pull_request" in t else {}), **t.get("properties", {})})
            dates = [e["at"] for e in events] or [activity.began(log, k)]
            if dates[0]:
                row["at"] = dates[0]
                row["created"] = min(filter(None, [dates[-1], activity.began(log, k)]))
            if "about" in t:
                row["about"] = t["about"]
            if picture:
                row["cover"] = picture
            rows.append(row)
            logs.append(("tasks", row, {"board": board["id"]}, events))
    for p in props.values():
        if p["kind"] != "choice":
            p.pop("choices", None)
    which = prop("Board", "choice", [{**b, "page": f"tasks/board-{b['id']}"} for b in boards], names=True)

    def said(name, id, **more):
        """What tasks say in words of their own. The words that are there are its choices, so nobody keeps a list."""
        return prop(name, "choice", [{"id": v, "name": v, **({"record": known} if (known := named.get(v.casefold())) else {})} for v in sorted({r["properties"][id] for r in rows if id in r["properties"]}, key=str.casefold)], id=id, names=True, **more)
    epics = [{"id": r["id"], "name": r["name"], "record": link("epic", r["id"])} for r in rows if r.get("kind") == "epic"]
    tasks = {"name": "Tasks", "shows": ["status", "assignee", *(p["id"] for p in props.values() if p["kind"] in ("date", "choice")), "at"], "records": rows, "properties": [
        stands(columns.values()), prop("Assignee", "choice", members(team), names=True), prop("Epic", "choice", epics, names=True), prop("Progress", "share"),
        said("Requested by", "requested-by", all="All requesters"), *props.values(), said("Branch", "branch"), prop("Pull request", "link"), which, *DATES]}
    return {"tasks": tasks, "tasks.activity": log_of("Tasks", logs, [which]), "team": team_collection(team, rows, under, refused)}, boards, under, notices
