"""Turn assets, boards, comments and loose files into records any view can show. Nothing here knows how they will look."""
import copy
import posixpath
import re
from datetime import datetime
from pathlib import Path
from urllib.parse import unquote

import activity
import comments
from boards import read_board
from disk import when
from media import linked
from status import Invalid, confirm_format, counted, current, file_problems, file_status, handed_in, key, line_endings_changed, only_line_endings, read_json, results_for, shape, stages_of, status, validations_for, worst

TONES = {"needs changes": "red", "changed": "amber", "in review": "amber", "ready": "blue", "waiting": "plain", "approved": "green"}
PICTURE = re.compile(r"!\[[^\]]*\]\(([^)]+)\)")  # ![what it shows](picture.png), as the page reads it
CODE = re.compile(r"^```.*?(?:^```|\Z)|`[^`]+`", re.MULTILINE | re.DOTALL)
NEWEST = 200


def choices(rows):
    return [{k: r[k] for k in ("id", "name", "tone", "types") if k in r} for r in rows]


def prop(name, kind="text", of=None, id=None, all=None):
    return {"id": id or name.lower().replace(" ", "-"), "name": name, "kind": kind, **({"all": all} if all else {}), **({"choices": choices(of)} if of is not None else {})}


STATUSES = [{"id": s, "name": s.capitalize(), "tone": t} for s, t in TONES.items()]


def files(shelf, folder, rows):
    out = []
    for f in rows:
        f = {"path": f} if isinstance(f, str) else f
        name = f.get("name")
        if "link" in f:
            out.append({**linked(f["link"], name), "listed": f["link"]})
            continue
        m = shelf.media(folder / f["path"], name)
        out.append({**(m or {"kind": "missing", "name": name or Path(f["path"]).name}), "listed": f["path"]})
    return with_pictures(out)


def with_pictures(rows):
    """Give each Markdown document `shows`: the files it puts in its text, by the path written there.

    Only files listed beside it count, so a page never needs one that nobody listed. A path that leaves the folder, or another website, matches none.
    """
    beside = {posixpath.normpath(f["listed"]): f for f in rows if "link" not in f and f["kind"] not in ("text", "file")}
    for doc in rows:
        if doc.get("markdown"):
            home, written = posixpath.dirname(doc["listed"]), PICTURE.findall(CODE.sub("", doc["text"].replace("\r\n", "\n")))
            doc["shows"] = {w: beside[at] for w in written for p in (w, unquote(w)) if (at := posixpath.normpath(posixpath.join(home, p))) in beside}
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


def compared(shelf, folder, evidence, listed):
    """Each reference a result names, once, with every file compared with it. `listed` holds the files of the asset by path.

    A reference that is gone stays, as missing. One that is no longer what was recorded says it changed.
    """
    known, groups = {**listed, **{f["path"]: f for f in evidence}}, {}
    for f in evidence:
        if "against" in f:
            groups.setdefault(f["against"], []).append(f)
    out = []
    for path, own in groups.items():
        kept = known.get(path)
        shown, = files(shelf, folder, [kept]) if kept else [{"kind": "missing", "name": Path(path).name, "listed": path}]
        out.append({"reference": shown, "changed": bool(kept) and shown.get("sha256", kept["sha256"]) != kept["sha256"], "files": files(shelf, folder, own)})
    return out


def outcome(rules, step, path, revision):
    """The worst that was found about one file, or None while nothing found still counts."""
    return worst(r for r in results_for(rules, step) if r.get("file", path) == path) if current(step, revision) else None


def there(rows):
    return any(f["kind"] != "missing" for f in rows)


def step_reach(s):
    """How far a step is, from 0 to 1, and the color that goes with it. Waiting work that already has files is under way."""
    started = there(s["files"]) or there(s["live"])
    tone = TONES[s["status"]] if started or s["status"] == "approved" else "plain"
    if started and tone == "plain":
        tone = "blue"
    return {"tone": tone, "share": {"plain": 0, "blue": .5}.get(tone, 1)}


def stage_reach(steps):
    """The same for a stage, with how many of its steps are planned and approved, and whether any has a file."""
    done = sum(s["status"] == "approved" for s in steps)
    share = max(done, .35 if any(there(s["files"]) or there(s["live"]) for s in steps) else 0) / len(steps) if steps else 0
    tone = "red" if any(s["status"] == "needs changes" for s in steps) else "green" if steps and done == len(steps) else "blue" if share else "plain"
    return {"tone": tone, "share": share, "planned": len(steps), "approved": done, "started": any(s["files"] or s["live"] for s in steps)}


def validated(shelf, folder, rules, step, revision, listed):
    """Every validation that applies to a step, with what it found. Results about earlier files stay visible, but have no outcome."""
    results = results_for(rules, step)

    def shown(r):
        evidence = r.get("evidence", [])
        return {**{k: r[k] for k in ("validation", "file", "where", "outcome", "finding", "data") if k in r},
                "name": rules[r["validation"]]["name"], "evidence": files(shelf, folder, evidence),
                **({"compared": pairs} if (pairs := compared(shelf, folder, evidence, listed)) else {})}
    out = []
    for v in rules.values():
        own = [r for r in results if r["validation"] == v["id"]]
        out.append({**{k: v[k] for k in ("id", "name", "proves", "required")}, "outcome": worst(own) if current(step, revision) else None, "results": [shown(r) for r in own]})
    return out


def reviewed(step, revision):
    """What the review found, in the same words as a validation, or None while there is none about these files."""
    review = step.get("report", {}).get("review")
    return {"approved": "pass", "needs changes": "fail"}[review["verdict"]] if review and current(step, revision) else None


def report(shelf, folder, step, revision):
    if "report" not in step:
        return None
    review = step["report"].get("review")
    return {"current": current(step, revision), "review": {**review, "evidence": files(shelf, folder, review.get("evidence", []))} if review else None}


def where(path, home):
    """A short location: inside the project, or the followed folder it was found in."""
    return (f"{home.name}/" if home.followed else "") + (path.relative_to(home.path).as_posix() if path != home.path else ".")


def asset_record(area, asset, file, home, shelf, record_id):
    """One asset. A rule it breaks is shown on it instead of hiding it."""
    folder = file.parent
    shelf.look(folder / "comments.json")
    row = {"id": record_id, "name": str(asset.get("name") or folder.name), "properties": {"folder": where(folder, home)}, "problems": []}
    now, steps, notes, log = {}, None, [], []
    try:
        confirm_format(asset, f"the followed folder {home.name}" if home.followed else "the project")
        shape("asset", asset)
        now, row["problems"] = on_disk(asset, folder, shelf)
        steps = status(area, now)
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
            log = activity.keep(home.log(folder), activity.asset_now(steps, own), changed(shelf, now, file), own, activity.asset_by(now, steps))
        else:  # nobody can say where its steps stand, so only show what was known before
            log = activity.read(home.log(folder))
    except (Invalid, OSError) as e:
        row["problems"].append(f"Could not update activity log: {e}")
    if not steps:
        return row, asset_events(area, now, row, log, notes)

    stages = stages_of(area, asset)
    order = [s["id"] for s in stages]
    listed = {f["path"]: f for s in asset["steps"] for f in handed_in(s)}
    detail = []
    for s in now["steps"]:
        k, rules = key(s), validations_for(area, asset, s)
        revision = steps[k]["revision"]
        # Read together, so a document can show a file that is listed beside it as an attachment, or the other way round.
        shown = [{**f, "outcome": outcome(rules, s, f["listed"], revision), "status": file_status(rules, s, f["listed"], revision, steps[k]["status"])} for f in files(shelf, folder, handed_in(s))]
        main = len(s.get("files", []))
        detail.append({
            "id": k, "part": s.get("part"), "stage": s["stage"], **steps[k], "maker": s.get("maker"),
            "inherited": k in asset.get("fork", {}).get("inherited", {}),
            "files": shown[:main], "attachments": shown[main:], "live": [{**f, "outcome": None} for f in files(shelf, folder, s.get("live", []))],
            "validations": validated(shelf, folder, rules, s, revision, listed),
            "reviewed": reviewed(s, revision), "report": report(shelf, folder, s, revision), **({"data": s["data"]} if "data" in s else {})})
        detail[-1] |= step_reach(detail[-1])
    done = sum(s["status"] == "approved" for s in detail)
    stands = min((s["status"] for s in detail), key=list(TONES).index)
    started = [s for s in detail if s["files"] or s["live"]]
    newest = sorted(started, key=lambda s: (-order.index(s["stage"]), s["part"] is not None))  # the whole asset before its parts
    picture = cover(f for s in newest for f in s["live"] + s["files"])
    row["properties"] |= {"type": asset["type"], "tags": asset.get("tags", []), "status": stands, "approved": done / len(detail), "stage": newest[0]["stage"] if newest else min((s["stage"] for s in detail), key=order.index)}
    row["at"] = max([f["at"] for s in started for f in s["live"] + s["files"] + s["attachments"] if "at" in f], default=None) or when(file.stat().st_mtime)
    if picture:
        row["cover"] = picture
    if "about" in asset:
        row["about"] = asset["about"]
    row["detail"] = {"file": file.as_posix(), "stages": [{**g, **stage_reach(own)} for g in stages if (own := [s for s in detail if s["stage"] == g["id"]])], "parts": asset.get("parts", []), "steps": detail, "comments": notes,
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
                         tone=TONES.get(r["to"], "plain") if what == "moved" else "blue" if what == "updated" else "plain"))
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
    """Everything one area shows. `folder` is where its own files are."""
    rows, logs, taken = [], [], set()
    prefix = area["id"]
    for file, home in sorted(found.items(), key=lambda f: (f[1].followed, len(f[0].parts), f[0])):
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
        row, events = asset_record(area, raw, file, home, shelf, record_id)
        row["activity"] = newest_first(events)
        if events:
            row["created"] = row["activity"][-1]["at"]
        rows.append(row)
        logs.append((f"{prefix}.assets", row, {}, row["activity"]))
    link_forks(rows)
    stages = [{"id": s["id"], "name": s["name"], "types": [t["id"] for t in area["types"] if s["id"] in t["stages"]]} for s in area["stages"]]
    kinds = [prop("Type", "choice", area["types"]), prop("Tag", "choice", area["tags"], id="tags")]
    assets = {"name": "Assets", "type": "asset", "records": rows, "properties": [
        *kinds, prop("Status", "choice", STATUSES), prop("Stage", "choice", stages), prop("Approved", "share"),
        prop("Comments", "number"), prop("Folder")]}

    def listed(name, type_, items, about, extra, also):
        rows = []
        for r in items:
            row = {"id": r["id"], "name": r["name"], "about": r[about], "properties": {"type": r["types"], "tags": r.get("tags", []), "stages": r["stages"], **also(r)}}
            if r.get("files"):
                row["files"] = files(shelf, folder, r["files"])
                if picture := cover(row["files"]):
                    row["cover"] = picture
            rows.append(row)
        return {"name": name, "type": type_, "properties": [*kinds, prop("Stage", "choice", stages, id="stages"), *extra], "records": rows}
    return {
        "assets": assets, "activity": log_of("Activity", logs),
        "validations": listed("Validations", "validation", area["validations"], "proves",
                              [prop("Requirement", "choice", [{"id": "yes", "name": "Required"}, {"id": "no", "name": "Optional"}], id="needed", all="Required and optional"),
                               prop("Runs on", "choice", [{"id": "whole", "name": "Whole asset"}, {"id": "part", "name": "Parts"}], id="on", all="Whole asset and parts")],
                              lambda r: {"needed": "yes" if r["required"] else "no", "on": r["on"]}),
        "tools": listed("Tools", "tool", area["tools"], "use", [prop("Run")], lambda r: {"run": r["run"]})}


def board_collections(found, shelf):
    rows, boards, columns, props, logs, notices = [], [], {}, {}, [], []
    for file, home in sorted(found.items()):
        folder = file.parent
        marks = [shelf.look(f) for f in folder.glob("*.json")]
        try:
            board, tasks = read_board(file, f"the followed folder {home.name}" if home.followed else "the project")  # by its name, because a notice never holds a path from this computer
        except Invalid as e:
            notices.append(f"Skipped board in {where(folder, home)}: {e}")
            continue
        notices += [f"Task {k} on {board['name']} breaks a rule: {t}" for k, t in tasks.items() if isinstance(t, Invalid)]
        if any(b["id"] == board["id"] for b in boards):
            notices.append(f"Duplicate board ID {board['id']}. Skipped board in {where(folder, home)}.")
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
            log = activity.keep(home.log(folder), {k: t["column"] for k, t in good.items()}, newest, unclear=tasks)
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
            notes = [event(row["id"], f"n{i}", a["at"], a["title"], "note", a["by"], a.get("text"), files(shelf, folder, a.get("files", [])), tone(a["at"])) for i, a in enumerate(t.get("activity", []))]
            moves = [event(row["id"], i, r["at"], f"{'Added to' if what == 'added' else 'Moved to'} {names.get(r['to'], r['to'])}", "plan" if what == "added" else "moved", tone=tones.get(r["to"], "plain"))
                     for _, i, r, what in steps]
            events = newest_first(notes + moves)
            shown = files(shelf, folder, t.get("files", []))
            picture = cover([*(f for e in events for f in reversed(e.get("files", []))), *shown])
            row.update(name=t["name"], files=shown, activity=events, links=[a.replace(".", ".assets/", 1) for a in t.get("assets", [])],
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
    tasks = {"name": "Tasks", "type": "task", "records": rows, "properties": [prop("Column", "choice", columns.values()), which, *props.values()]}
    return {"tasks": tasks, "tasks.activity": log_of("Tasks", logs, [which])}, boards, notices


def loose_collection(loose, shelf):
    rows, homes, notices = [], {}, []
    for f, home in loose.items():
        homes.setdefault(home.path, (home, []))[1].append(f)
    for home, paths in homes.values():
        newest = sorted(paths, key=lambda p: p.stat().st_mtime if p.exists() else 0, reverse=True)
        if len(newest) > NEWEST:
            notices.append(f"{home.name} contains {len(newest)} files. Showing the {NEWEST} most recent.")
        for f in newest[:NEWEST]:
            m = shelf.media(f)
            if m:
                name = f.relative_to(home.path).as_posix()
                rows.append({"id": f"{home.name}/{name}", "name": name, "at": m["at"], "cover": m, "files": [m], "properties": {"folder": home.name, "kind": m["kind"]}})
    rows.sort(key=lambda r: r["at"], reverse=True)
    kinds = [{"id": k, "name": n} for k, n in (("image", "Image"), ("gif", "GIF"), ("video", "Video"), ("sound", "Sound"), ("3d", "3D"))]
    folders = [{"id": home.name, "name": home.name} for home, _ in homes.values()]
    return {"name": "Files", "type": "file", "records": rows, "properties": [prop("Folder", "choice", folders), prop("File type", "choice", kinds, id="kind")]}, notices
