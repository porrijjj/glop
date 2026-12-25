"""Change an asset: hand in the files of a step, record what a validation found, review it, or change what its file says about the whole asset.

Every rule is applied before anything is saved, and a review that no longer stands in the asset goes to the earlier ones first.
"""
import copy
import json
from pathlib import Path
from shutil import copy2

import reviews
from disk import alone, when, write
from status import Invalid, digest, entry, file_problems, handed_in, key, listed_as, plan, read_json, results_for, status, validations_for

KEPT_HERE = ("asset.json", "activity.jsonl", "comments", "reviews.json")  # these change with every command, so no step can list them
SHORT = 8  # the least of a revision that names one


def changing(area, asset_file, change, team=()):
    """Save what `change` makes of an asset, while no other command can. Returns the asset and where its steps then stand.

    `change` gets the asset and where its steps stand, changes it in place, and can return (file, place) pairs to copy beside it. `team` is what read_team returns.
    """
    file = Path(asset_file)
    with alone(file.with_name("activity.jsonl")):  # the asset itself is replaced, which Windows refuses while someone holds it
        text, old = file.read_bytes(), read_json(file)
        stood, new = status(area, old, team=team), copy.deepcopy(old)
        copied = change(new, stood) or []
        stands, after = status(area, new, team=team), {key(s): s for s in new["steps"]}
        if file.read_bytes() != text:
            raise Invalid(f"{file.name} changed while running; try again")
        for source, place in copied:
            place.parent.mkdir(parents=True, exist_ok=True)
            try:
                place.open("xb").close()  # only a name nobody has, also when another program just took it
            except FileExistsError:
                raise Invalid(f"{place.name} was just written by someone else; try again") from None
            copy2(source, place)
        for s in copy.deepcopy(old["steps"]):
            if review := s.get("report", {}).get("review"):
                if after.get(key(s), {}).get("report", {}).get("review") != review:
                    reviews.put_away(file, old, s, stood[key(s)]["revision"])
        if new != old:
            write(file, json.dumps(new, indent=2, ensure_ascii=False) + "\n")
    return new, stands


def the_step(asset, step):
    """The step of the asset's file with this stage and part. One it has no line for yet gets one."""
    found = next((s for s in asset["steps"] if key(s) == key(step)), None)
    if found is None:
        asset["steps"].append(found := dict(step))
    return found


def found_at(home, given):
    """The file someone means, from the folder they are in or from that of the asset."""
    places = sorted({p for p in ((Path.cwd() / given).resolve(), (home / given).resolve()) if p.is_file()})
    if not places:
        raise Invalid(f"{given} is a folder, so name the files in it" if (Path.cwd() / given).is_dir() or (home / given).is_dir() else f"File not found: {given}")
    if len(places) > 1:
        raise Invalid(f"{given} matches {' or '.join(p.as_posix() for p in places)}; give its full path")
    if places[0].is_relative_to(home) and places[0].relative_to(home).parts[0] in KEPT_HERE:
        raise Invalid(f"{given} belongs to the asset itself, so leave it out")
    return places[0]


def beside(home, given):
    """The place of a file in the asset's folder."""
    file = found_at(home, given)
    if not file.is_relative_to(home):
        raise Invalid(f"{given} is outside the asset's folder, so put it in {home.as_posix()} first")
    return file.relative_to(home).as_posix()


def hand_in(area, asset_file, step, files, who, attachments=(), note=None, team=()):
    """Hand in these files in place of all that the step had. Returns whether anything changed, and what is no longer handed in.

    What was recorded about a file, such as where it came from, stays with it.
    """
    home, out = Path(asset_file).resolve().parent, {}

    def rows(given, known):
        for f in dict.fromkeys(f if "://" in f else beside(home, f) for f in given):
            said = {k: v for k, v in known.get(f, {}).items() if k != "sha256"}
            yield said | ({"link": f} if "://" in f else {"path": f, "sha256": digest(home / f)})

    def change(asset, stood):
        s = the_step(asset, step)
        old, live = handed_in(s), [entry(f) for f in s.get("live", [])]
        known = {listed_as(f): f for f in [*live, *old]}
        new = {"files": list(rows(files, known)), **({"attachments": more} if (more := list(rows(attachments, known))) else {})}
        out["changed"] = new != {k: s[k] for k in ("files", "attachments") if k in s} or note not in (None, s.get("note"))
        here = {listed_as(f) for f in handed_in(new)}
        out["left"] = [listed_as(f) for f in old if listed_as(f) not in here]
        if not out["changed"]:
            return
        still = [f for f in s.get("live", []) if listed_as(entry(f)) not in here]
        for k in ("maker", "note", "files", "attachments", "live", "report"):
            s.pop(k, None)
        s.update(maker=who, **({"note": note} if note else {}), **new, **({"live": still} if still else {}))
    asset, stands = changing(area, asset_file, change, team)
    return out["changed"], out["left"], asset, stands


def looked_at(area, asset, home, step, seen, revision):
    """Refuse a judgment on anything but the files that are handed in now, and that nobody changed since. Those of the steps it is built on count too."""
    if "files" not in step:
        raise Invalid(f"{key(step)}: nothing is handed in yet")
    (steps, waits, _), under = plan(area, asset), [key(step)]
    for k in under:
        under += [w for w in waits[k] if w not in under]
    if wrong := list(file_problems({"steps": [{x: v for x, v in steps[k].items() if x != "report"} for k in under]}, home)):
        raise Invalid("\n".join([*wrong, "Hand in the current files first"]))
    if len(seen) < SHORT or not revision.startswith(seen.lower()):
        raise Invalid(f"{key(step)}: revision {seen} is not the one handed in now, which is {revision[:SHORT]}, so look at its files first")


def saved(home, evidence):
    """Evidence as a report lists it, and what to copy beside the asset. A file from outside goes into evidence/, and never over another one, so ask only while nobody else can change the asset."""
    rows, copied, taken = [], [], {}
    for given in dict.fromkeys(evidence):
        file, own = found_at(home, given), None
        made = digest(file)
        if file.is_relative_to(home):
            own = file.relative_to(home).as_posix()
        for n in range(1, 1000):
            if own:
                break
            place = home / "evidence" / (f"{file.stem}-{n}{file.suffix}" if n > 1 else file.name)
            there = taken.get(place.name.casefold()) or (digest(place) if place.is_file() else None)
            if there in (None, made):
                own, taken[place.name.casefold()] = place.relative_to(home).as_posix(), made
                if not place.is_file():
                    copied.append((file, place))
        rows.append({"path": own, "sha256": made})
    return rows, copied


def report_on(step, revision):
    """The report about this revision, or a new one."""
    old = step.get("report")
    return old if old and old["revision"] == revision else {"revision": revision, "results": []}


def about(result):
    """What a result is about. A report holds one for each."""
    return result["validation"], result.get("file"), result.get("where")


def record(area, asset_file, step, seen, result, evidence=(), against=None, team=()):
    """Record one result, in place of an earlier one about the same. Returns its evidence as it is listed.

    A review whose reviewer saw the earlier result is not about this one, so it goes to the earlier reviews and somebody has to review again.
    """
    home, places = Path(asset_file).resolve().parent, []

    def change(asset, stood):
        rows, copied = saved(home, evidence)
        if against:
            given = dict(zip(dict.fromkeys(evidence), rows))
            to = given[against]["path"] if against in given else beside(home, against)
            rows = [r if r["path"] == to else {**r, "against": to} for r in rows]
        new = {**result, **({"evidence": rows} if rows else {})}
        places[:] = [r["path"] for r in rows]
        s = the_step(asset, step)
        revision = stood[key(step)]["revision"]
        looked_at(area, asset, home, s, seen, revision)
        now = report_on(s, revision)
        old = next((r for r in now["results"] if about(r) == about(new)), None)
        if old and {**old, "who": None} == {**new, "who": None}:  # found again, which is no news
            return []
        now["results"] = [new if r is old else r for r in now["results"]] if old else [*now["results"], new]
        if old and new["validation"] in now.get("review", {}).get("validations", []):
            del now["review"]
        s["report"] = now
        return copied
    return places, *changing(area, asset_file, change, team)


def review(area, asset_file, step, seen, given, evidence=(), sure=None, team=()):
    """Save the review someone gives, about the results there are now. `sure` gets the asset and its step, and can refuse it."""
    home, places = Path(asset_file).resolve().parent, []

    def change(asset, stood):
        rows, copied = saved(home, evidence)
        places[:] = [r["path"] for r in rows]
        s = the_step(asset, step)
        revision = stood[key(step)]["revision"]
        looked_at(area, asset, home, s, seen, revision)
        now = report_on(s, revision)
        s["report"] = now
        saw = list(dict.fromkeys(r["validation"] for r in results_for(validations_for(area, asset, s), s)))
        now["review"] = {"at": when(), **given, "validations": saw, **({"evidence": rows} if rows else {})}
        if sure:
            sure(asset, s)
        return copied
    return places, *changing(area, asset_file, change, team)
