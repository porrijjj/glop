"""Read a board and the tasks in its folder. A task sits in the column someone put it in."""
from datetime import date

from status import Invalid, read_json, shape, unique, validator

FORMAT = validator("board").schema["properties"]["format"]["const"]
OLDER = "saved in an earlier format. Run convert.py on {} to update it."
NEWER = "saved in a newer format than this core knows. Update the core to read it."


def saved_format(board):
    """The number a board says it was saved in, or None when it says nothing that could be one."""
    number = board.get("format") if isinstance(board, dict) else None
    return number if type(number) is int and number > 0 else None


def fits(prop, value):
    if prop["kind"] == "choice":
        return value in [c["id"] for c in prop["choices"]]
    if prop["kind"] == "number":
        return isinstance(value, (int, float)) and not isinstance(value, bool)
    if prop["kind"] == "date":
        try:
            return isinstance(value, str) and date.fromisoformat(value).isoformat() == value  # as 2026-01-31 only
        except ValueError:
            return False
    return isinstance(value, str) and bool(value.strip())


def confirm_board(board, within="the project"):
    """`within` is what to run convert.py on for this board."""
    number = saved_format(board)
    if number and number != FORMAT:  # nothing else in it can be judged by this format's rules
        raise Invalid(OLDER.format(within) if number < FORMAT else NEWER)
    shape("board", board)
    found = unique(board["columns"], "column") + unique(board.get("properties", []), "property")
    for p in board.get("properties", []):
        found += unique(p.get("choices", []), f"{p['id']} choice")
    found += [f"Property {p['name']}: reserved name (every task already has {p['id']})" for p in board.get("properties", []) if p["id"] in ("board", "column")]
    if found:
        raise Invalid("\n".join(found))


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
    if found:
        raise Invalid("\n".join(found))


def read_board(path, within="the project"):
    """Return the board and {task id: task, or the Invalid that says what is wrong with it}."""
    board, tasks = read_json(path), {}
    confirm_board(board, within)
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
