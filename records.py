"""Turn assets, tasks and comments into records any view can show. Nothing here knows how they will look."""
import copy
import posixpath
import re
import unicodedata
from functools import partial
from pathlib import Path
from urllib.parse import unquote
from zlib import crc32

import activity
import comments
import nesting
import reviews
from disk import reason, utc, when
from info import Info, fact, updated
from status import Invalid, counted, current, entry, file_problems, file_status, handed_in, info_problems, key, line_endings_changed, listed, listed_as, looped, loops, only_line_endings, read_json, recorded, results_for, shape, stages_of, tag_groups, validations_for, validator, where_steps_stand, with_missing, worst, without_links
from tags import every_tag, own_problems, together
from tasks import read_tasks

COLORS = validator("team").schema["properties"]["team"]["items"]["properties"]["color"]["enum"]

DOTS = {k["id"]: {x: k[x] for x in ("tone", "hollow") if x in k} for c in nesting.DEFINED["calculated"] if c["how"] == "status-category" for k in c["choices"]}


def status_of(id, category, name=None, wrong=False, hollow=False):
    """A status. Its category gives it the color of its dot, unless something is `wrong` that somebody has to fix. A `hollow` dot tells it apart from another status of that color."""
    return {"id": id, "name": name or id.capitalize(), **DOTS[category], **({"tone": "red"} if wrong else {}), **({"hollow": True} if hollow else {}), "category": category}


# Where an asset can stand. Its steps have statuses of their own, the WORKFLOW, from least to most: several of them together have the first that any of them has, and `asset` says what the whole asset then is. A step waits for one that isn't done, so an asset never does. Only somebody can say that an asset is canceled.
WORKFLOW = {s["id"]: s for s in nesting.DEFINED["workflow"]}
STATUSES = [status_of("needs changes", "in-progress", wrong=True), status_of("in review", "in-progress", hollow=True), status_of("in progress", "in-progress"), status_of("to do", "to-do"), status_of("done", "done"), status_of("canceled", "canceled")]
INVALID = status_of("invalid", "in-progress", wrong=True, hollow=True)  # a record with a problem that hides its status
# The same as INLINE and glop.text in the page's widgets.js, so both find the same files in a document.
INLINE = re.compile(r"""(`[^`]+`)|\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*|!\[([^\]]*)\]\(([^)]+)\)|\[([^\[\]]+)\]\(([^)]+?)(?:\s+"[^"]*")?\)""")  # 5 is the path in ![what it shows](picture.png), and 7 where [words](notes.md) lead
STARTS = re.compile(r"#{1,4} |\s*[-*] |\s*[0-9]+\. |>|```|\|")  # a line that ends the paragraph before it
SHELF, ON_SHELF = re.compile(r"```\s*files\s*"), re.compile(r"\[[^\]]*\]\(([^)]+)\)")  # one [name](path) on each line


def choices(rows):
    return [{k: r[k] for k in ("id", "name", "about", "tone", "hollow", "category", "types", "record") if k in r} for r in rows]


def prop(name, kind="text", of=None, id=None, all=None, none=None, names=False, icon=None):
    """`names` is for choices that are names of things, such as users, and not labels. The rest are pills, each with the `icon` of its property."""
    return {"id": id or name.lower().replace(" ", "-"), "name": name, "kind": kind, **({"names": True} if names else {}), **({"icon": icon} if icon else {}), **({"all": all} if all else {}), **({"none": none} if none else {}), **({"choices": choices(of)} if of is not None else {})}


def labels(declared):
    """Tags as properties: each tag group is one of its own."""
    return [prop(g["name"], "choice", tags, id=g["id"], icon=g.get("icon")) for g, tags in tag_groups(declared)]


def labeled(declared, own):
    """What an asset, a validation or a tool with these tags says for each of those properties."""
    return {g["id"]: [t for t in dict.fromkeys(own) if any(x["id"] == t for x in tags)] for g, tags in tag_groups(declared)}


def stands(rows, records):
    """The property of everything with a status: where it stands. Its value is on the record itself, so `rows` are all there are, in order. Invalid is one of them only while one of the `records` is."""
    rows = [*rows, *([INVALID] if any(r["status"] is INVALID for r in records) else [])]
    return prop("Status", "choice", rows)


def stood(rows, id):
    """The status of one record, as every type of record has it."""
    return next({k: r[k] for k in ("id", "name", "tone", "hollow", "weak", "category") if k in r} for r in rows if r["id"] == id)


def files(shelf, folder, rows, info=None, said=None, proof=False):
    """What a page needs to show each file and to say about it. `info` knows the files it can be made from, and `said` turns a file into who handed it in.

    `proof` is for the files of a report. One that is no longer what was recorded is only named, so nothing newer passes for what the reviewer saw.
    """
    rows, out = [entry(f) for f in rows], []
    info = info or Info(rows)
    for f in rows:
        m = shelf.show(folder, f)
        if proof and "sha256" in m and m["sha256"] != f.get("sha256") and not only_line_endings(folder / f["path"], f.get("sha256")):
            m = {"kind": "changed", **{k: m[k] for k in ("name", "listed", "place") if k in m}}
        out.append({**m, "info": info.of(f, m, said and said(m), lambda path: shelf.show(folder, path))})
    return with_pictures(out)


def asked_for(text):
    """The paths a document writes for the files among its words, for those on its shelves and for those its links lead to. It goes line by line, the way the page draws them."""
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
    found = [m for x in words for m in INLINE.finditer(x)]
    return [m[5] for m in found if m[5]], shelves, [m[7] for m in found if m[7] and not re.match("https?://|#", m[7])]


def with_pictures(rows):
    """Give each Markdown document `shows`: the files it puts in its text or on a shelf in it, by the path written there. Its `links` say in the same way which place a link in it leads to.

    Only files listed beside it count, so a page never needs one that nobody listed. A path that leaves the folder, or another website, matches none.
    """
    beside = {posixpath.normpath(f["listed"]): dict(f) for f in rows if "link" not in f}  # copies, since two documents can show each other
    seen = {at: f for at, f in beside.items() if f["kind"] not in ("text", "file")}
    places = {at: f["place"] for at, f in beside.items() if f["kind"] != "missing" and "place" in f}
    for doc in rows:
        if doc.get("markdown"):
            home, (words, shelves, links) = posixpath.dirname(doc["listed"]), asked_for(doc["text"])

            def found(*asked):
                return {w: own[at] for all, own in asked for w in all for p in (w, unquote(w), unquote(w.split("#")[0])) if (at := posixpath.normpath(posixpath.join(home, p))) in own}
            doc["shows"] = found((shelves, beside), (words, seen))
            doc["links"] = found((links, places))
    return rows


def cover(shown):
    """The first file with something to see or hear."""
    return next((f for f in shown if f["kind"] not in ("missing", "file", "text", "web-page")), None)


def on_disk(asset, folder, shelf):
    """The asset as its files are now, so an edit after submission counts as a change. Also names those where only Git changed the line endings."""
    now, found = copy.deepcopy(asset), []
    for s in now["steps"]:
        for f in without_links(handed_in(s)):
            path = folder / f["path"]
            if path.is_file():
                recorded, f["sha256"] = f["sha256"], shelf.digest(path)
                if recorded != f["sha256"] and only_line_endings(path, recorded):
                    found.append(line_endings_changed(key(s), f["path"]))
    return now, found


def changed(shelf, asset, file):
    """When the asset or any file it lists last changed."""
    marks = [shelf.look(p) for p in [file, *(file.parent / f["path"] for s in asset["steps"] for f in without_links(handed_in(s)))]]
    return max((m[0] for m in marks if m), default=0) / 1e9


def compared(show, evidence, known):
    """Each reference a result names, once, with every file compared with it. `known` holds the files its report is about by path."""
    known, groups = {**known, **{f["path"]: f for f in evidence}}, {}
    for f in evidence:
        if "against" in f:
            groups.setdefault(f["against"], []).append(f)
    return [{"reference": show([known.get(path, path)])[0], "files": show(after)} for path, after in groups.items()]


def outcome(rules, step, path, revision):
    """The worst that was found about one file, or None while nothing found still counts."""
    return worst(r for r in results_for(rules, step) if r.get("file", path) == path) if current(step, revision) else None


def least(steps):
    """The status of several steps together, a stage or a whole asset: the least of theirs."""
    return min((s["status"] for s in steps), key=list(WORKFLOW).index)


def stage_now(stage, steps):
    """A stage of an asset: where it stands, how many steps are planned there and how many of them are `finished`, and whether any has `started`: it has a file, or is in review because it needs a tag. One without a step is `optional`, and stands nowhere. `unchosen` holds the tag groups it needs a tag of before it can be approved."""
    if not steps:
        return {**stage, "optional": True, "planned": 0, "finished": 0, "started": False}
    return {**stage, "status": least(steps), "planned": len(steps), "finished": sum(s["status"] == "done" for s in steps), "started": any(s["files"] or s["live"] or s["status"] == "in review" for s in steps),
            **next(({"unchosen": s["unchosen"]} for s in steps if "unchosen" in s), {})}


def known_to(given):
    """The files a report is about, by path. `given` is the report with those files, as reviews.about returns it."""
    return {listed_as(f): f for f in handed_in(given) + given.get("references", [])}


def result(show, r, name, known):
    """What one validation found. `known` holds the files its report is about by path."""
    evidence = r.get("evidence", [])
    return {**{k: r[k] for k in ("validation", "file", "where", "outcome", "finding") if k in r}, "name": name, "evidence": show(evidence),
            **({"compared": pairs} if (pairs := compared(show, evidence, known)) else {})}


def validated(show, rules, step, revision, known):
    """Every validation that applies to a step, with what it found. Results about earlier files stay visible, but have no outcome."""
    results, out = results_for(rules, step), []
    for v in rules.values():
        mine = [r for r in results if r["validation"] == v["id"]]
        out.append({**{k: v[k] for k in ("id", "name", "proves", "required")}, "outcome": worst(mine) if current(step, revision) else None, "results": [{**result(show, r, v["name"], known), **({"data": r["data"]} if "data" in r else {})} for r in mine]})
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


def comments_on(file, shelf):
    """The comments on a record, and what is wrong with any that can't be read. A new one brings a new sync."""
    home = comments.home(file)
    for f in (home, *home.glob("*.json")):
        shelf.look(f)
    return comments.read(file)


def unresolved(written):
    """What a record itself says about its comments. Their words are in its activity."""
    return [{"id": c["id"], **({"resolved": True} if c["resolved"] else {})} for c in comments.threads(written)]


def asset_record(area, asset, file, shelf, record_id, ruled, added, team, damage):
    """One asset. A rule it breaks is shown on it instead of hiding it, and so is the `damage` that keeps anyone from reading its file. `ruled` is when the area's rules last changed, and `added` holds the tags of the project."""
    folder = file.parent
    shelf.look(folder / "reviews.json")
    written, unread = comments_on(file, shelf)
    row = {"id": record_id, "type": "asset", "name": str(asset.get("name") or folder.name), "status": INVALID, "properties": {}, "problems": []}
    now, steps, log, earlier, canceled = {}, None, [], [], None
    try:
        if damage:
            raise Invalid(damage)
        shape("asset", asset)
        canceled = asset.get("canceled")
        now, row["problems"] = on_disk(asset, folder, shelf)
        row["problems"] += own_problems(added, asset)
        steps, now = where_steps_stand(area, now, team=team), with_missing(area, now)
        row["problems"] += file_problems(counted(now, {k: s["revision"] for k, s in steps.items()}), folder, shelf.digest)
    except Invalid as e:
        row["problems"] += str(e).splitlines()
    except OSError as e:
        shelf.try_again(file)
        steps = None
        held = Path(e.filename or "").resolve()  # which may be any file of the asset
        row["problems"].append(f"Could not read {shelf.within(held) if held.is_relative_to(shelf.project) and held.is_file() else 'file'}: {reason(e)}")
    try:
        earlier = reviews.read(file)
    except Invalid as e:
        row["problems"] += str(e).splitlines()
    try:
        if steps:
            own = activity.asset_files(now)
            gone = {activity.CANCELED: canceled} if canceled else {}
            log = activity.keep(folder, activity.asset_now(steps, own) | dict.fromkeys(gone, "canceled"), changed(shelf, now, file), own, activity.asset_by(now, steps, activity.read(folder)) | {k: c["who"] for k, c in gone.items()},
                                later=dict.fromkeys(activity.reopened(now, steps), ruled), why={k: c["why"] for k, c in gone.items()})
        else:  # nobody can say where its steps stand, so only show what was known before
            log = activity.read(folder)
    except (Invalid, OSError) as e:
        row["problems"].append(f"Could not update activity log: {reason(e)}")
    row["problems"] += unread
    ended = {"canceled": {**canceled, "at": utc(canceled["at"])}} if canceled else {}
    if canceled:
        row["status"] = stood(STATUSES, "canceled")
    told = {key(s): reviews.about(asset, s, steps[key(s)]["revision"], log) for s in asset["steps"] if "report" in s} if steps else {}
    judged = [judgment(area, shelf, folder, now, g) for g in [*earlier, *told.values()] if "review" in g["report"]]
    if not steps:
        row["detail"] = {"comments": unresolved(written), **ended}
        return row, asset_events(area, now, row, log, judged) + comment_events(row["id"], written, partial(files, shelf, folder), partial(then_at, STATUSES), partial(step_name, area, now))

    stages = stages_of(area, asset)
    order = [s["id"] for s in stages]
    info, handed = Info([f for _, f in listed(asset)], area.get("file_properties", [])), activity.handed_in(log)
    detail, show, proof = [], partial(files, shelf, folder, info=info), partial(files, shelf, folder, info=info, proof=True)
    for s in now["steps"]:
        k, rules = key(s), validations_for(area, asset, s)
        revision = steps[k]["revision"]
        # Read together, so a document can show a file that is listed beside it as an attachment, or the other way round.
        by = [fact("maker", "Handed in by", "user", s["maker"])] if "files" in s else []
        by += [fact("handed-in", "Handed in", "time", handed[k])] if "files" in s and k in handed else []
        given = [{**f, "outcome": outcome(rules, s, f["listed"], revision), "status": file_status(rules, s, f["listed"], revision, steps[k]["status"])} for f in show(handed_in(s), said=lambda _: by)]
        main = len(s.get("files", []))
        detail.append({
            "id": k, "part": s.get("part"), "stage": s["stage"], **steps[k], "maker": s.get("maker"), **({"note": s["note"]} if "note" in s else {}),
            "inherited": k in asset.get("fork", {}).get("inherited", {}),
            "files": given[:main], "attachments": given[main:],
            "live": [{**f, "outcome": None} for f in show(s.get("live", []), said=lambda m: [*([fact("maker", "Made by", "user", s["maker"])] if "maker" in s else []), *updated(m)])],
            "validations": validated(proof, rules, s, revision, known_to(told.get(k, {}))),
            "reviewed": reviewed(s, revision), "report": report(proof, s, revision), **({"data": s["data"]} if "data" in s else {})})
    now_at, along = least(detail), [stage_now(g, [s for s in detail if s["stage"] == g["id"]]) for g in stages]
    about = [g for g in along if g.get("status") == now_at][-1 if now_at == "done" else 0]  # the stage its status is about
    seen = {s["stage"] for s in detail if s["part"] is None and any(f["kind"] != "missing" for f in s["files"] + s["live"])}
    opens = next((g for g in reversed(order) if g in seen), None)  # the furthest stage whose Main has something to see
    started = [s for s in detail if s["files"] or s["live"]]
    newest = sorted(started, key=lambda s: (-order.index(s["stage"]), s["part"] is not None))  # the whole asset before its parts
    picture = cover(f for s in newest for f in s["live"] + s["files"])
    row["properties"] |= {"asset-type": asset["type"], **labeled(together(area, added), every_tag(added, asset)), "stage": about["id"]}
    if not canceled:
        row["status"] = stood(STATUSES, WORKFLOW[now_at]["asset"])
    row["at"] = max([*([utc(canceled["at"])] if canceled else []), *(f["at"] for s in started for f in s["live"] + s["files"] + s["attachments"] if "at" in f)], default=None) or when((shelf.look(file) or [0])[0] / 1e9)
    if picture:
        row["cover"] = picture
    if "about" in asset:
        row["about"] = asset["about"]
    row["detail"] = {"file": shelf.within(file), "stages": along, **({"opens": opens} if opens else {}), "parts": asset.get("parts", []), "steps": detail, "comments": unresolved(written), **ended,
                     **({"fork": {**asset["fork"], "stageName": next(s["name"] for s in area["stages"] if s["id"] == asset["fork"]["stage"])}} if "fork" in asset else {}),
                     **({"data": asset["data"]} if "data" in asset else {})}
    return row, asset_events(area, asset, row, log, judged) + comment_events(row["id"], written, show, partial(then_at, STATUSES), partial(step_name, area, asset))


def step_name(area, asset, k):
    """A step in words: its stage, after the part it belongs to if it has one."""
    part, _, stage = k.rpartition(".")
    parts = {p["id"]: p["name"] for p in asset.get("parts", [])}
    stages = {s["id"]: s["name"] for s in area["stages"]}
    return (f"{parts.get(part, part)}, " if part else "") + stages.get(stage, stage)


def event(owner, n, at, name, kind, who=None, about=None, files=None, tone="plain", status=None, whom=None, results=None):
    """`status` is where its asset or task stood then, as the event itself says. Its color wins over `tone`. `whom` is the user its name ends with, by link, and `results` is what a reviewer saw."""
    return {"id": f"{owner}#{n}", "type": "event", "name": name, "at": utc(at), "tone": status["tone"] if status else tone, **({"status": status} if status else {}), "properties": {"kind": kind, **({"by": who["by"], **who.get("info", {})} if who else {})},
            **({"about": about} if about else {}), **({"files": files} if files else {}), **({"whom": whom} if whom else {}), **({"results": results} if results else {})}


DATES = [prop("Updated", "date-time", id="at"), prop("Created", "date-time", id="created")]  # every record keeps these itself
KINDS = [{"id": k, "name": n} for k, n in (("moved", "Status change"), ("assigned", "Assignee change"), ("updated", "File update"), ("plan", "Plan change"), ("review", "Review"), ("comment", "Comment"))]
EVENT_PROPERTIES = [prop("Event", "choice", KINDS, id="kind", all="All activity", names=True)]  # calculate.py adds who did it


def judgment(area, shelf, folder, asset, given):
    """One review the way Activity shows it, with the results the reviewer saw. The latest review of a step and an earlier one are the same to it."""
    report, known, names = given["report"], known_to(given), {v["id"]: v["name"] for v in area["validations"]}
    review, rows = report["review"], [*recorded(given), *known.values(), *(f for _, f in (listed(asset) if asset else []))]
    show = partial(files, shelf, folder, info=Info(rows, area.get("file_properties", [])), proof=True)
    found = [result(show, r, names.get(r["validation"], r["validation"]), known) for r in report["results"] if r["validation"] in review["validations"]]
    for r in found:
        if "file" in r:
            r["file"] = known.get(r["file"], {}).get("name") or (r["file"] if "://" in r["file"] else Path(r["file"]).name)
    return {"step": given["step"], **{k: review[k] for k in ("who", "verdict", "finding")}, "at": utc(review["at"]), "evidence": show(review.get("evidence", [])), "results": found}


def then_at(rows, id):
    """The status something had, or None when there is no such status any more."""
    return stood(rows, id) if any(r["id"] == id for r in rows) else None


def comment_events(owner, written, show, then, step=None):
    """What people and agents wrote about a record. Each comment, reply and answer that resolved one is an event of its own, and `answers` says which one it belongs to.

    `show` turns files into what a page needs, and `then` a status of the record into how it looks. One about a file of an asset has the status of its step, and `step` gives the name of that.
    """
    first, out = {c["id"]: c for c in written}, []
    for c in written:
        about = first.get(c.get("answers"), c).get("about")
        what = "Comment" if "answers" not in c else "Reply" if "resolved" not in c else "Resolved comment" if c["resolved"] else "Reopened comment"
        n = f"comment.{c['id']}"  # an ID could also be the number of a line in the log
        out.append({**event(owner, n, c["at"], f"{what} on {step(about['step'])}" if about else what, "comment", c.get("who"), c.get("text"), show(c.get("files", [])), status=then_at(WORKFLOW.values(), c.get("status")) if about else then(c.get("status"))),
                    "comment": c["id"], **{k: c[k] for k in ("answers", "resolved") if k in c}, **({"on": c["about"]} if "about" in c else {})})
    return out


def asset_events(area, asset, row, log, judged):
    """Everything that happened to an asset. It may be empty when its own file breaks a rule.

    A review stands in the place of the line the log has for its verdict. That is the next one about its step, unless something else came first.
    """
    out, begun, instead, count = [], log[0]["at"] if log else "", {}, {}

    def then(s):
        """The status of a step as an event has it. The log says approved where the step is done."""
        s = "done" if s == "approved" else s
        return stood(WORKFLOW.values(), s) if s in WORKFLOW else None
    if log:
        fork = asset.get("fork")
        out.append(event(row["id"], 0, log[0]["at"], f"Forked from {fork['origin']['name']}" if fork else "Asset added", "plan"))
    lines = list(activity.moves(log))
    for g in judged:
        k = g["step"]
        nth = count[k] = count.get(k, -1) + 1  # it keeps its number when a later review takes its place
        if "fork" in asset and g["at"] <= begun:  # given to the origin, before there was a fork
            continue
        given = event(row["id"], f"review.{k}.{nth}", g["at"], f"{step_name(area, asset, k)}: {g['verdict']}", "review", g["who"], g["finding"], g["evidence"], status=then(g["verdict"]), results=g["results"])
        n, r, what = next((x for x in lines if x[1]["of"] == k and (x[1]["at"] > g["at"] or x[1]["at"] == g["at"] and x[1]["to"] == g["verdict"])), (None, None, None))  # its files can be from the same second
        if what == "moved" and r["to"] == g["verdict"]:
            instead[n] = given
        else:
            out.append(given)
    last = max((n for n, r in enumerate(log) if r.get("of") == activity.CANCELED), default=None)
    for n, r, what in lines:
        if n in instead:
            out.append(instead[n])
            continue
        if r["of"] == activity.CANCELED:
            if n == last and r["to"]:  # it still is, so its file says who, when and why, also when somebody corrected that
                r = {**r, **asset.get("canceled", {})}
            out.append(event(row["id"], n, r["at"], "Canceled" if r["to"] else "Resumed", "moved", r.get("who"), r.get("why"), status=stood(STATUSES, "canceled") if r["to"] else None))
            continue
        step = step_name(area, asset, r["of"])
        said = {"moved": r["to"], "updated": "files updated", "added": "added to plan", "removed": "removed from plan"}[what]
        out.append(event(row["id"], n, r["at"], f"{step}: {said}", what if what in ("moved", "updated") else "plan", r.get("who"),
                         tone="blue" if what == "updated" else "plain", status=then(r["to"]) if what == "moved" else None))
    for s in row["detail"].get("steps", []):  # only the newest export, so a busy maker does not fill the log
        newest = max((f["at"] for f in s["live"] if "at" in f), default=None)
        if newest:
            out.append(event(row["id"], s["id"] + ".live", newest, f"{step_name(area, asset, s['id'])}: file updated", "updated", s["maker"], tone="blue"))
    return out


def newest_first(events):
    """Events of the same second stay in the order they happened."""
    return sorted(reversed(events), key=lambda e: e["at"], reverse=True)


def log_of(name, rows):
    """The log as a collection of its own. Each event says what it is about, so any view can filter it."""
    events = [{**e, "mentions": [f"{collection}/{owner['id']}"],
               "properties": {**e["properties"], "of": owner["name"]}} for collection, owner, events in rows for e in events]
    events.sort(key=lambda e: e["at"], reverse=True)
    return {"name": name, "properties": [*EVENT_PROPERTIES, prop("Of")], "records": events[:500]}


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


AREA_HAS = ("assets", "activity", "validations", "tools")  # the collections area_collections makes. Any other is one a skill adds


def read_asset(file):
    """What an asset.json says, and what is wrong with the file when nobody can read it. A damaged one is shown with its problem as long as it says its area. What it says of itself comes before anything else in it that has an ID, such as a part."""
    try:
        asset, damage = read_json(file), None
    except Invalid as e:
        try:
            text = file.read_text("utf-8-sig", "replace")
        except OSError:
            raise e from None
        own = text.partition("{")[2].partition("{")[0]
        said = {k: m[1] for k, value in (("area", "[a-z0-9-]+"), ("id", "[a-z0-9-]+"), ("name", r'[^"\\\n]+')) if (m := re.search(rf'"{k}"[ \t]*:[ \t]*"({value})"', own))}
        if "area" not in said:
            raise
        asset, damage = said, str(e) if "id" in said else f"{e}\nIts ID cannot be read either"
    if not isinstance(asset, dict) or not isinstance(asset.get("area"), str):
        raise Invalid("asset.json does not name an area")
    return asset, damage


def id_of(asset, file):
    """The ID an asset is shown with. One that has none gets that of its folder with a mark no ID can have, so it never takes that of another."""
    return str(asset["id"]) if "id" in asset else f"{file.parent.name}~"


def area_collections(area, folder, found, shelf, added=None, team=()):
    """Everything one area shows. `folder` is where its own files are, `found` is every asset.json in the project, `added` are the tags of the project, see tags.py, and `team` is what read_team returns. Only assets have those tags."""
    rows, logs, taken = [], [], set()
    prefix, ruled = area["id"], (shelf.look(folder / "area.json") or [0])[0] / 1e9
    for file in sorted(found, key=lambda f: (len(f.parts), f)):
        try:
            raw, damage = read_asset(file)
        except Invalid:
            continue
        if raw["area"] != area["id"]:
            continue
        record_id = id_of(raw, file)
        if record_id in taken:  # a copied folder keeps its id, so show both
            record_id = next(f"{record_id}~{n}" for n in range(2, 10**6) if f"{record_id}~{n}" not in taken)
        taken.add(record_id)
        shelf.look(file)
        row, events = asset_record(area, raw, file, shelf, record_id, ruled, added, team, damage)
        row["activity"] = newest_first(events)
        if events:
            row["created"] = row["activity"][-1]["at"]
        rows.append(row)
        logs.append((f"{prefix}.assets", row, row["activity"]))
    link_forks(rows)
    stages = [{"id": s["id"], "name": s["name"], "types": [t["id"] for t in area["types"] if s["id"] in t["stages"]]} for s in area["stages"]]
    kinds = [prop("Asset type", "choice", area["types"], icon="type"), *labels(area)]
    tagged = [p["id"] for p in labels(area)]
    assets = {"name": "Assets", "shows": ["status", "stage", "progress", "comments", "at"], "records": rows, "properties": [
        stands(STATUSES, rows), kinds[0], *labels(together(area, added)), prop("Stage", "choice", stages, icon="stage"), *DATES]}

    info = Info([entry(f) for r in area["validations"] + area["tools"] for f in r.get("files", [])], area.get("file_properties", []))

    def table(name, type, items, about, extra, also, shown):
        rows = []
        for r in items:
            row = {"id": r["id"], "type": type, "name": r["name"], "about": r[about], "properties": {"asset-type": r["types"], **labeled(area, r.get("tags", [])), "stages": r["stages"], **also(r)}}
            if r.get("files"):
                row["files"] = files(shelf, folder, r["files"], info)
                if picture := cover(row["files"]):
                    row["cover"] = picture
            rows.append(row)
        return {"name": name, "about": about.capitalize(), "shows": shown, "properties": [*kinds, prop("Stage", "choice", stages, id="stages", icon="stage"), *extra], "records": rows}
    return {
        "assets": assets, "activity": log_of("Activity", logs),
        "validations": table("Validations", "validation", area["validations"], "proves",
                              [prop("Requirement", "choice", [{"id": "yes", "name": "Required"}, {"id": "no", "name": "Optional"}], id="needed", icon="requirement", all="Required and optional"),
                               prop("Runs on", "choice", [{"id": "whole", "name": "Whole asset"}, {"id": "part", "name": "Parts"}], id="on", icon="scope", all="Whole asset and parts")],
                              lambda r: {"needed": "yes" if r["required"] else "no", "on": r["on"]}, ["needed", "on", "asset-type", "stages", *tagged]),
        "tools": table("Tools", "tool", area["tools"], "use", [], lambda r: {}, ["asset-type", "stages", *tagged])}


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


def face(user):
    """How the picture of a user looks. Its shape comes from what they are."""
    return {"letters": letters(user["name"]), "color": user.get("color") or COLORS[crc32(user["id"].encode()) % len(COLORS)]}


def team_collection(team, under, refused):
    """The people and agents of a project, each a record, in the order of its team.json."""
    rows = []
    for m in team:
        at = nesting.link("user", m["id"])
        rows.append({"id": m["id"], "type": "user", "name": m["name"], "about": m["about"], "problems": refused.get(at, []), "face": face(m),
                     "properties": {"user-type": m["type"], **({"manager": m["manager"]} if "manager" in under.get(at, {}) else {})}})
    return {"name": "Team", "shows": ["status", "user-type", "manager", "open-work"], "records": rows, "properties": [
        prop("User type", "choice", nesting.TYPES["user"]["types"], icon="type"), prop("Manager", "choice", users(team), names=True)]}


def users(team):
    types = {t["id"]: t["name"] for t in nesting.TYPES["user"]["types"]}
    return [{"id": m["id"], "name": m["name"], "about": f"{types[m['type']]}. {m['about']}", "record": nesting.link("user", m["id"])} for m in team]


def project_collections(project, found, shelf, team=(), assets=()):
    """Every epic and task, and the team. Where an epic or task stands is the status someone gave it.

    `found` is every tasks.json, and a project has one. `team` is None while its file cannot be read, and then nobody a task names is wrong. `assets` maps the link of every asset in the project to its name. Returns the collections, what sits under what, and notices.
    """
    rows, log, notices, shared, tasks, folder, marks = [], [], [], {"statuses": []}, {}, None, []
    place = lambda file: file.parent.relative_to(project).as_posix()  # noqa: E731
    first, *more = sorted(found) or [None]
    if more:
        notices.append(f"A project has one folder of tasks, so move those in {' and '.join(map(place, more))} to {place(first)}.")
    if first:
        folder = first.parent
        marks = [shelf.look(f) for f in folder.glob("*.json")]
        try:
            shared, tasks = read_tasks(first)
        except Invalid as e:
            notices.append(f"Skipped tasks in {place(first)}: {e}")
        else:
            notices += [f"Invalid task {k}: {t}" for k, t in tasks.items() if isinstance(t, Invalid)]
            if lost := sorted(d.name for d in (folder / "comments").glob("*") if d.is_dir() and d.name not in tasks):
                notices.append(f"Comments without a task: {', '.join(lost)}. If a task file was renamed, rename its folder in comments too.")

    link, good = nesting.link, {k: t for k, t in tasks.items() if not isinstance(t, Invalid)}
    saved = [*((link(t["type"], k), t["type"], t["name"], t) for k, t in good.items()), *((link("user", m["id"]), "user", m["name"], m) for m in team or ())]
    known = {at: ("asset", name) for at, name in dict(assets).items()} | {link("task", k): (None, k) for k in tasks if k not in good} | {link("user", t["assignee"]): (None, t["assignee"]) for t in good.values() if team is None and "assignee" in t} | {at: (type, name) for at, type, name, _ in saved}
    under, refused = nesting.arrange(saved, known)
    team = team or ()
    people = {m["id"]: m["name"] for m in team}

    own, props = [status_of(**s) for s in shared["statuses"]], shared.get("properties", [])
    if own:
        try:
            newest = max([m[0] / 1e9 for m in marks if m] + [folder.stat().st_mtime])  # the folder's own time shows when a task was deleted
            now = {k: t["status"] for k, t in good.items()} | {activity.assignee(k): t["assignee"] for k, t in good.items() if "assignee" in t}
            log = activity.keep(folder, now, newest, unclear={x for k in tasks if k not in good for x in (k, activity.assignee(k))})
        except (Invalid, OSError) as e:
            notices.append(f"Could not update activity log for the tasks: {reason(e)}")
    moved, logs = {}, []  # by task, so the log is read once
    for i, r, what in activity.moves(log):
        moved.setdefault(r["of"], []).append((i, r, what))

    def then(id):
        """The status a task had, also one tasks.json no longer has."""
        return stood([*own, {"id": id, "name": id, "tone": "plain"}], id)
    for k, t in tasks.items():
        row = {"id": k, "name": k, "status": INVALID, "properties": {}, "problems": []}
        if isinstance(t, Invalid):
            rows.append({**row, "problems": str(t).splitlines()})
            continue
        at = link(t["type"], k)
        above = under.get(at, {})
        file = folder / f"{k}.json"
        written, problems = comments_on(file, shelf)
        all_files = [entry(f) for r in (t, *written) for f in r.get("files", [])]
        show = partial(files, shelf, folder, info=Info(all_files))
        notes = comment_events(k, written, show, lambda id: id and then(id))
        moves = [event(k, i, r["at"], f"{'Added to' if what == 'added' else 'Moved to'} {then(r['to'])['name']}", "plan" if what == "added" else "moved", r.get("who"), status=then(r["to"]))
                 for i, r, what in moved.get(k, []) if r["to"]]
        given = [event(k, i, r["at"], f"Assigned to {people.get(r['to'], r['to'])}" if r["to"] else "Assignee removed", "assigned", r.get("who"), whom=link("user", r["to"]) if r["to"] in people else None) for i, r, _ in moved.get(activity.assignee(k), [])]
        events = newest_first(notes + moves + given)
        listed = show(t.get("files", []))
        picture = cover([*(f for e in events for f in reversed(e.get("files", []))), *listed])
        row.update(type=t["type"], name=t["name"], status=stood(own, t["status"]), files=listed, activity=events, mentions=[link("asset", a) for a in t.get("mentions", [])],
                   problems=[*refused.get(at, []), *problems, *info_problems([(t["name"], f) for f in all_files], "task")],
                   detail={"file": shelf.within(file), "comments": unresolved(written)},
                   properties={"requested-by": t["requested_by"], **({"assignee": t["assignee"]} if "assignee" in above else {}), **({"branch": t["branch"]} if "branch" in t else {}),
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
        logs.append(("tasks", row, events))

    def said(name, id, known, **more):
        """What tasks say in words of their own, or by the ID of a user in `known`. Whatever is there are its choices, so nobody keeps a list."""
        found = [{"id": v, "name": known.get(v, v), **({"record": link("user", v)} if v in known else {})} for v in {r["properties"][id] for r in rows if id in r["properties"]}]
        return prop(name, "choice", sorted(found, key=lambda c: (c["name"].casefold(), c["id"])), id=id, names=True, **more)
    shown = ["status", "assignee", *(p["id"] for p in props if p["kind"] in ("date", "choice", "share")), "progress", "open-work", "comments", "at"]
    return {"tasks": {"name": "Tasks", "shows": shown, "records": rows, "properties": [
        stands(own, rows), prop("Assignee", "choice", users(team), names=True),
        said("Requested by", "requested-by", people, all="All requesters", none="No requester"), *props, said("Branch", "branch", {}), prop("Pull request", "link"), *DATES]},
        "tasks.activity": log_of("Tasks", logs), "team": team_collection(team, under, refused)}, under, notices
