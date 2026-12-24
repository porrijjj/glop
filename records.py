"""Turn assets, boards and comments into records any view can show. Nothing here knows how they will look."""
import copy
import posixpath
import re
from datetime import datetime
from functools import partial
from pathlib import Path
from urllib.parse import unquote

import activity
import comments
import task_comments
from boards import read_board
from disk import when
from info import Info, fact, updated
from media import linked
from status import Invalid, counted, current, entry, file_problems, file_status, handed_in, info_problems, key, line_endings_changed, listed, only_line_endings, read_json, results_for, shape, stages_of, status, validations_for, with_missing, worst

# From least to most: several steps together have the first of these that any of them has. `faint` is a lighter gray than `plain`.
TONES = {"needs changes": "red", "changed": "amber", "in review": "amber", "in progress": "blue", "to do": "plain", "waiting": "faint", "done": "green"}
INVALID = {"id": "invalid", "name": "Invalid", "tone": "invalid"}  # a record with a problem that hides its status
PICTURE = re.compile(r"!\[[^\]]*\]\(([^)]+)\)")  # ![what it shows](picture.png), as the page reads it
SHELF = re.compile(r"^```[ \t]*files[ \t]*\n(.*?)(?:^```|\Z)", re.MULTILINE | re.DOTALL)  # a file shelf in the text, one [name](path) on each line
LINE = re.compile(r"^[ \t]*\[[^\]]*\]\(([^)]+)\)[ \t]*$", re.MULTILINE)
CODE = re.compile(r"^```.*?(?:^```|\Z)|`[^`]+`", re.MULTILINE | re.DOTALL)


def choices(rows):
    return [{k: r[k] for k in ("id", "name", "about", "tone", "done", "types") if k in r} for r in rows]


def prop(name, kind="text", of=None, id=None, all=None, groups=None, names=False, always=False):
    """`names` is for choices that are names of things, such as boards, and not labels. With `always` a group stays when nothing is in it."""
    return {"id": id or name.lower().replace(" ", "-"), "name": name, "kind": kind, **({"names": True} if names else {}), **({"always": True} if always else {}), **({"all": all} if all else {}), **({"choices": choices(of)} if of is not None else {}), **({"groups": groups} if groups else {})}


def stands(rows, *groups):
    """The property every asset and task has: where it stands. Its value is on the record itself, so `rows` are all there are, in order.

    A group holds statuses people look for together. Ticking it in a filter ticks its choices.
    """
    rows = [*rows, INVALID]
    return prop("Status", "choice", rows, groups=[{"id": "not-done", "name": "Not done", "choices": [r["id"] for r in rows if not r.get("done")]}, *groups])


def stood(rows, id):
    """The status of one record, as every kind of record has it."""
    return next({k: r[k] for k in ("id", "name", "tone")} for r in rows if r["id"] == id)


STATUSES = [{"id": s, "name": s.capitalize(), "tone": t, **({"done": True} if s == "done" else {})} for s, t in TONES.items()]
TOGETHER = [{"id": "needs-work", "name": "Needs work", "choices": ["needs changes", "in progress", "to do"]}, {"id": "to-review", "name": "To review", "choices": ["in review", "changed"]}]


def shown(shelf, folder, f):
    if "link" in f:
        return {**linked(f["link"], f.get("name")), "listed": f["link"]}
    return {**(shelf.media(folder / f["path"], f.get("name")) or {"kind": "missing", "name": f.get("name") or Path(f["path"]).name}), "listed": f["path"]}


def files(shelf, folder, rows, info=None, said=None):
    """What a page needs to show each file and to say about it. `info` knows the files it can be made from, and `said` turns a file into who handed it in."""
    rows, out = [entry(f) for f in rows], []
    info = info or Info(rows)
    for f in rows:
        m = shown(shelf, folder, f)
        out.append({**m, "info": info.of(f, m, said and said(m), lambda path: shown(shelf, folder, {"path": path}))})
    return with_pictures(out)


def with_pictures(rows):
    """Give each Markdown document `shows`: the files it puts in its text or on a shelf in it, by the path written there.

    Only files listed beside it count, so a page never needs one that nobody listed. A path that leaves the folder, or another website, matches none.
    """
    beside = {posixpath.normpath(f["listed"]): dict(f) for f in rows if "link" not in f}  # copies, since two documents can show each other
    seen = {at: f for at, f in beside.items() if f["kind"] not in ("text", "file")}
    for doc in rows:
        if doc.get("markdown"):
            home, text = posixpath.dirname(doc["listed"]), doc["text"].replace("\r\n", "\n")
            written = [(w, beside) for shelf in SHELF.findall(text) for w in LINE.findall(shelf)] + [(w, seen) for w in PICTURE.findall(CODE.sub("", text))]
            doc["shows"] = {w: own[at] for w, own in written for p in (w, unquote(w)) if (at := posixpath.normpath(posixpath.join(home, p))) in own}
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


def asset_record(area, asset, file, shelf, record_id):
    """One asset. A rule it breaks is shown on it instead of hiding it."""
    folder = file.parent
    shelf.look(folder / "comments.json")
    row = {"id": record_id, "name": str(asset.get("name") or folder.name), "status": INVALID, "properties": {}, "problems": []}
    now, steps, notes, log = {}, None, [], []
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
        row["problems"] += str(e).splitlines()
    row["properties"]["comments"] = sum("resolved" not in c for c in notes)
    try:
        if steps:
            own = activity.asset_files(now)
            log = activity.keep(folder, activity.asset_now(steps, own), changed(shelf, now, file), own, activity.asset_by(now, steps))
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
    row["detail"] = {"file": file.as_posix(), "stages": along, "parts": asset.get("parts", []), "steps": detail, "comments": notes,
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


def event(owner, n, at, name, kind, by=None, about=None, files=None, tone="plain", status=None):
    """`status` is where its asset or task stood then, as the entry itself says. Its color wins over `tone`."""
    return {"id": f"{owner}#{n}", "name": name, "at": utc(at), "tone": status["tone"] if status else tone, **({"status": status} if status else {}), "properties": {"kind": kind, **({"by": by} if by else {})},
            **({"about": about} if about else {}), **({"files": files} if files else {})}


DATES = [prop("Updated", "date", id="at"), prop("Created", "date", id="created")]  # every record keeps these itself
KINDS = [{"id": k, "name": n} for k, n in (("moved", "Status change"), ("assigned", "Assignee change"), ("updated", "File update"), ("plan", "Plan change"), ("comment", "Comment"))]
EVENT_PROPERTIES = [prop("Event", "choice", KINDS, id="kind", all="All activity"), prop("By")]


def asset_events(area, asset, row, log, notes):
    """Everything that happened to an asset. It may be empty when its own file breaks a rule."""
    out = []

    def then(s):
        """A status as an entry has it. The log says approved where the step is done."""
        s = "done" if s == "approved" else s
        return stood(STATUSES, s) if s in TONES else None
    if log:
        fork = asset.get("fork")
        out.append(event(row["id"], 0, log[0]["at"], f"Forked from {fork['parent']['name']}" if fork else "Asset added", "plan"))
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
    events = [{**e, "links": [f"{collection}/{owner['id']}"],
               "properties": {**e["properties"], "of": owner["name"], **more}} for collection, owner, more, events in rows for e in events]
    events.sort(key=lambda e: e["at"], reverse=True)
    return {"name": name, "type": "event", "properties": [*EVENT_PROPERTIES, prop("Of"), *extra], "records": events[:500]}


def link_forks(rows):
    """Say which parents are here. Parents that lead back to the asset itself would never end, so those links are dropped."""
    parents = {r["id"]: r["detail"]["fork"]["parent"]["id"] for r in rows if "fork" in r.get("detail", {})}

    def leads_back(id):
        seen, at = set(), parents[id]
        while at in parents and at != id and at not in seen:
            seen.add(at)
            at = parents[at]
        return at == id
    for row in rows:
        if row["id"] not in parents:
            continue
        if leads_back(row["id"]):
            row["problems"].append("Fork: parent chain loops back to this asset. Fix the parent in asset.json.")
            del row["detail"]["fork"]
            for s in row["detail"]["steps"]:
                s["inherited"] = False
        else:
            row["detail"]["fork"]["parent"]["known"] = any(r["id"] == parents[row["id"]] for r in rows)


def area_collections(area, folder, found, shelf):
    """Everything one area shows. `folder` is where its own files are, and `found` is every asset.json in the project."""
    rows, logs, taken = [], [], set()
    prefix = area["id"]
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
        row, events = asset_record(area, raw, file, shelf, record_id)
        row["activity"] = newest_first(events)
        if events:
            row["created"] = row["activity"][-1]["at"]
        rows.append(row)
        logs.append((f"{prefix}.assets", row, {}, row["activity"]))
    link_forks(rows)
    stages = [{"id": s["id"], "name": s["name"], "types": [t["id"] for t in area["types"] if s["id"] in t["stages"]]} for s in area["stages"]]
    kinds = [prop("Type", "choice", area["types"]), prop("Tags", "choice", area["tags"])]
    assets = {"name": "Assets", "type": "asset", "records": rows, "properties": [
        stands(STATUSES, *TOGETHER), *kinds, prop("Stage", "choice", stages), prop("Progress", "share"),
        prop("Comments", "number"), *DATES]}

    info = Info([entry(f) for r in area["validations"] + area["tools"] for f in r.get("files", [])], area.get("file_properties", []))

    def table(name, type_, items, about, extra, also):
        rows = []
        for r in items:
            row = {"id": r["id"], "name": r["name"], "about": r[about], "properties": {"type": r["types"], "tags": r.get("tags", []), "stages": r["stages"], **also(r)}}
            if r.get("files"):
                row["files"] = files(shelf, folder, r["files"], info)
                if picture := cover(row["files"]):
                    row["cover"] = picture
            rows.append(row)
        return {"name": name, "type": type_, "about": about.capitalize(), "properties": [*kinds, prop("Stage", "choice", stages, id="stages"), *extra], "records": rows}
    return {
        "assets": assets, "activity": log_of("Activity", logs),
        "validations": table("Validations", "validation", area["validations"], "proves",
                              [prop("Requirement", "choice", [{"id": "yes", "name": "Required"}, {"id": "no", "name": "Optional"}], id="needed", all="Required and optional"),
                               prop("Runs on", "choice", [{"id": "whole", "name": "Whole asset"}, {"id": "part", "name": "Parts"}], id="on", all="Whole asset and parts")],
                              lambda r: {"needed": "yes" if r["required"] else "no", "on": r["on"]}),
        "tools": table("Tools", "tool", area["tools"], "use", [prop("Run")], lambda r: {"run": r["run"]})}


def board_collections(project, found, shelf, team=()):
    """Every task. Where one stands is the column someone put it in, so the columns of its board are its statuses, and each board says its own."""
    who = "{}/assignee".format  # how the log names who has a task. No task can be called that, since it is a file name
    rows, boards, columns, props, logs, notices = [], [], {}, {}, [], []
    for file in sorted(found):
        folder = file.parent
        place = folder.relative_to(project).as_posix()
        marks = [shelf.look(f) for f in folder.glob("*.json")]
        try:
            board, tasks = read_board(file, team)
        except Invalid as e:
            notices.append(f"Skipped board in {place}: {e}")
            continue
        notices += [f"Invalid task {k} on {board['name']}: {t}" for k, t in tasks.items() if isinstance(t, Invalid)]
        if lost := sorted(d.name for d in (folder / "comments").glob("*") if d.is_dir() and d.name not in tasks):
            notices.append(f"Comments on {board['name']} without their task: {', '.join(lost)}. If a task got a new file name, rename its folder in comments too.")
        if any(b["id"] == board["id"] for b in boards):
            notices.append(f"Duplicate board ID {board['id']}. Skipped board in {place}.")
            continue
        own = [{"tone": "plain", **c} for c in board["columns"]]
        boards.append({**board, "status": stands(own)})
        for c in own:
            columns.setdefault(c["id"], c)
        for p in board.get("properties", []):
            known = props.setdefault(p["id"], copy.deepcopy(p))
            known.setdefault("choices", []).extend(c for c in p.get("choices", []) if c["id"] not in [k["id"] for k in known["choices"]])
        good = {k: t for k, t in tasks.items() if not isinstance(t, Invalid)}
        log = []
        try:
            newest = max([m[0] / 1e9 for m in marks if m] + [folder.stat().st_mtime])  # the folder's own time shows when a task was deleted
            now = {k: t["column"] for k, t in good.items()} | {who(k): t["assignee"] for k, t in good.items() if "assignee" in t}
            log = activity.keep(folder, now, newest, unclear={x for k in tasks if k not in good for x in (k, who(k))})
        except (Invalid, OSError) as e:
            notices.append(f"Could not update activity log for {board['name']}: {e}")

        def then(id):
            """The column a task was in, also one the board no longer has."""
            return stood([*own, {"id": id, "name": id, "tone": "plain"}], id)
        for k, t in tasks.items():
            row = {"id": f"{board['id']}/{k}", "name": k, "status": INVALID, "properties": {"board": board["id"], "board/status": f"{board['id']}/invalid"}, "problems": []}
            if isinstance(t, Invalid):
                rows.append({**row, "problems": str(t).splitlines()})
                continue
            steps = [(utc(r["at"]), i, r, what) for i, r, what in activity.moves(log) if r["of"] == k and r["to"]]
            file = folder / f"{k}.json"
            for f in (home := task_comments.home(file)), *home.glob("*.json"):
                shelf.look(f)
            written, row["problems"] = task_comments.read(file)
            all_files = [entry(f) for r in (t, *written) for f in r.get("files", [])]
            row["problems"] += info_problems([(t["name"], f) for f in all_files], "task")
            info = Info(all_files)
            notes = [event(row["id"], c["id"], c["at"], "Comment", "comment", c["by"], c["text"], files(shelf, folder, c.get("files", []), info), status=then(c["status"])) for c in written]
            moves = [event(row["id"], i, r["at"], f"{'Added to' if what == 'added' else 'Moved to'} {then(r['to'])['name']}", "plan" if what == "added" else "moved", status=then(r["to"]))
                     for _, i, r, what in steps]
            given = [event(row["id"], i, r["at"], f"Assigned to {r['to']}" if r["to"] else "Assignee removed", "assigned") for i, r, _ in activity.moves(log) if r["of"] == who(k)]
            events = newest_first(notes + moves + given)
            listed = files(shelf, folder, t.get("files", []), info)
            picture = cover([*(f for e in events for f in reversed(e.get("files", []))), *listed])
            row.update(name=t["name"], status=stood(own, t["column"]), files=listed, activity=events, links=[a.replace(".", ".assets/", 1) for a in t.get("assets", [])],
                       detail={"file": file.as_posix(), "comments": [{"id": c["id"]} for c in written]},
                       properties={"board": board["id"], "board/status": f"{board['id']}/{t['column']}", "requested-by": t["requested_by"], **{k: t[k] for k in ("assignee", "branch") if k in t},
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
    which = prop("Board", "choice", boards, names=True)

    def said(name, id, **more):
        """What tasks say in words of their own. The words that are there are its choices, so nobody keeps a list."""
        return prop(name, "choice", [{"id": v, "name": v} for v in sorted({r["properties"][id] for r in rows if id in r["properties"]}, key=str.casefold)], id=id, names=True, **more)
    assignee = prop("Assignee", "choice", [{"id": m["name"], "name": m["name"], "about": f"{m['kind'].capitalize()}. {m['about']}"} for m in team], names=True, always=True)
    tasks = {"name": "Tasks", "type": "task", "records": rows, "properties": [
        stands(columns.values()), assignee, said("Requested by", "requested-by", all="All requesters"), *props.values(), said("Branch", "branch"), prop("Pull request", "link"), which, *DATES]}
    return {"tasks": tasks, "tasks.activity": log_of("Tasks", logs, [which])}, boards, notices
