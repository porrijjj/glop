"""Turn assets, boards, comments and loose files into records any view can show. Nothing here knows how they will look."""
import copy
from datetime import datetime
from pathlib import Path

import activity
import comments
from boards import read_board
from disk import when
from media import linked
from status import Invalid, counted, file_problems, key, line_endings_changed, only_line_endings, read_json, shape, status

TONES = {"needs changes": "red", "changed": "amber", "in review": "amber", "ready": "blue", "waiting": "plain", "approved": "green"}
WORST_FIRST = ("fail", "open", "pass")
NEWEST = 200


def choices(rows):
    return [{"id": r["id"], "name": r["name"], **({"tone": r["tone"]} if "tone" in r else {})} for r in rows]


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
    return out


def cover(shown):
    """The first file with something to see or hear."""
    return next((f for f in shown if f["kind"] not in ("missing", "file", "text", "web-page")), None)


def on_disk(asset, folder, shelf):
    """The asset as its files are now, so an edit after submission counts as a change. Also names those where only Git changed the line endings."""
    now, found = copy.deepcopy(asset), []
    for s in now["steps"]:
        for f in s.get("files", []):
            path = folder / f["path"]
            if path.is_file():
                recorded, f["sha256"] = f["sha256"], shelf.digest(path)
                if recorded != f["sha256"] and only_line_endings(path, recorded):
                    found.append(line_endings_changed(key(s), f["path"]))
    return now, found


def changed(shelf, asset, file):
    """When the asset or any file it lists last changed."""
    marks = [shelf.look(p) for p in [file, *(file.parent / f["path"] for s in asset["steps"] for f in s.get("files", []))]]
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


def outcome(step, path, revision):
    """The worst that was found about one file, or None while nothing found still counts."""
    report = step.get("report")
    if not report or report["revision"] != revision:
        return None
    return min((r["outcome"] for r in report["results"] if r.get("file", path) == path), key=WORST_FIRST.index, default=None)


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
    """The same for a stage, with how many of its steps are planned and approved."""
    done = sum(s["status"] == "approved" for s in steps)
    share = max(done, .35 if any(there(s["files"]) or there(s["live"]) for s in steps) else 0) / len(steps) if steps else 0
    tone = "red" if any(s["status"] == "needs changes" for s in steps) else "green" if steps and done == len(steps) else "blue" if share else "plain"
    return {"tone": tone, "share": share, "planned": len(steps), "approved": done}


def report(shelf, folder, area, step, revision, listed):
    raw = step.get("report")
    if not raw:
        return None
    names = {v["id"]: v["name"] for v in area["validations"]}
    results = [{**{k: r[k] for k in ("validation", "file", "where", "outcome", "finding", "data") if k in r},
                "name": names.get(r["validation"], r["validation"]), "evidence": files(shelf, folder, r.get("evidence", [])),
                **({"compared": pairs} if (pairs := compared(shelf, folder, r.get("evidence", []), listed)) else {})}
               for r in raw["results"]]
    review = raw.get("review")
    return {"current": raw["revision"] == revision, "results": results,
            "review": {**review, "evidence": files(shelf, folder, review.get("evidence", []))} if review else None}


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

    stages = {s["id"]: s for s in area["stages"]}
    order = list(stages)
    listed = {f["path"]: f for s in asset["steps"] for f in s.get("files", [])}
    detail = []
    for s in now["steps"]:
        k = key(s)
        shown = [{**f, "outcome": outcome(s, f["listed"], steps[k]["revision"])} for f in files(shelf, folder, s.get("files", []))]
        detail.append({
            "id": k, "part": s["part"], "stage": s["stage"], **steps[k], "maker": s.get("maker"),
            "inherited": k in asset.get("fork", {}).get("inherited", {}),
            "files": shown, "live": [{**f, "outcome": None} for f in files(shelf, folder, s.get("live", []))],
            "report": report(shelf, folder, area, s, steps[k]["revision"], listed), **({"data": s["data"]} if "data" in s else {})})
        detail[-1] |= step_reach(detail[-1])
    done = sum(s["status"] == "approved" for s in detail)
    worst = min((s["status"] for s in detail), key=list(TONES).index)
    started = [s for s in detail if s["files"] or s["live"]]
    latest = max(started, key=lambda s: order.index(s["stage"]), default=None)
    picture = cover(f for s in sorted(started, key=lambda s: -order.index(s["stage"])) for f in s["live"] + s["files"])
    row["properties"] |= {"status": worst, "approved": done / len(detail), "stage": latest["stage"] if latest else detail[0]["stage"]}
    row["at"] = max([f["at"] for s in started for f in s["live"] + s["files"] if "at" in f], default=None) or when(file.stat().st_mtime)
    if picture:
        row["cover"] = picture
    if "about" in asset:
        row["about"] = asset["about"]
    row["detail"] = {"file": file.as_posix(), "stages": [{**g, **stage_reach([s for s in detail if s["stage"] == g["id"]])} for g in area["stages"]], "parts": asset["parts"], "steps": detail, "comments": notes,
                     **({"fork": {**asset["fork"], "stageName": stages[asset["fork"]["stage"]]["name"]}} if "fork" in asset else {}),
                     **({"data": asset["data"]} if "data" in asset else {})}
    return row, asset_events(area, asset, row, log, notes)


def step_name(area, asset, k):
    part, _, stage = k.partition(".")
    parts = {p["id"]: p["name"] for p in asset.get("parts", [])}
    stages = {s["id"]: s["name"] for s in area["stages"]}
    return f"{parts.get(part, part)}, {stages.get(stage, stage)}"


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
    stages = choices(area["stages"])
    assets = {"name": "Assets", "type": "asset", "records": rows, "properties": [
        prop("Status", "choice", STATUSES), prop("Stage", "choice", stages), prop("Approved", "share"),
        prop("Comments", "number"), prop("Folder")]}

    def listed(name, type_, items, about, extra, also):
        rows = []
        for r in items:
            row = {"id": r["id"], "name": r["name"], "about": r[about], "properties": {"stages": r["stages"], **also(r)}}
            if r.get("files"):
                row["files"] = files(shelf, folder, r["files"])
                if picture := cover(row["files"]):
                    row["cover"] = picture
            rows.append(row)
        return {"name": name, "type": type_, "properties": [prop("Stage", "choice", stages, id="stages"), *extra], "records": rows}
    return {
        "assets": assets, "activity": log_of("Activity", logs),
        "validations": listed("Validation", "validation", area["validations"], "proves",
                              [prop("Requirement", "choice", [{"id": "yes", "name": "Required"}, {"id": "no", "name": "Optional"}], id="needed", all="Required and optional")],
                              lambda r: {"needed": "yes" if r["required"] else "no"}),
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
