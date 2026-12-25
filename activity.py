"""Keep a log of what moved, and when, beside each asset and the tasks.

Nobody writes entries by hand. Comparing where things stand with the last line about each one shows what moved.
Running this twice, or from two places, adds nothing new.
"""
import json
import time
from hashlib import sha256
from pathlib import Path

from disk import alone, utc, when
from status import Invalid, key, listed_as, shape

CANCELED = "/canceled"  # stands for the asset itself in its log. No step can be called this


def whole(data):
    """A log without the half line a program leaves at its end when it stops while writing."""
    start = data.rfind(b"\n") + 1
    try:
        json.loads(data[start:] or b"{}")
        return data
    except ValueError:
        return data[:start]


def read(folder):
    file = Path(folder) / "activity.jsonl"
    if not file.is_file():
        return []
    rows = []
    for n, line in enumerate(whole(file.read_bytes()).split(b"\n"), 1):
        if not line.strip():
            continue
        try:
            row = json.loads(line)
            shape("activity", row)
        except (ValueError, Invalid) as e:
            raise Invalid(f"Activity log line {n}: {e}") from None
        rows.append(row)
    return rows


def replay(known, row):
    """Bring `known`, which maps each step or task to (where it stands, its files), up to date with one line."""
    if "of" in row:
        known[row["of"]] = (row["to"], row.get("files"))
    else:
        known.clear()
        known.update({k: (to, row.get("files", {}).get(k)) for k, to in row["to"].items()})


def news(rows, now, at, files, who, unclear, later, why):
    """The lines that would bring the log up to date."""
    if not rows:
        start = [{"at": at, "to": {k: to for k, to in now.items() if k not in why}, **({"files": files} if files else {})}]
        return start + (news(start, now, at, files, who, unclear, later, why) if why else [])
    known = {}
    for r in rows:
        replay(known, r)
    gone = [k for k, (to, _) in known.items() if to and k not in now and k not in unclear]
    new = [{"at": max(at, rows[-1]["at"], later.get(k, "")), "of": k, "to": now.get(k), **({"files": files[k]} if files.get(k) else {}), **({"who": who[k]} if who.get(k) else {}), **({"why": why[k]} if k in why else {})}
           for k in [*now, *gone] if (now.get(k), files.get(k)) != known.get(k)]
    return sorted(new, key=lambda r: r["at"])


def keep(folder, now, modified, files=None, who=None, unclear=(), later=None, why=None):
    """Add a line for everything that moved, and return the whole log.

    `now` maps each step or task to where it stands. `modified` is when the files changed.
    `who` names whoever moved it, for those where that is known.
    `unclear` names the ones that cannot be read right now, which does not mean they are gone.
    `later` maps those that something else moved to when that changed, which counts if it is after the files.
    `why` gives the reason for those that have one.
    """
    past = lambda t: when(min(t, time.time()))  # noqa: E731
    given = now, past(modified), files or {}, who or {}, unclear, {k: past(t) for k, t in (later or {}).items()}, why or {}
    rows = read(folder)
    if not news(rows, *given):
        return rows
    file = Path(folder) / "activity.jsonl"
    with alone(file):
        rows = read(folder)  # someone else may have just written the same news
        new = news(rows, *given)
        if new:
            old = whole(file.read_bytes())
            with file.open("r+b") as f:
                f.truncate(len(old))
                f.seek(len(old))
                f.write((b"\n" if old and not old.endswith(b"\n") else b"") + "".join(json.dumps(r, ensure_ascii=False) + "\n" for r in new).encode("utf-8", "replace"))
    return rows + new


def assignee(task):
    """How the log names who has a task. No task can be called that, since it is a file name."""
    return f"{task}/assignee"


def tell(folder, moved, who, at=None, files=None):
    """Write the lines about what somebody just moved, since nothing else says who it was. `moved` maps each step or task to where it stands now, or None, and `files` each step to the files it has now. `at` is when, if not now. Only while no sync can run, or that would write them first."""
    rows, known = read(folder), {}
    for r in rows:
        replay(known, r)
    if rows:
        keep(folder, {k: to for k, to in ({k: to for k, (to, _) in known.items()} | moved).items() if to}, at or time.time(), {k: had for k, (_, had) in known.items() if had} | (files or {}), dict.fromkeys(moved, who))


def asset_files(asset):
    listed = lambda rows, mark="": sorted(mark + listed_as(f) + (f.get("name", "") if "link" in f else f["sha256"]) for f in rows)  # noqa: E731
    return {key(s): sha256("".join(listed(s["files"]) + listed(s.get("attachments", []), "attachment ")).encode()).hexdigest()[:12] for s in asset["steps"] if s.get("files")}


def asset_now(steps, files):
    """Nothing is news about a step before its files are handed in, whatever its status. A live file is, by itself. What makes a step done is its review, so the log says it was approved."""
    return {k: "not started" if k not in files else "approved" if s["status"] == "done" else s["status"] for k, s in steps.items()}


def back(step, now):
    """Whether a step is in review again although it was reviewed, because its area's rules ask for more than that review covers."""
    return now["status"] == "in review" and "review" in step.get("report", {})


def asset_by(asset, steps, rows):
    """Who caused each status, as far as the asset says it: the reviewer for a verdict given since the log last named the step, the maker for files it doesn't know yet, and whoever recorded what failed, if that was one user. Anything else can be the work of anybody, so nobody is named."""
    known, last, own, out = {}, {}, asset_files(asset), {}
    for r in rows:
        replay(known, r)
        last.update(dict.fromkeys([r["of"]] if "of" in r else r["to"], r["at"]))
    for s in asset["steps"]:
        k, review, stands = key(s), s.get("report", {}).get("review"), steps[key(s)]["status"]
        failed = [r.get("who") for r in s.get("report", {}).get("results", []) if r["outcome"] == "fail"]
        if review and stands == {"approved": "done"}.get(review["verdict"], review["verdict"]):
            out[k] = review["who"] if utc(review["at"]) >= last.get(k, "") else None
        elif stands == "in review" and k in own and own[k] != known.get(k, (None, None))[1]:
            out[k] = s["maker"]
        elif stands == "needs changes" and failed and all(w == failed[0] for w in failed):
            out[k] = failed[0]
    return out


def reopened(asset, steps):
    """The steps that new rules reopened, and all that wait for one of them."""
    first = {key(s) for s in asset["steps"] if back(s, steps[key(s)])}
    moved = lambda k: k in first or any(map(moved, steps[k]["waiting"]))  # noqa: E731
    return [k for k in steps if moved(k)]


def began(rows, k):
    """When the log first knew this step or task."""
    return next((r["at"] for r in rows if (r["of"] == k if "of" in r else k in r["to"])), None)


def handed_in(rows):
    """When each step got the files it has now."""
    known, out = {}, {}
    for r in rows:
        old = dict(known)
        replay(known, r)
        out |= {k: r["at"] for k, (_, files) in known.items() if files and files != old.get(k, (None, None))[1]}
    return out


def files_at(rows, at):
    """The files each step had at that moment. For one before the log it is what the first line says."""
    known = {}
    for n, r in enumerate(rows):
        if n and r["at"] > at:
            break
        replay(known, r)
    return {k: files for k, (_, files) in known.items()}


def moves(rows):
    """Every line about one step or task, with what kind of news it is."""
    known = {}
    for n, r in enumerate(rows):
        if "of" in r:
            before = known.get(r["of"], (None, None))[0]
            yield n, r, "removed" if r["to"] is None else "added" if before is None else "moved" if before != r["to"] else "updated"
        replay(known, r)
