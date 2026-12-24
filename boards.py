"""Read a board and the tasks in its folder, and the team they are assigned to. A task sits in the column someone put it in."""
import re

from status import Invalid, entry, fits, info_problems, property_problems, read_json, shape, unique

OWN = ("status", "assignee", "requested-by", "branch", "pull-request", "board", "at", "created")  # what every task says besides the properties of its board


def read_team(project):
    """The people and agents of a project, in the order of its team.json. A project does not need one."""
    file = project / "team.json"
    if not file.is_file():
        return []
    team = read_json(file)
    shape("team", team)
    plain = [{"id": re.sub(r"[\W_]+", "", m["name"]).casefold()} for m in team["team"]]  # so one name written two ways is never two of them
    if found := unique(plain, "name in team.json"):
        raise Invalid("\n".join(found))
    return team["team"]


def confirm_board(board):
    shape("board", board)
    found = unique(board["columns"], "column") + property_problems(board.get("properties", []))
    found += [f"Property {p['name']}: reserved name (every task already has {p['id']})" for p in board.get("properties", []) if p["id"] in OWN]
    if found:
        raise Invalid("\n".join(found))


def task_files(task):
    return [entry(f) for row in [task, *task.get("activity", [])] for f in row.get("files", [])]


def confirm_task(board, task, team=()):
    shape("task", task)
    known = {p["id"]: p for p in board.get("properties", [])}
    found = []
    if task["column"] not in [c["id"] for c in board["columns"]]:
        found.append(f"{board['name']} has no column named {task['column']}")
    if "assignee" in task and task["assignee"] not in [m["name"] for m in team]:
        found.append(f"Assignee: {task['assignee']} is not in the project's team.json")
    for k, v in task.get("properties", {}).items():
        if k not in known:
            found.append(f"{board['name']} has no property named {k}")
        elif not fits(known[k], v):
            found.append(f"{known[k]['name']}: {v!r} is not a valid {known[k]['kind']} value")
    found += info_problems([(task["name"], f) for f in task_files(task)], "task")
    if found:
        raise Invalid("\n".join(found))


def read_board(path, team=()):
    """Return the board and {task id: task, or the Invalid that says what is wrong with it}."""
    board, tasks = read_json(path), {}
    confirm_board(board)
    for file in sorted(path.parent.glob("*.json")):
        if file.name == path.name:
            continue
        try:
            task = read_json(file)
            confirm_task(board, task, team)
        except Invalid as e:
            task = e
        tasks[file.stem] = task
    return board, tasks
