"""Read a board with its epics and tasks, and the team they are assigned to. One sits in the column someone put it in."""
import re

from status import Invalid, entry, fits, info_problems, property_problems, read_json, shape, unique

OWN = ("status", "assignee", "epic", "progress", "requested-by", "branch", "pull-request", "board", "at", "created")  # what every epic and task says besides the properties of its board


def read_team(project):
    """The members of a project's team, in the order of its team.json. A project does not need one."""
    file = project / "team.json"
    if not file.is_file():
        return []
    team = read_json(file)
    shape("team", team)
    plain = [{"id": re.sub(r"[\W_]+", "", m["name"]).casefold()} for m in team["team"]]  # so one name written two ways is never two of them
    if found := unique(team["team"], "member") + unique(plain, "name in team.json"):
        raise Invalid("\n".join(found))
    return team["team"]


def confirm_board(board):
    shape("board", board)
    found = unique(board["columns"], "column") + property_problems(board.get("properties", []))
    found += [f"Property {p['name']}: reserved name (every task already has {p['id']})" for p in board.get("properties", []) if p["id"] in OWN]
    if found:
        raise Invalid("\n".join(found))


def confirm_task(board, task):
    """What can be said about one file alone. Whether what it names is there takes the whole project, see nesting.py."""
    shape("task", task)
    known = {p["id"]: p for p in board.get("properties", [])}
    found = []
    if task["column"] not in [c["id"] for c in board["columns"]]:
        found.append(f"{board['name']} has no column named {task['column']}")
    for k, v in task.get("properties", {}).items():
        if k not in known:
            found.append(f"{board['name']} has no property named {k}")
        elif not fits(known[k], v):
            found.append(f"{known[k]['name']}: {v!r} is not a valid {known[k]['kind']} value")
    found += info_problems([(task["name"], entry(f)) for f in task.get("files", [])], "task")
    if found:
        raise Invalid("\n".join(found))


def read_board(path):
    """Return the board and {id: epic or task, or the Invalid that says what is wrong with it}."""
    board, tasks = read_json(path), {}
    confirm_board(board)
    for file in sorted(path.parent.glob("*.json")):
        if file.name == path.name:
            continue
        try:
            task = read_json(file)
            confirm_task(board, task)
        except Invalid as e:
            task = e
        tasks[file.stem] = task
    return board, tasks
