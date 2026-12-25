"""Try something different from one stage onward, without touching the original.

python fork.py AREA.json ASSET.json STAGE NEW_FOLDER [--name NAME]

The fork keeps the type and tags. Every step before STAGE must be done. Its files, attachments and report are copied, and the files stay fixed.
STAGE and everything after it start empty. Later changes to the original never reach the fork.
"""
import argparse
import json
import re
from pathlib import Path
from shutil import copy2
from tempfile import TemporaryDirectory

from disk import write
from find import project_around
from status import Invalid, before, copies, fingerprint, key, plan, read_json, recorded, status, with_missing
from tasks import read_team

PLANNED = ("part", "stage", "after")


def split(area, asset, stage, name, new_id, team=()):
    """The new asset, as data."""
    now, whole = status(area, asset, team=team), with_missing(area, asset)
    if stage not in [s["stage"] for s in whole["steps"]]:
        raise Invalid(f"no step is planned at {stage}")
    if new_id == asset["id"]:
        raise Invalid("give the fork its own name")
    fixed = {key(s) for s in before(area, whole, stage)}
    steps, waits, _ = plan(area, whole)
    found = [f"approve {k} before forking at {stage}" for k in sorted(fixed) if now[k]["status"] != "done"]
    found += [f"{k} was built on {w}, so fork at an earlier stage" for k in sorted(fixed) for w in waits[k] if w not in fixed]
    if found:
        raise Invalid("\n".join(found))
    new = {k: v for k, v in asset.items() if k not in ("fork", "canceled")}
    new.update(id=new_id, name=name, fork={
        "origin": {"id": asset["id"], "name": asset["name"]}, "stage": stage,
        "inherited": {k: fingerprint(steps[k]) for k in sorted(fixed)}})
    new["steps"] = [{k: v for k, v in s.items() if k in PLANNED or key(s) in fixed and k != "live"} for s in asset["steps"]]
    return new


def fork(area, asset_file, stage, folder, name=None):
    asset_file, folder = Path(asset_file).resolve(), Path(folder).resolve()
    source = asset_file.parent
    if folder.exists() or folder.is_relative_to(source):
        raise Invalid("choose a new folder outside the original's")
    new_id = re.sub(r"[^a-z0-9]+", "-", folder.name.lower()).strip("-")
    if not new_id:
        raise Invalid("use letters from a to z or numbers in the folder's name. The fork's id is made from it")
    team = read_team(project) if (project := project_around(source)) else ()
    new = split(area, read_json(asset_file), stage, name or folder.name, new_id, team)
    status(area, new, source, team)  # refuses missing or edited files before anything is copied
    folder.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=folder.parent, prefix=".fork-") as tmp:
        out = Path(tmp) / "asset"
        out.mkdir()
        for s in new["steps"]:
            for path in dict.fromkeys(p for f in recorded(s) for p in [*([f["path"]] if "path" in f else []), *copies(f)]):
                (out / path).parent.mkdir(parents=True, exist_ok=True)
                copy2(source / path, out / path)
        status(area, new, out, team)  # in case one was edited while it was being copied
        write(out / asset_file.name, json.dumps(new, indent=2, ensure_ascii=False) + "\n")  # last, so a dashboard never finds half a fork
        out.rename(folder)
    return new


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("area", type=Path)
    ap.add_argument("asset", type=Path)
    ap.add_argument("stage")
    ap.add_argument("folder", type=Path)
    ap.add_argument("--name")
    args = ap.parse_args()
    try:
        made = fork(read_json(args.area), args.asset, args.stage, args.folder, args.name)
    except (Invalid, OSError) as e:
        raise SystemExit(f"Not forked\n{e}")
    print(f"{made['name']} starts at {args.stage} in {args.folder}")
