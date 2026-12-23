"""Bring boards saved for an earlier core up to the format this one reads.

python convert.py FOLDER              every board in a project or a followed folder
python convert.py PLACE/board.json    one board

Board format 2 has no color on a property's choices, because each property now has one of its own. This removes those
colors and writes the new number. Tasks and everything else on the board stay as they are, and running it again changes nothing.
"""
import argparse
import json
import sys
from pathlib import Path

from boards import confirm_board, saved_format
from disk import write
from find import walk
from status import Invalid, read_json


def board_2(board):
    """The same board in format 2."""
    colorless = [{**p, "choices": [{k: v for k, v in c.items() if k != "tone"} for c in p["choices"]]} if "choices" in p else p for p in board.get("properties", [])]
    return {**board, "format": 2, **({"properties": colorless} if "properties" in board else {})}


def convert(file):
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
    return write(file, json.dumps(board, indent=2, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("place", type=Path)
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    place, failed = ap.parse_args().place, False
    if not place.exists():
        raise SystemExit(f"{place} does not exist")
    place = place.resolve()
    for file in sorted(f for f in walk(place) if f.name == "board.json") if place.is_dir() else [place]:
        folder = file.parent.name if file.parent in (place, place.parent) else file.parent.relative_to(place).as_posix()
        try:
            print(folder, "converted" if convert(file) else "already up to date", sep=": ")
        except (Invalid, OSError) as e:
            failed = True
            print(folder, f"not converted - {'; '.join(str(e).splitlines())}", sep=": ")
    raise SystemExit(failed)
