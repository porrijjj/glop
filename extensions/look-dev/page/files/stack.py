"""Says how much room a stack of barrels takes."""

import json
from pathlib import Path

HERE = Path(__file__).parent


def room(stack: dict) -> tuple[float, float]:
    """Its height and its width, in the unit of the stack."""
    barrel = stack["barrel"]
    tops = []
    sides = []
    for one in stack["barrels"]:
        x, y, _ = one["at"]
        # One that lies is as high as it is wide
        height = barrel["width"] if one["lies"] else barrel["height"]
        tops.append(y + height)
        sides += [x - barrel["width"] / 2, x + barrel["width"] / 2]
    return max(tops), max(sides) - min(sides)


if __name__ == "__main__":
    stack = json.loads((HERE / "stack.json").read_text(encoding="utf-8"))
    height, width = room(stack)
    print(f"{stack['name']}: {height:.0f} {stack['unit']} tall, {width:.0f} {stack['unit']} wide")
