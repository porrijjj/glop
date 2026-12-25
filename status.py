"""Refuse an asset that breaks the rules, or work out the status of each step."""
import json
import unicodedata
from datetime import date, datetime
from functools import lru_cache
from graphlib import CycleError, TopologicalSorter
from hashlib import sha256
from pathlib import Path

from jsonschema import Draft202012Validator, FormatChecker
from jsonschema.exceptions import SchemaError
from referencing import Registry, Resource

from disk import reason

ROOT = Path(__file__).resolve().parent
WORST_FIRST = ("fail", "open", "pass")
NOT_EMPTY = r"\S"  # how a schema says that a text has to say something


class Invalid(ValueError):
    """The data breaks a rule. The message lists every problem found."""


def no_number(name):
    """Python reads and writes NaN and Infinity, but they are not JSON, so nothing else can read such a file."""
    raise Invalid(f"{name} is not a number")


def finite(text):
    if float("-inf") < (value := float(text)) < float("inf"):
        return value
    raise Invalid(f"{text} is too large a number")


JSON = json.JSONDecoder(parse_constant=no_number, parse_float=finite)  # everything people and agents write is read with it


def read_json(path):
    path = Path(path)
    try:
        return JSON.decode(path.read_text("utf-8-sig"))
    except (OSError, ValueError) as e:
        raise Invalid(f"Could not read {path.name}: {reason(e)}") from None


def problems(validator, value, at):
    for e in validator.iter_errors(value):
        yield f"{'.'.join([at, *map(str, e.absolute_path)])}: {'this is empty, so write something' if e.validator == 'pattern' and e.validator_value == NOT_EMPTY else e.message}"


def schema(file):
    return read_json(ROOT / "schema" / file)


DATES = FormatChecker(())


@DATES.checks("date-time", ValueError)
def exists(value):
    """Whether there is such a day and hour. The pattern beside it says how a moment is written."""
    return not isinstance(value, str) or bool(datetime.fromisoformat(value))


DEFINED = read_json(ROOT / "types.json")
INFO = {p["id"]: p for p in DEFINED["calculated"] if p["how"] == "info"}  # what can be known about an event besides who did it
# A schema can point to another by its file name, and to event-info for the names in INFO. All of them are read once, or every such step would read and search one again.
SHARED = Registry().with_resources([("event-info", Resource.from_contents({"$schema": Draft202012Validator.META_SCHEMA["$id"], "enum": [*INFO]})),
                                    *((f.name, Resource.from_contents(schema(f.name))) for f in (ROOT / "schema").glob("*.json"))]).crawl()


@lru_cache
def validator(name):
    return Draft202012Validator(schema(f"{name}.schema.json"), registry=SHARED, format_checker=DATES)


def confirm_format(name, value):
    number, wanted = value.get("format") if isinstance(value, dict) else None, validator(name).schema.get("properties", {}).get("format", {}).get("const")
    if wanted and type(number) is int and number != wanted:  # nothing else in it can be judged by this format's rules
        raise Invalid(f"This {name} file is saved in format {number} and this core reads format {wanted}, so update whichever is older.")


def shape(name, value):
    confirm_format(name, value)
    found = list(problems(validator(name), value, name))
    if found:
        raise Invalid("\n".join(found))


def unique(rows, what):
    ids = [r["id"] for r in rows]
    return [f"Duplicate {what}: {i}" for i in sorted({i for i in ids if ids.count(i) > 1})]


def fits(prop, value):
    if prop["kind"] == "choice":
        return value in [c["id"] for c in prop["choices"]]
    if prop["kind"] == "number":
        return isinstance(value, (int, float)) and not isinstance(value, bool) and float("-inf") < value < float("inf")
    if prop["kind"] == "share":
        return isinstance(value, (int, float)) and not isinstance(value, bool) and 0 <= value <= 1
    if prop["kind"] == "date":
        try:
            return isinstance(value, str) and date.fromisoformat(value).isoformat() == value  # as 2026-01-31 only
        except ValueError:
            return False
    return isinstance(value, str) and bool(value.strip())


def property_problems(properties):
    return unique(properties, "property") + [f for p in properties for f in unique(p.get("choices", []), f"{p['id']} choice")]


def plain(text):
    """A name the way it is compared: its letters, with their marks, and digits. One without any is only itself."""
    kinds = [(c, unicodedata.category(c)[0]) for c in unicodedata.normalize("NFC", text)]
    return "".join(c for c, kind in kinds if kind in "LMN").casefold() if any(kind in "LN" for _, kind in kinds) else text.strip()


def member(team, by):
    """The user of a team this names, or None. That is the one with this ID, or else the only one whose ID or name is spelled like it. Invalid when it could be several, because then it is none of them."""
    if found := [m for m in team or () if m["id"] == by] or [m for m in team or () if plain(by) in (plain(m["id"]), plain(m["name"]))]:
        if len(found) > 1:
            raise Invalid(f"{by} could be {' or '.join(m['id'] for m in found)}, so use one of these IDs")
        return found[0]
    return None


def in_file(value):
    """A value in a message, as it stands in its file."""
    return json.dumps(value, ensure_ascii=False)


def names(ids):
    return ", ".join(ids)


# What every asset, validation and tool already has a property for, so no tag group can be called that.
OWN = ("type", "status", "status-category", "area", "epic", "progress", "comments", "asset-type", "tags", "stage", "stages", "created", "at", "updated", "needed", "requirement", "on", "runs-on")
TAGS = {"id": "tags", "name": "Tags", "icon": "tag", "several": True}  # the group of every tag that names none, whoever declares it


def tag_groups(declared):
    """Every tag group of an area or a project with the tags in it, Tags first."""
    return [(g, [t for t in declared["tags"] if t.get("group", TAGS["id"]) == g["id"]]) for g in (TAGS, *declared.get("tag_groups", []))]


def unknown_group(id, declared, owner):
    groups = [g["id"] for g in declared.get("tag_groups", [])]
    return f"unknown tag group {id}{f', so use {names(groups)}' if groups else f'; this {owner} has no tag groups, so remove it'}"


def group_problems(declared, owner):
    """What is wrong with the tags and tag groups an area or a project declares."""
    groups = declared.get("tag_groups", [])
    found = unique(declared["tags"], "tag") + unique(groups, "tag group")
    found += [f"Tag {t['id']}: {unknown_group(t['group'], declared, owner)}" for t in declared["tags"] if "group" in t and t["group"] not in [g["id"] for g in groups]]
    found += [f"Tag group {g['id']} has no tags, so give it at least one or remove it" for g, tags in tag_groups(declared)[1:] if not tags]
    return found + [f"Tag group {g['id']}: {g['id'] if g['id'] in OWN else g['name']} is already a built-in property, so use another ID and name" for g in groups if called(g) & {*OWN}]


def called(row):
    """What nothing else beside this tag or tag group can be called: its ID, and its name as one."""
    return {row["id"], row["name"].lower().replace(" ", "-")}


def tag_problems(owner, tags, choices, own):
    """What is wrong with the tags an asset has of an area or a project. `tags` are the IDs of all there are, and `choices` is each tag group with the tags the asset can have."""
    found = [f"Unknown tag {t} for {owner}, so use {names(tags)}" if tags else f"Unknown tag {t}: {owner} has no tags, so remove it" for t in dict.fromkeys(own) if t not in tags]
    found += [f"Duplicate tag {t}, so list each tag only once" for t in dict.fromkeys(own) if own.count(t) > 1]
    return found + [f"{g['name']} takes only one tag, not {names(both)}, so pick one of {names(t['id'] for t in fit)}" for g, fit in choices if not g.get("several") and len(both := [t["id"] for t in fit if t["id"] in own]) > 1]


def confirm_area(area):
    shape("area", area)
    types, tags, groups = {t["id"]: t["stages"] for t in area["types"]}, {t["id"]: t["types"] for t in area["tags"]}, [g["id"] for g in area.get("tag_groups", [])]
    stages, used = {s["id"] for s in area["stages"]}, {s for t in area["types"] for s in t["stages"]}
    found = [f for kind in ("type", "stage", "validation", "tool") for f in unique(area[f"{kind}s"], kind)] + group_problems(area, "area")
    found += [f"Type {t['id']}: unknown stage {s}, so add it to stages or remove it" for t in area["types"] for s in t["stages"] if s not in stages]
    found += [f"Type {t['id']}: optional stage {s} is not in its stages ({names(t['stages'])}), so add {s} to stages or remove it from optional" for t in area["types"] for s in t.get("optional", []) if s not in t["stages"]]
    found += [f"Type {t['id']}: all of its stages are optional, so leave at least one stage out of optional" for t in area["types"] if set(t["stages"]) <= set(t.get("optional", []))]
    found += [f"Stage {s['id']} is not used by any type, so add it to a type or remove it" for s in area["stages"] if s["id"] not in used]
    found += [f"Stage {s['id']}: links need a stage with several files, so set holds to several or remove links" for s in area["stages"] if s.get("links") and s["holds"] != "several"]
    found += [f"Tag {t['id']}: unknown type {k}, so use {names(types)}" for t in area["tags"] for k in t["types"] if k not in types]
    found += [f"Stage {s['id']}: {unknown_group(g, area, 'area')}" for s in area["stages"] for g in s.get("requires", []) if g not in groups]
    held = {g: {k for t in area["tags"] if t.get("group") == g for k in t["types"]} for g in groups}
    for s in area["stages"]:
        own = [t for t, stages in types.items() if s["id"] in stages]
        found += [f"Stage {s['id']}: no tag in {g} supports any of its types ({names(own)}), so remove {g} from requires or add a tag that does" for g in s.get("requires", []) if own and held.get(g) and not held[g] & {*own}]
    for row in area["validations"] + area["tools"]:
        at, own = row["name"], row["types"]
        found += [f"{at}: unknown type {t}, so use {names(types)}" for t in own if t not in types]
        found += [f"{at}: unknown stage {s}, so use {names(sorted(stages))}" for s in row["stages"] if s not in stages]
        found += [f"{at}: unknown tag {t}" + (f", so use {names(tags)}" if tags else f": {area['id']} has no tags, so remove it") for t in row.get("tags", []) if t not in tags]
        # The rest only says something once every name is known.
        found += [f"{at}: type {t} has none of stages {names(row['stages'])}, so remove {t} or add one of its stages" for t in own if t in types and not set(types[t]) & set(row["stages"])]
        found += [f"{at}: stage {s} is not in any of its types ({names(own)}), so remove {s} or add a type that uses it" for s in row["stages"] if s in stages and not any(s in types.get(t, []) for t in own)]
        found += [f"{at}: tag {t} does not support any of its types ({names(own)}), so remove {t} or add a type it supports" for t in row.get("tags", []) if t in tags and not set(tags[t]) & set(own)]
    found += property_problems(area.get("file_properties", []))
    found += info_problems([(row["name"], entry(f)) for row in area["validations"] + area["tools"] for f in row.get("files", [])], "area", area)
    for kind, schema in area.get("data", {}).items():
        try:
            Draft202012Validator.check_schema(schema)
        except SchemaError as e:
            found.append(f"Invalid {kind} data schema: {e.message}")
    if found:
        raise Invalid("\n".join(found))


def confirm_type(area, asset):
    """Its type and tags have to be ones the area has."""
    types, tags = [t["id"] for t in area["types"]], {t["id"]: t["types"] for t in area["tags"]}
    if asset["type"] not in types:
        raise Invalid(f"Unknown asset type {asset['type']} for {area['id']}, so use {names(types)}")
    own = asset.get("tags", [])
    found = tag_problems(area["id"], tags, choices_of(area, asset), own)
    found += [f"Tag {t} does not support type {asset['type']} (only {names(tags[t])}), so remove it" for t in dict.fromkeys(own) if t in tags and asset["type"] not in tags[t]]
    if found:
        raise Invalid("\n".join(found))


def choices_of(area, asset):
    """The tag groups this asset can have a tag of, each with the tags that fit its type."""
    return [(g, fit) for g, tags in tag_groups(area) if (fit := [t for t in tags if asset["type"] in t["types"]])]


def stages_of(area, asset):
    """The stages this asset can go through, in the order its type gives them."""
    pool = {s["id"]: s for s in area["stages"]}
    return [pool[s] for t in area["types"] if t["id"] == asset["type"] for s in t["stages"]]


def with_missing(area, asset):
    """The asset with a step for every stage it still has to go through and has none for: the whole asset, with nothing handed in.

    This is the only place that decides it. Nothing is written to the asset's file. A stage its type calls optional is left out until it has a step.
    """
    has, own = {s["stage"] for s in asset["steps"]}, next(t for t in area["types"] if t["id"] == asset["type"])
    return {**asset, "steps": asset["steps"] + [{"stage": s} for s in own["stages"] if s not in has and s not in own.get("optional", [])]}


def key(step):
    """What a step is called everywhere: its stage alone for the whole asset, part.stage for a part."""
    return f"{step['part']}.{step['stage']}" if "part" in step else step["stage"]


def handed_in(step):
    """Everything a step's revision is about: its main files, with the links among them, and their attachments."""
    return step.get("files", []) + step.get("attachments", [])


def without_links(files):
    """Those that are files here. A link is only an address, and nobody can check what is behind it."""
    return [f for f in files if "link" not in f]


def listed_as(f):
    """What the asset calls a file or a link everywhere: its path or its address."""
    return f["link"] if "link" in f else f["path"]


def loops(parents):
    """Every way round that leads from something back to itself, in one pass over {id: the ids it names}. In each, one names the next and the last names the first."""
    found, done = [], set()
    for start in parents:
        path, left = ([start], [iter(parents[start])]) if start not in done else ([], [])
        while path:
            to = next(left[-1], None)
            if to is None:
                done.add(path.pop())
                left.pop()
            elif to in path:
                found.append(path[path.index(to):])
            elif to not in done:
                path.append(to)
                left.append(iter(parents.get(to, ())))
    return found


def looped(ring):
    """What to say about the first of a ring of names."""
    return f"{ring[0]} leads back to itself through {', '.join(ring[1:]) or 'itself'}, so remove the loop."


def enclosing(asset):
    """Map each part to itself and everything it is inside, from the inside out. None is the whole asset."""
    parents, out, found = {p["id"]: p.get("parent") for p in asset.get("parts", [])}, {None: [None]}, unique(asset.get("parts", []), "part")
    found += [f"Part {k}: unknown parent {at}" for k, at in parents.items() if at is not None and at not in parents]
    found += [looped([f"Part {k}" if i == 0 else k for i, k in enumerate(ring[n:] + ring[:n])]) for ring in loops({k: [at] for k, at in parents.items() if at}) for n in range(len(ring))]
    if found:
        raise Invalid("\n".join(dict.fromkeys(found)))
    for k in parents:
        chain, at = [], k
        while at is not None:
            chain.append(at)
            at = parents[at]
        out[k] = [*chain, None]
    return out


def plan(area, asset):
    """Map each step to the steps it waits for.

    These rules need no words in the asset. `after` is only for anything beyond them.
    - The same section's previous planned stage. If it has none, the previous planned stage of what it is inside.
    - In the same stage, the parts inside it. So the whole asset comes last.
    Each one leads to an earlier stage, or to a deeper part in the same stage. So without `after` they can never form a circle.
    """
    holds, inside = {s["id"]: s["holds"] for s in stages_of(area, asset)}, enclosing(asset)
    linking = [s["id"] for s in stages_of(area, asset) if s.get("links")]
    instead = lambda at="": f", or put the link in {at}{' or '.join(linking)}" if linking else ""  # noqa: E731
    order, steps, found = list(holds), {key(s): s for s in asset["steps"]}, []
    if len(steps) != len(asset["steps"]):
        found.append("Duplicate step in asset plan")
    for k, s in steps.items():
        if s.get("part") not in inside:
            found.append(f"Step {k}: unknown part {s['part']}")
        if s["stage"] not in order:
            found.append(f"Step {k}: stage {s['stage']} is not in type {asset['type']}, so remove it or use {names(order)}")
        elif s["stage"] not in steps:
            found.append(f"Step {k}: stage {s['stage']} is not planned for the whole asset, so add a step for {s['stage']} on the whole asset first")
        elif holds[s["stage"]] == "one":
            if len(s.get("files", [])) > 1:
                found.append(f"{k}: stage {s['stage']} holds only one main file, so keep one file in files and move any supporting files to attachments")
            if len(s.get("live", [])) > 1:
                found.append(f"{k}: stage {s['stage']} holds only one live file, so list only one file in live")
        if s["stage"] in order and s["stage"] not in linking and any("link" in f for f in s.get("files", [])):
            found.append(f"{k}: stage {s['stage']} can't hold links, so hand in a file instead{instead()}")
        for kind, does in (("attachments", "attach"), ("live", "list")):
            if any("link" in entry(f) for f in s.get(kind, [])):
                found.append(f"{k}: {kind} can't hold links, so {does} a file instead{instead('the files of ')}")
        if "attachments" in s and "files" not in s:
            found.append(f"{k}: attachments require a handed-in file, so hand in files first or remove attachments")
        found += [f"Step {k}: waits for unknown step {w}" for w in s.get("after", []) if w not in steps]
    if found:
        raise Invalid("\n".join(found))

    def planned(part, stage):
        k = f"{part}.{stage}" if part else stage
        return k if k in steps else None
    waits = {k: set(s.get("after", [])) for k, s in steps.items()}
    for k, s in steps.items():
        sections, earlier = inside[s.get("part")], order[: order.index(s["stage"])]
        before = next((b for section in sections for o in reversed(earlier) if (b := planned(section, o))), None)
        if before:
            waits[k].add(before)
        around = next((a for section in sections[1:] if (a := planned(section, s["stage"]))), None)
        if around:
            waits[around].add(k)
    waits = {k: sorted(w) for k, w in waits.items()}
    try:
        return steps, waits, list(TopologicalSorter(waits).static_order())
    except CycleError as e:
        raise Invalid(f"Circular step dependency: {' -> '.join(e.args[1])}") from None


def made(step):
    """One line for each file a step hands in, with what is recorded about where it came from. A file that turns from a main file into an attachment changes its line. A link has its address and name instead of its contents. The step's own note is a line too."""
    def line(f):
        said = {k: f[k] for k in (*(["name"] if "link" in f else []), "sources", "tools", "properties") if k in f}
        return (f["link"] if "link" in f else f"{f['path']} {f['sha256']}") + (f" {json.dumps(said, sort_keys=True, ensure_ascii=False)}" if said else "")
    return sorted(map(line, step.get("files", []))) + sorted("attachment " + line(f) for f in step.get("attachments", [])) + ([f"note {json.dumps(step['note'], ensure_ascii=False)}"] if "note" in step else [])


def fingerprint(step):
    return sha256("\n".join(made(step)).encode()).hexdigest()


def revisions(steps, waits, order):
    """A step's revision covers its files, their attachments and everything upstream, so an upstream change reopens it."""
    out = {}
    for k in order:
        lines = made(steps[k]) + [f"{w} {out[w]}" for w in waits[k]]
        out[k] = sha256("\n".join(lines).encode()).hexdigest()
    return out


def within_reach(steps, waits, order):
    """The files each step can be compared with: its own, and those of every step it is built on."""
    out = {}
    for k in order:
        out[k] = {f["path"] for f in without_links(handed_in(steps[k]))}.union(*(out[w] for w in waits[k]))
    return out


def counted(asset, revision):
    """The asset without its reports about earlier files. Those count for nothing, so nothing in them can be wrong."""
    return {**asset, "steps": [{k: v for k, v in s.items() if k != "report" or v["revision"] == revision[key(s)]} for s in asset["steps"]]}


def suits(row, asset, step):
    """Whether a validation or tool is for assets of this type and with these tags, at the stage of this step. This is the only place that decides it."""
    return asset["type"] in row["types"] and step["stage"] in row["stages"] and ("tags" not in row or bool({*asset.get("tags", [])} & {*row["tags"]}))


def validations_for(area, asset, step):
    """The validations that apply to this step, by id and in the area's order."""
    kind = "part" if "part" in step else "whole"
    return {v["id"]: v for v in area["validations"] if kind in v["on"] and suits(v, asset, step)}


def tools_for(area, asset, step):
    """The tools that fit this step, by id and in the area's order."""
    return {t["id"]: t for t in area["tools"] if suits(t, asset, step)}


def without_choice(area, asset, step):
    """The tag groups the stage of this step requires and the asset has no tag of yet, each with the tags to choose from. This is the only place that decides it.

    One choice is for the whole asset, also for its parts. A type that no tag of a group fits has nothing to choose there.
    """
    required, own = next(s.get("requires", []) for s in area["stages"] if s["id"] == step["stage"]), asset.get("tags", [])
    return [{**{k: g[k] for k in ("id", "name", "about")}, "tags": [{k: t[k] for k in ("id", "name", "about")} for t in fit]}
            for g, fit in choices_of(area, asset) if g["id"] in required and not any(t["id"] in own for t in fit)]


def results_for(validations, step):
    """The results that count here: those of a validation that applies, with the evidence it asks for. The others stay in the file, unused."""
    return [r for r in step.get("report", {"results": []})["results"]
            if r["validation"] in validations and ("evidence" in r or not validations[r["validation"]]["evidence"])]


def current(step, revision):
    """Whether what was said about this step is about the files as they are now."""
    return "report" in step and step["report"]["revision"] == revision


def file_status(validations, step, path, revision, stands):
    """Where one file stands, when `stands` is the status of its step. Nobody approves a single file, but one that failed stands apart from the others.

    They only wait for the review, unless something failed about all of them or the reviewer asked for changes without naming a file.
    """
    failed = {r.get("file") for r in results_for(validations, step) if r["outcome"] == "fail"} if current(step, revision) else set()
    if path in failed:
        return "needs changes"
    return "in review" if stands == "needs changes" and failed and None not in failed else stands


def worst(results):
    """The worst outcome among these results, or None when there are none."""
    return min((r["outcome"] for r in results), key=WORST_FIRST.index, default=None)


def without_result(validations, step):
    """The required validations that still need a result. One result can cover the whole step, or each main file has its own."""
    about = {}
    for r in results_for(validations, step):
        about.setdefault(r["validation"], set()).add(r.get("file"))
    files = {listed_as(f) for f in step.get("files", [])}
    return [v for v, row in validations.items() if row["required"] and None not in about.get(v, set()) and (v not in about or files - about[v])]


def holding(area, validations, step):
    """The validations with an open result, in an area where one keeps a step from being approved."""
    results = results_for(validations, step) if area["approval"]["open_results"] == "block" else []
    return [v for v in validations if worst(r for r in results if r["validation"] == v) == "open"]


def report_problems(area, step, at, reach, team):
    """What somebody has to correct. A changed type, tag or validation is never the reason, see `step_status`. `reach` holds the files it can be compared with, and `team` decides whether one of its users is a person or an agent, whatever the review says."""
    report, rules, called = step["report"], area["approval"], {v["id"]: v["name"] for v in area["validations"]}
    found, seen, listed = [], set(), {listed_as(f) for f in handed_in(step)}
    for r in report["results"]:
        name = (r["validation"], r.get("file"), r.get("where"))
        if "file" in r and r["file"] not in listed:
            found.append(f"{at}: validation result references {r['file']}, which is not a file of this step")
        proof = {f["path"] for f in r.get("evidence", [])}
        found += [f"{at}: evidence {f['path']} compares against {f['against']}, which is not a file of this step, a step it is built on, or another evidence file of the same result"
                  for f in r.get("evidence", []) if "against" in f and f["against"] not in (reach | proof) - {f["path"]}]
        if name in seen:
            found.append(f"{at}: {called.get(r['validation'], r['validation'])} reported twice for the same location")
        seen.add(name)
    review = report.get("review")
    if not review:
        return found
    kind = review["kind"]
    try:
        judge, maker = (member(team, who["by"]) for who in (review["who"], step["maker"]))
        kind = judge["type"] if judge else kind
        if judge["id"] == maker["id"] if judge and maker else not judge and not maker and plain(review["who"]["by"]) == plain(step["maker"]["by"]):
            found.append(f"{at}: maker cannot review their own work")
    except Invalid as e:
        found.append(f"{at}: {e}")
    if kind not in rules["by"]:
        found.append(f"{at}: review must be by {' or '.join(rules['by'])}")
    return found + [f"{at}: the review lists {v}, which has no result here, so remove it from the review" for v in review["validations"] if v not in {r["validation"] for r in report["results"]}]


def step_status(area, asset, step, revision, waiting):
    """Where a step stands when no tag is missing, and the required validations its approval does not cover.

    A reviewer approves a step, and that makes it done. An approval counts only while it is earned by the rules of today. Nothing in the asset is wrong when it is not, so it is never refused.
    """
    report, validations = step.get("report"), validations_for(area, asset, step)
    if waiting:
        return "waiting", []
    if "files" not in step:
        return "in progress" if step.get("live") else "to do", []
    if not report:
        return "in review", []
    if not current(step, revision):
        return "changed", []
    results, review = results_for(validations, step), report.get("review")
    outcomes = {v: worst(r for r in results if r["validation"] == v) for v in validations}
    if review and review["verdict"] == "needs changes" or "fail" in outcomes.values():
        return "needs changes", []
    if not review:
        return "in review", []
    unsettled = holding(area, validations, step)
    lacking = {*without_result(validations, step), *unsettled}
    reopened = [v for v, row in validations.items() if row["required"] and (v in lacking or v not in review["validations"])]
    return "in review" if reopened or unsettled else "done", reopened


def own_data(area, asset):
    rows = [("asset", asset, "asset")]
    for s in asset["steps"]:
        rows.append(("step", s, key(s)))
        report = s.get("report", {"results": []})
        rows += [("result", r, f"{key(s)}.{r['validation']}") for r in report["results"]]
        rows += [("review", report["review"], f"{key(s)}.review")] if "review" in report else []
    for kind, row, at in rows:
        schema = area.get("data", {}).get(kind)
        if schema is not None:  # an empty one allows everything
            yield from problems(Draft202012Validator(schema), row.get("data", {}), f"{at} data")
        elif "data" in row:
            yield f"{at}: area does not allow {kind} data"


def recorded(step):
    """Every file a step lists: its own, their attachments, and the evidence in its report."""
    report = step.get("report", {"results": []})
    return handed_in(step) + [f for r in [*report["results"], report.get("review", {})] for f in r.get("evidence", [])]


def entry(f):
    """A file as an object, also where only its path is written."""
    return {"path": f} if isinstance(f, str) else f


def listed(asset):
    """Every file an asset lists, with the step it belongs to. What was handed in comes first."""
    steps = asset["steps"]
    return [(key(s), f) for s in steps for f in handed_in(s)] + [(key(s), entry(f)) for s in steps for f in s.get("live", []) + recorded(s)[len(handed_in(s)):]]


def origins(f, kinds=("sources", "tools")):
    """The sources and tools written with a file. Its sources can also be "none"."""
    kinds = [kinds] if isinstance(kinds, str) else kinds
    return [e for k in kinds if isinstance(f.get(k), list) for e in f[k]]


def copies(f):
    """The saved copies of licenses a file needs."""
    return [e["license"]["copy"] for e in origins(f) if "copy" in e.get("license", {})]


def known_files(rows):
    """What is recorded about each file, by its path. A file listed twice, such as evidence that was also handed in, needs it only once."""
    known = {}
    for f in rows:
        if "path" in f:
            known[f["path"]] = {k: v for k, v in f.items() if k not in ("path", "sha256", "against")} | known.get(f["path"], {})
    return known


def info_problems(rows, owner, area=None):
    """What is wrong with the sources, tools and properties of files. `rows` says for each file where it is listed. Nothing here judges a license."""
    known, fields, found = known_files(f for _, f in rows), {p["id"]: p for p in (area or {}).get("file_properties", [])}, []
    for at, f in rows:
        file = listed_as(f)
        for to in (e["path"] for e in origins(f) if "path" in e):
            if to == file:
                found.append(f"{at}: {file} cannot list itself as a source or tool, so remove that path")
            elif to not in known:
                found.append(f"{at}: {file} references {to}, which is not a file of this {owner}, so name a file of this {owner} or use link for something outside")
        for k, v in f.get("properties", {}).items():
            if not fields:
                found.append(f"{at}: {file} has file property {k}, which {area['name'] if area else 'a ' + owner} does not define, so remove it")
            elif k not in fields:
                found.append(f"{at}: {file} has unknown file property {k}, so use {names(fields)} or remove it")
            elif not fits(fields[k], v):
                found.append(f"{at}: {file} has {fields[k]['name']} {in_file(v)}, which is not a valid {fields[k]['kind']} value")
    try:
        TopologicalSorter({p: [e["path"] for e in origins(f) if e.get("path", p) != p] for p, f in known.items()}).prepare()
    except CycleError as e:
        loop = e.args[1][::-1]
        at = next(at for at, f in rows if f.get("path") == loop[0])
        found.append(f"{at}: {loop[0]} references itself through {' -> '.join(loop[1:-1])}, so remove the loop in its sources or tools")
    return list(dict.fromkeys(found))


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def only_line_endings(path, recorded):
    """Whether this text would be the recorded file if its lines ended the other way. Git can change them on the way."""
    data = path.read_bytes()
    if b"\0" in data[:8000]:  # not text, so Git leaves it alone
        return False
    lines = data.replace(b"\r\n", b"\n")
    return recorded in [sha256(d).hexdigest() for d in (lines, lines.replace(b"\n", b"\r\n"))]


def line_endings_changed(at, path):
    return f"{at}: only the line endings of {path} changed. Add -text for its folder in .gitattributes, then restore the file from Git."


def file_problems(asset, root, digest=digest):
    root = Path(root).resolve()
    for s in asset["steps"]:
        for f in recorded(s):
            path = root / f["path"] if "path" in f else None
            if path and not path.is_file():
                yield f"{key(s)}: missing file {f['path']}"
            elif path and digest(path) != f["sha256"]:
                yield line_endings_changed(key(s), f["path"]) if only_line_endings(path, f["sha256"]) else f"{key(s)}: {f['path']} does not match the recorded revision"
            yield from (f"{key(s)}: missing file {c}" for c in copies(f) if not (root / c).is_file())


def fork_problems(area, asset):
    """The files of everything before the split stay exactly as the origin had them. Whether they are still done follows today's rules, like anywhere else."""
    fork, steps = asset.get("fork"), {key(s): s for s in asset["steps"]}
    if not fork:
        return
    if fork["stage"] not in [s["id"] for s in area["stages"]]:
        yield f"Fork: unknown stage {fork['stage']}"
    for k, files in sorted(fork["inherited"].items()):
        if k not in steps:
            yield f"{k}: inherited from {fork['origin']['name']}, so put this step back"
        elif fingerprint(steps[k]) != files:
            yield f"{k}: inherited from {fork['origin']['name']}. Fork again at this stage to edit it."


def before(area, asset, stage):
    order = [s["id"] for s in stages_of(area, asset)]
    return [s for s in asset["steps"] if s["stage"] in order[: order.index(stage)]]


def status(area, asset, root=None, team=()):
    """Return {step: {status, revision, waiting}} or raise Invalid, also for the steps `with_missing` adds. A step whose approval no longer covers every required validation also says which, as `reopened`. One that can start and needs a tag nobody has chosen is in review, and says from which groups, as `unchosen`. `team` is what read_team returns."""
    confirm_area(area)
    return where_steps_stand(area, asset, root, team)


def where_steps_stand(area, asset, root=None, team=()):
    """The same as `status`, for an area that is already checked. A sync has many assets of one area and checks it when it reads it."""
    if isinstance(asset, dict) and asset.get("type") is None:
        raise Invalid(f"Asset has no type, so set type to {' or '.join(t['id'] for t in area['types'])}")
    shape("asset", asset)
    if asset["area"] != area["id"]:
        raise Invalid(f"Asset belongs to {asset['area']}, expected {area['name']}")
    confirm_type(area, asset)
    steps, waits, order = plan(area, asset)
    revision = revisions(steps, waits, order)
    now = counted(asset, revision)
    found, reach = [*own_data(area, now), *info_problems(listed(now), "asset", area)], within_reach(steps, waits, order)
    for s in now["steps"]:
        if "report" in s:
            found += report_problems(area, s, key(s), reach[key(s)], team)
    found += fork_problems(area, asset)
    if root:
        found += file_problems(now, root)
    if found:
        raise Invalid("\n".join(found))
    # A stage that turns out to be missing never undoes work on a later one: it is in no revision, and only steps with nothing handed in wait for it.
    steps, held, order = plan(area, with_missing(area, asset))
    revision, out = revisions(steps, held, order) | revision, {}
    for k in order:
        waiting = [w for w in (waits if "files" in steps[k] else held)[k] if out[w]["status"] != "done"]
        stands, reopened = step_status(area, asset, steps[k], revision[k], waiting)
        unchosen = [] if waiting else without_choice(area, asset, steps[k])
        if unchosen and stands in ("to do", "in progress", "done"):  # somebody has to choose first, whether anything is handed in or not
            stands = "in review"
        out[k] = {"status": stands, "revision": revision[k], "waiting": waiting, **({"reopened": reopened} if reopened else {}), **({"unchosen": unchosen} if unchosen else {})}
    return {k: out[k] for k in steps}


def undercuts(area, asset, step, revision):
    """Why an approval of this step would not count, whether it can start already or not. Nothing when it would."""
    stands, reopened = step_status(area, asset, step, revision, [])
    unchosen = without_choice(area, asset, step)
    fit = validations_for(area, asset, step)
    failed = [f"{fit[v]['name']} failed" for v in dict.fromkeys(r["validation"] for r in results_for(fit, step) if r["outcome"] == "fail")]
    return failed or ([] if stands == "done" and not unchosen else notes(area, asset, step, {"status": "in review", "waiting": [], "reopened": reopened, "unchosen": unchosen}))


def notes(area, asset, step, row):
    """What a maker or reviewer should know about a step besides its status."""
    validations, out = validations_for(area, asset, step), []
    if row["waiting"]:
        out.append(f"for {names(row['waiting'])}")
    out += [f"needs a tag for {g['name']}" for g in row.get("unchosen", [])]
    if "files" not in step or row["status"] == "changed":  # nothing recorded so far is about these files
        return out
    lacking, unsettled = without_result(validations, step), holding(area, validations, step) if row["status"] == "in review" else []
    out += [f"needs {validations[v]['name']}{', with evidence' if validations[v]['evidence'] else ''}" for v in lacking]
    out += [f"needs a review that covers {validations[v]['name']}" for v in row.get("reopened", []) if v not in [*lacking, *unsettled]]
    out += [f"{validations[v]['name']} is still open" for v in unsettled]
    unused = [r["validation"] for r in step.get("report", {"results": []})["results"] if r not in results_for(validations, step)]
    return out + [f"ignores {v} ({'missing evidence' if v in validations else 'does not apply here'})" for v in dict.fromkeys(unused)]
