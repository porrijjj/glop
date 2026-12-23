"""Read a board and the tasks in its folder. A task sits in the column someone put it in."""
from status import Invalid, entry, fits, info_problems, property_problems, read_json, shape, unique


def confirm_board(board):
    shape("board", board)
    found = unique(board["columns"], "column") + property_problems(board.get("properties", []))
    found += [f"Property {p['name']}: reserved name (every task already has {p['id']})" for p in board.get("properties", []) if p["id"] in ("board", "column")]
    if found:
        raise Invalid("\n".join(found))


def task_files(task):
    return [entry(f) for row in [task, *task.get("activity", [])] for f in row.get("files", [])]


def confirm_task(board, task):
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
    found += info_problems([(task["name"], f) for f in task_files(task)], "task")
    if found:
        raise Invalid("\n".join(found))


def read_board(path):
    """Return the board and {task id: task, or the Invalid that says what is wrong with it}."""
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
