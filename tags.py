"""Read the tags a project adds to those of its areas. They are only for its assets: no stage, validation or tool can name one, and no status depends on one."""
from status import Invalid, called, group_problems, read_json, shape, tag_groups, tag_problems

NO_TAGS = {"tags": []}


def read_tags(project):
    """What a project's tags.json declares. A project does not need one."""
    file = project / "tags.json"
    if not file.is_file():
        return NO_TAGS
    declared = read_json(file)
    shape("tags", declared)
    if found := group_problems(declared, "project"):
        raise Invalid("\n".join(found))
    return declared


def beside(area, declared):
    """The tags of a project that this area can show beside its own, and a notice for each one it can't. They are for every asset type.

    What the area already has a tag or tag group for stays the area's, so one word never means two things. A tag group that is left out takes its tags along.
    The functions below take what is kept as `own`, which is None when tags.json can't be read.
    """
    groups, tags = ([row for row in declared.get(k, []) if not any(called(row) & called(own) for own in area.get(k, []))] for k in ("tag_groups", "tags"))
    notices = [f"{area['name']}: left out {what} {row['name']} from tags.json. {area['name']} already has a {what} with that ID or name, so give yours another ID and name."
               for what, k, kept in (("tag group", "tag_groups", groups), ("tag", "tags", tags)) for row in declared.get(k, []) if row not in kept]
    shown = [t["id"] for _, fit in tag_groups({"tags": tags, "tag_groups": groups}) for t in fit]
    return {"tag_groups": groups, "tags": [{**t, "types": [x["id"] for x in area["types"]]} for t in tags if t["id"] in shown], "left_out": [t["id"] for t in declared["tags"] if t["id"] not in shown]}, notices


def together(area, own):
    """The tags and tag groups of an area and those a project has beside them, as if one had declared them all."""
    return {k: [*area.get(k, []), *(own or NO_TAGS).get(k, [])] for k in ("tag_groups", "tags")}


def every_tag(own, asset):
    """The tags an asset has of its area, then those of its project that aren't left out."""
    return [*asset.get("tags", []), *(t for t in asset.get("project_tags", []) if t in [x["id"] for x in (own or NO_TAGS)["tags"]])]


def own_problems(own, asset):
    """What is wrong with the project tags of an asset. One that is left out is no mistake of the asset."""
    return [] if own is None else tag_problems("this project", [t["id"] for t in own["tags"]], tag_groups(own), [t for t in asset.get("project_tags", []) if t not in own["left_out"]])


def choose(area, own, asset, among, picked):
    """Give an asset the tags `picked` instead of any other `among` these, each in the list of whoever declares it."""
    for k, declared in (("tags", area), ("project_tags", own or NO_TAGS)):
        ids = [t["id"] for t in declared["tags"]]
        if tags := [t for t in asset.pop(k, []) if t not in ids or t not in among] + [t for t in dict.fromkeys(picked) if t in ids]:
            asset[k] = tags
