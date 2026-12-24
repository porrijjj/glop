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
from boards import read_board, task_files
from disk import when
from info import Info, fact, updated
from media import linked
from status import Invalid, counted, current, entry, file_problems, file_status, handed_in, key, line_endings_changed, listed, only_line_endings, read_json, results_for, shape, stages_of, status, validations_for, with_missing, worst

# From least to most: several steps together have the first of these that any of them has. `faint` is a lighter gray than `plain`.
TONES = {"needs changes": "red", "changed": "amber", "in review": "amber", "in progress": "blue", "to do": "plain", "waiting": "faint", "done": "green"}
# Statuses people look for together: ticking one of these in a filter ticks its choices. `invalid` is a record with a problem that hides its status.
GROUPS = [{"id": "not-done", "name": "Not done", "choices": [*(s for s in TONES if s != "done"), "invalid"]},
          {"id": "needs-work", "name": "Needs work", "choices": ["needs changes", "in progress", "to do"]}, {"id": "to-review", "name": "To review", "choices": ["in review", "changed"]}]
# The same as INLINE and glop.text in the page's widgets.js, so both find the same files in a document.
INLINE = re.compile(r"(`[^`]+`)|\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*|!\[([^\]]*)\]\(([^)]+)\)|\[([^\]]+)\]\(((?:https?://|#)[^\s)]+)\)")  # 5 is the path in ![what it shows](picture.png)
STARTS = re.compile(r"#{1,4} |\s*[-*] |\s*[0-9]+\. |>|```|\|")  # a line that ends the paragraph before it
SHELF, ON_SHELF = re.compile(r"```\s*files\s*"), re.compile(r"\[[^\]]*\]\(([^)]+)\)")  # one [name](path) on each line


def choices(rows):
    return [{k: r[k] for k in ("id", "name", "tone", "types") if k in r} for r in rows]


def prop(name, kind="text", of=None, id=None, all=None, groups=None):
    return {"id": id or name.lower().replace(" ", "-"), "name": name, "kind": kind, **({"all": all} if all else {}), **({"choices": choices(of)} if of is not None else {}), **({"groups": groups} if groups else {})}


STATUSES = [{"id": s, "name": s.capitalize(), "tone": t} for s, t in TONES.items()]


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
    row = {"id": record_id, "name": str(asset.get("name") or folder.name), "properties": {}, "problems": []}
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
    stands, along = least(detail), [stage_now(g, [s for s in detail if s["stage"] == g["id"]]) for g in stages]
    about = [g for g in along if g.get("status") == stands][-1 if stands == "done" else 0]  # the stage its status is about
    started = [s for s in detail if s["files"] or s["live"]]
    newest = sorted(started, key=lambda s: (-order.index(s["stage"]), s["part"] is not None))  # the whole asset before its parts
    picture = cover(f for s in newest for f in s["live"] + s["files"])
    row["properties"] |= {"type": asset["type"], "tags": asset.get("tags", []), "status": stands, "progress": done / len(detail), "stage": about["id"]}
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


def event(owner, n, at, name, kind, by=None, about=None, files=None, tone="plain"):
    return {"id": f"{owner}#{n}", "name": name, "at": utc(at), "tone": tone, "properties": {"kind": kind, **({"by": by} if by else {})},
            **({"about": about} if about else {}), **({"files": files} if files else {})}


DATES = [prop("Updated", "date", id="at"), prop("Created", "date", id="created")]  # every record keeps these itself
KINDS = [{"id": k, "name": n} for k, n in (("moved", "Status change"), ("updated", "File update"), ("plan", "Plan change"), ("comment", "Comment"), ("note", "Note"))]
EVENT_PROPERTIES = [prop("Event", "choice", KINDS, id="kind", all="All activity"), prop("By")]


def asset_events(area, asset, row, log, notes):
    """Everything that happened to an asset. It may be empty when its own file breaks a rule."""
    out = []
    if log:
        fork = asset.get("fork")
        out.append(event(row["id"], 0, log[0]["at"], f"Forked from {fork['parent']['name']}" if fork else "Asset added", "plan"))
    for n, r, what in activity.moves(log):
        step = step_name(area, asset, r["of"])
        said = {"moved": r["to"], "updated": "files updated", "added": "added to plan", "removed": "removed from plan"}[what]
        out.append(event(row["id"], n, r["at"], f"{step}: {said}", what if what in ("moved", "updated") else "plan", r.get("by"),
                         tone={**TONES, "approved": TONES["done"]}.get(r["to"], "plain") if what == "moved" else "blue" if what == "updated" else "plain"))
    for s in row.get("detail", {"steps": []})["steps"]:  # only the newest export, so a busy maker does not fill the log
        newest = max((f["at"] for f in s["live"] if "at" in f), default=None)
        if newest:
            out.append(event(row["id"], s["id"] + ".live", newest, f"{step_name(area, asset, s['id'])}: file updated", "updated", s["maker"], tone="blue"))
    for c in notes:
        n = f"comment.{c['id']}"  # people choose a comment's id, so it could be the number of a line in the log
        out.append(event(row["id"], n, c["at"], f"Comment on {step_name(area, asset, c['step'])}", "comment", c["by"], c["text"], tone="amber"))
        out += [event(row["id"], f"{n}.{i}", r["at"], f"Reply on {step_name(area, asset, c['step'])}", "comment", r["by"], r["text"], tone="amber") for i, r in enumerate(c.get("replies", []))]
        if "resolved" in c:
            out.append(event(row["id"], n + ".resolved", c["resolved"]["at"], f"Resolved comment on {step_name(area, asset, c['step'])}", "comment", c["resolved"]["by"], c["resolved"]["text"], tone="green"))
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
    kinds = [prop("Type", "choice", area["types"]), prop("Tags", "choice", area["tags"])]
    assets = {"name": "Assets", "type": "asset", "records": rows, "properties": [
        prop("Status", "choice", STATUSES, groups=GROUPS), *kinds, prop("Stage", "choice", stages), prop("Progress", "share"),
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


def board_collections(project, found, shelf):
    rows, boards, columns, props, logs, notices = [], [], {}, {}, [], []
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
        if any(b["id"] == board["id"] for b in boards):
            notices.append(f"Duplicate board ID {board['id']}. Skipped board in {place}.")
            continue
        boards.append(board)
        for c in board["columns"]:
            columns.setdefault(c["id"], c)
        for p in board.get("properties", []):
            known = props.setdefault(p["id"], copy.deepcopy(p))
            known.setdefault("choices", []).extend(c for c in p.get("choices", []) if c["id"] not in [k["id"] for k in known["choices"]])
        good = {k: t for k, t in tasks.items() if not isinstance(t, Invalid)}
        log = []
        try:
            newest = max([m[0] / 1e9 for m in marks if m] + [folder.stat().st_mtime])  # the folder's own time shows when a task was deleted
            log = activity.keep(folder, {k: t["column"] for k, t in good.items()}, newest, unclear=tasks)
        except (Invalid, OSError) as e:
            notices.append(f"Could not update activity log for {board['name']}: {e}")
        names = {c["id"]: c["name"] for c in board["columns"]}
        tones = {c["id"]: c.get("tone", "plain") for c in board["columns"]}
        for k, t in tasks.items():
            row = {"id": f"{board['id']}/{k}", "name": k, "properties": {"board": board["id"]}, "problems": []}
            if isinstance(t, Invalid):
                rows.append({**row, "problems": str(t).splitlines()})
                continue
            steps = [(utc(r["at"]), i, r, what) for i, r, what in activity.moves(log) if r["of"] == k and r["to"]]

            def tone(at):
                """The colour of the column the task was in then. A note older than the log takes the first one known."""
                first = t["column"] if not steps else steps[0][2]["to"] if steps[0][3] == "added" else None
                return tones.get(next((r["to"] for then, _, r, _ in reversed(steps) if then <= utc(at)), first), "plain")
            info = Info(task_files(t))
            notes = [event(row["id"], f"n{i}", a["at"], a["title"], "note", a["by"], a.get("text"), files(shelf, folder, a.get("files", []), info), tone(a["at"])) for i, a in enumerate(t.get("activity", []))]
            moves = [event(row["id"], i, r["at"], f"{'Added to' if what == 'added' else 'Moved to'} {names.get(r['to'], r['to'])}", "plan" if what == "added" else "moved", tone=tones.get(r["to"], "plain"))
                     for _, i, r, what in steps]
            events = newest_first(notes + moves)
            own = files(shelf, folder, t.get("files", []), info)
            picture = cover([*(f for e in events for f in reversed(e.get("files", []))), *own])
            row.update(name=t["name"], files=own, activity=events, links=[a.replace(".", ".assets/", 1) for a in t.get("assets", [])],
                       properties={"board": board["id"], "column": t["column"], "board/column": f"{board['id']}/{t['column']}", **t.get("properties", {})})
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
    which = prop("Board", "choice", boards)
    tasks = {"name": "Tasks", "type": "task", "records": rows, "properties": [prop("Column", "choice", columns.values()), *props.values(), which, *DATES]}
    return {"tasks": tasks, "tasks.activity": log_of("Tasks", logs, [which])}, boards, notices
