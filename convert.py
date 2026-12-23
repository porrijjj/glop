"""Bring boards and assets saved for an earlier core up to the formats this one reads.

python convert.py FOLDER                          every board and asset in a project or a followed folder
python convert.py PLACE/board.json                one board
python convert.py PLACE/asset.json --type ID      one asset
  --area AREA.json       the area of the assets. Repeat it for several. The skill this core sits in when left out
  --type ID              the type of every asset converted now. Only needed when an area has several
  --project PROJECT      for a followed folder, the project that follows it, which holds the logs of its assets

Board format 2 has no color on a property's choices, because each property now has one of its own. This removes those colors.
Asset format 3 has a type and no part that stands for the whole asset. The one part everything was inside becomes the asset itself.
The asset, its comments and its activity log change together. An approval that counted still counts for the same files, and no other one starts to.

Whatever cannot be converted is left as it was, with the reason. Running it again changes nothing.
"""
import argparse
import json
import sys
from graphlib import CycleError, TopologicalSorter
from hashlib import sha256
from pathlib import Path

import activity
import comments
from boards import confirm_board, saved_format
from disk import alone, write
from find import followed, walk
from status import Invalid, confirm_area, confirm_format, fingerprint, key, plan, read_json, revisions, shape, stages_of, status

ROOT = Path(__file__).resolve().parent


def board_2(board):
    """The same board in format 2."""
    colorless = [{**p, "choices": [{k: v for k, v in c.items() if k != "tone"} for c in p["choices"]]} if "choices" in p else p for p in board.get("properties", [])]
    return {**board, "format": 2, **({"properties": colorless} if "properties" in board else {})}


def as_text(data):
    return json.dumps(data, indent=2, ensure_ascii=False) + "\n"


def convert_board(file):
    """Return whether the board had to change. A board that would still break a rule is left alone."""
    board = read_json(file)
    if saved_format(board) != 1:
        confirm_board(board)
        return False
    try:
        board = board_2(board)
    except (AttributeError, TypeError):
        raise Invalid(f"{file.name} is not a board") from None
    confirm_board(board)
    return write(file, as_text(board))


# ---------- assets, from format 2 to 3 ----------

def old_key(step):
    return f"{step['part']}.{step['stage']}"


def counted_before(asset, order):
    """What format 2 made of an asset: the revision of each step, and the steps whose approval counted."""
    steps = {old_key(s): s for s in asset["steps"]}
    waits = {}
    for k, s in steps.items():
        earlier = [e for o in order[: order.index(s["stage"])] if (e := f"{s['part']}.{o}") in steps]
        waits[k] = sorted({*earlier[-1:], *s.get("after", [])})
    revision, approved = {}, set()
    for k in TopologicalSorter(waits).static_order():
        step = steps[k]
        lines = sorted(f"{f['path']} {f['sha256']}" for f in step.get("files", [])) + [f"{w} {revision[w]}" for w in waits[k]]
        revision[k] = sha256("\n".join(lines).encode()).hexdigest()
        report = step.get("report", {})
        if report.get("revision") == revision[k] and report.get("review", {}).get("verdict") == "approved" and approved.issuperset(waits[k]):
            approved.add(k)
    return revision, approved


def choose_type(area, wanted):
    types = [t["id"] for t in area["types"]]
    if wanted in types:
        return wanted
    if len(types) == 1:
        return types[0]
    if wanted:
        raise Invalid(f"Unknown type {wanted} for {area['id']}, so use --type with one of: {', '.join(types)}")
    raise Invalid(f"area {area['id']} has several types ({', '.join(types)}), so run convert.py again with --type ID")


def needed_after(area, asset):
    """Take out of `after` what the core now works out by itself, and what would be the wrong way round: a part no longer waits for the whole asset at the same stage."""
    _, waits, order = plan(area, {**asset, "steps": [{k: v for k, v in s.items() if k != "after"} for s in asset["steps"]]})
    upstream = {}
    for k in order:
        upstream[k] = {*waits[k]}.union(*(upstream[w] for w in waits[k]))
    out = []
    for s in asset["steps"]:
        kept = [w for w in s.get("after", []) if w not in upstream or w not in upstream[key(s)] and key(s) not in upstream[w]]
        out.append({k: kept if k == "after" else v for k, v in s.items() if k != "after" or kept})
    return {**asset, "steps": out}


def asset_3(area, asset, wanted):
    """The same asset in format 3, and what each of its steps is called now."""
    if not all(isinstance(asset.get(k), list) and all(isinstance(r, dict) for r in asset[k]) for k in ("parts", "steps")):
        raise Invalid("asset.json does not list its parts and steps")
    kind = choose_type(area, wanted)
    top = [p for p in asset["parts"] if "parent" not in p]
    if len(top) != 1:
        raise Invalid(f"has {len(top)} top-level parts ({', '.join(str(p.get('name')) for p in top)}), which belong in separate assets; split it by hand and run convert.py again" if top
                      else "has no top-level part, so nothing says what the whole asset is")
    whole = top[0]["id"]
    stages = {s["id"]: s for s in stages_of(area, {"type": kind})}
    for s in asset["steps"]:
        if s["stage"] not in stages:
            raise Invalid(f"Step {old_key(s)}: stage {s['stage']} is not in type {kind}, so choose another type or change the plan by hand")
        if stages[s["stage"]]["holds"] == "one":
            for listed, what, fix in (("files", "files", "keep one main file (move supporting files to attachments or split into separate assets)"), ("live", "live files", "leave at most one live file")):
                if len(s.get(listed, [])) > 1:
                    raise Invalid(f"{old_key(s)} has {len(s[listed])} {what}, but stage {s['stage']} holds only one; {fix} and run convert.py again")

    def renamed(k):
        return k.removeprefix(f"{whole}.")
    # The area file is already in its new format, where only the type says the order. It used to be the order of all stages, so read the asset the way more of its reports agree with.
    def agreeing(order):
        try:
            revision, _ = counted_before(asset, order)
        except CycleError:
            return -1
        return sum(s.get("report", {}).get("revision") == revision[old_key(s)] for s in asset["steps"])
    revision, approved = counted_before(asset, max((list(stages), [s["id"] for s in area["stages"]]), key=agreeing))

    parts = [{k: v for k, v in p.items() if (k, v) != ("parent", whole)} for p in asset["parts"] if p is not top[0]]
    steps, planned = [], {s["stage"] for s in asset["steps"] if s["part"] == whole}
    for s in asset["steps"]:
        if s["stage"] not in planned:
            planned.add(s["stage"])
            steps.append({"stage": s["stage"]})
        steps.append({k: [renamed(w) for w in v] if k == "after" else v for k, v in s.items() if (k, v) != ("part", whole)})
    rest = {k: v for k, v in asset.items() if k not in ("format", "area", "parts", "steps")}
    new = needed_after(area, {"format": 3, "area": asset["area"], "type": kind, **rest, **({"parts": parts} if parts else {}), "steps": steps})

    now = revisions(*plan(area, new))
    was = {renamed(k): r for k, r in revision.items()}
    for s in new["steps"]:
        report = s.get("report")
        if report:
            review = report.get("review")
            current = report["revision"] == was[key(s)]
            s["report"] = {**report, "revision": now[key(s)] if current else report["revision"],
                           **({"review": {**review, "validations": list(dict.fromkeys(r["validation"] for r in report["results"]))}} if review else {})}
    if "fork" in new:
        files = {key(s): fingerprint(s) for s in new["steps"]}
        new["fork"] = {**new["fork"], "inherited": {renamed(k): files.get(renamed(k), r) if was.get(renamed(k)) == r else r for k, r in new["fork"]["inherited"].items()}}
    status(area, new)
    confirm_approvals(area, new, {renamed(k) for k in approved})
    return new, renamed


def confirm_approvals(area, new, before):
    """Which steps count as approved must not change. A validation the area only asks for since then is no reason to refuse, so none is required here."""
    relaxed = {**area, "validations": [{**v, "required": False} for v in area["validations"]]}
    after = {k for k, row in status(relaxed, new).items() if row["status"] == "approved"}
    lost, gained = sorted(before - after), sorted(after - before)
    if lost:
        raise Invalid(f"{', '.join(lost)} would no longer count as approved, because the whole asset now waits for its parts at each stage; change the plan by hand and run convert.py again")
    if gained:
        raise Invalid(f"{', '.join(gained)} would start to count as approved; review it by hand first and run convert.py again")


def convert_asset(file, areas, wanted=None, logs=None):
    """Return whether the asset had to change. `logs` is where its log is, when that is not beside it."""
    with alone(file):  # whoever adds a comment holds it too
        asset, saved = read_json(file), file.read_bytes()
        if not isinstance(asset, dict) or asset.get("format") != 2:
            confirm_format(asset)
            shape("asset", asset)
            return False
        if asset.get("area") not in areas:
            raise Invalid(f"could not find area {asset.get('area')}, so pass its area.json with --area")
        area = areas[asset["area"]]
        try:
            new, renamed = asset_3(area, asset, wanted)
        except CycleError as e:
            raise Invalid(f"Circular step dependency: {' -> '.join(e.args[1])}") from None
        except (KeyError, TypeError, AttributeError) as e:
            raise Invalid(f"asset.json breaks a rule of its own format ({type(e).__name__}: {e})") from None
        changes = {}
        notes, log = file.with_name("comments.json"), Path(logs or file.parent) / "activity.jsonl"
        if rows := comments.read(file):
            changes[notes] = as_text({"format": 1, "comments": [{**r, "step": renamed(r["step"])} for r in rows]})
        if rows := activity.read(log.parent):
            changes[log] = "".join(json.dumps(renamed_line(r, renamed), ensure_ascii=False) + "\n" for r in rows)
        before = {f: f.read_bytes() for f in changes}
        try:
            for f, text in changes.items():
                write(f, text)
        except OSError:
            put_back(before)
            raise
    # The asset itself comes last, because its format says whether all of this is done. If the computer stops before that, running it again finishes the job.
    try:
        if file.read_bytes() != saved:
            raise Invalid("asset.json changed while it was being converted, so run convert.py again")
        return write(file, as_text(new))
    except (OSError, Invalid):
        put_back(before)
        raise


def put_back(files):
    for f, data in files.items():
        write(f, data)


def renamed_line(row, renamed):
    """One line of a log, with its steps called what they are called now."""
    if "of" in row:
        return {**row, "of": renamed(row["of"])}
    return {k: {renamed(s): v for s, v in value.items()} if k in ("to", "files") else value for k, value in row.items()}


def read_areas(files):
    areas = {}
    for file in files:
        area = read_json(file)
        if isinstance(area, dict) and area.get("format") == 1:
            raise Invalid(f"area.json for {area.get('id')} is still in format 1, so update it to format 2 first")
        confirm_area(area)
        areas[area["id"]] = area
    return areas


def log_place(projects, folder):
    """Where the project that follows this folder keeps its log, or None when it is beside the asset."""
    for project in projects:
        for home in followed(project):
            if folder.is_relative_to(home.path) and (place := home.log(folder)).joinpath("activity.jsonl").is_file():
                return place
    return None


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("place", type=Path)
    ap.add_argument("--area", type=Path, action="append", metavar="AREA.json")
    ap.add_argument("--type", metavar="ID")
    ap.add_argument("--project", type=Path, metavar="PROJECT")
    args = ap.parse_args()
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    place, failed = args.place, False
    if not place.exists():
        raise SystemExit(f"{place} does not exist")
    try:
        areas = read_areas(args.area or [f for f in [ROOT.parent / "area.json"] if f.is_file()])
    except Invalid as e:
        raise SystemExit(str(e)) from None
    place = place.resolve()
    for file in sorted(f for f in walk(place) if f.name in ("asset.json", "board.json")) if place.is_dir() else [place]:
        folder = file.parent.name if file.parent in (place, place.parent) else file.parent.relative_to(place).as_posix()
        try:
            changed = convert_board(file) if file.name == "board.json" else convert_asset(file, areas, args.type, log_place([args.project] if args.project else [], file.parent))
            print(folder, "converted" if changed else "already up to date", sep=": ")
        except (Invalid, OSError) as e:
            failed = True
            print(folder, f"not converted - {'; '.join(str(e).splitlines())}", sep=": ")
    raise SystemExit(failed)


if __name__ == "__main__":
    main()
