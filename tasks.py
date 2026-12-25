"""Read the tasks and epics of a project, and the team they are assigned to. One has the status someone gave it."""
import json
import re

from disk import alone, write
from nesting import DEFINED, arrange, link
from status import Invalid, entry, fits, info_problems, property_problems, read_json, shape, unique

OWN = ("status", "assignee", "epic", "requested-by", "branch", "pull-request", "at", "created", *(c["id"] for c in DEFINED["calculated"] if c["how"] != "who"))  # what every epic and task says besides the properties of its project
WHO = [c["id"] for c in DEFINED["calculated"] if c["how"] == "who"]  # what an entry of activity says, each an option of the glop command


def read_team(project):
    """The users of a project's team, in the order of its team.json. A project does not need one."""
    file = project / "team.json"
    if not file.is_file():
        return []
    team = read_json(file)
    shape("team", team)
    plain = [{"id": re.sub(r"[\W_]+", "", m["name"]).casefold()} for m in team["team"]]  # so one name written two ways is never two of them
    if found := unique(team["team"], "user") + unique(plain, "name in team.json"):
        raise Invalid("\n".join(found))
    return team["team"]


def confirm_shared(shared):
    """What tasks.json says for all tasks of the project."""
    shape("tasks", shared)
    found = unique(shared["statuses"], "status") + property_problems(shared.get("properties", []))
    found += [f"Property {p['name']}: reserved name (every task already has {p['id']})" for p in shared.get("properties", []) if p["id"] in OWN]
    found += [f"Property {p['name']} needs another name, because the glop command already uses {p['id']} to say who did something and how an agent ran" for p in shared.get("properties", []) if p["id"] in WHO]
    if found:
        raise Invalid("\n".join(found))


def confirm_task(shared, task):
    """What can be said about one file alone. Whether what it names is there takes the whole project, see nesting.py."""
    shape("task", task)
    known = {p["id"]: p for p in shared.get("properties", [])}
    found = []
    if task["status"] not in [s["id"] for s in shared["statuses"]]:
        found.append(f"tasks.json has no status with ID {task['status']}")
    for k, v in task.get("properties", {}).items():
        if k not in known:
            found.append(f"tasks.json has no property with ID {k}")
        elif not fits(known[k], v):
            found.append(f"{known[k]['name']}: {v!r} is not a valid {known[k]['kind']} value")
    found += info_problems([(task["name"], entry(f)) for f in task.get("files", [])], "task")
    if found:
        raise Invalid("\n".join(found))


def read_tasks(path):
    """Return what tasks.json says for all, and {id: epic or task, or the Invalid that says what is wrong with it}."""
    shared, tasks = read_json(path), {}
    confirm_shared(shared)
    for file in sorted(path.parent.glob("*.json")):
        if file.name == path.name:
            continue
        try:
            task = read_json(file)
            confirm_task(shared, task)
        except Invalid as e:
            task = e
        tasks[file.stem] = task
    return shared, tasks


def save_task(file, change, known):
    """Write what `change` makes of an epic or task, which is None while the file is not there. Nothing is written when that breaks a rule.

    `known` maps the link of every record there is to (type, name), as in nesting.py. Holding tasks.json keeps two changes from overwriting each other.
    """
    with alone(file.with_name("tasks.json")):
        task = change(read_json(file) if file.is_file() else None)
        confirm_task(read_json(file.with_name("tasks.json")), task)
        at = link(task["type"], file.stem)
        if refused := arrange([(at, task["type"], task["name"], task)], {**known, at: (task["type"], task["name"])})[1].get(at):
            raise Invalid("\n".join(refused))
        write(file, json.dumps(task, indent=2, ensure_ascii=False) + "\n")
    return task
