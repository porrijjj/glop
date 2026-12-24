"""What there is to know about a file: what it is, who handed it in, and what came from somewhere else.

It carries over what is recorded about the other files it was made from, and says what is not recorded. It never judges a license.
"""
from pathlib import PurePosixPath

from status import known_files, origins

GIVEN = ("link", "author", "version", "changed", "via", "note")


def fact(id, name, kind, value, icon=None):
    return {"id": id, "name": name, "kind": kind, "value": value, **({"icon": icon} if icon else {})}


def updated(m):
    return [fact("updated", "Updated", "time", m["at"])] if "at" in m else []


class Info:
    """Files that are listed together, so that each can bring along what is recorded about the others."""

    def __init__(self, rows, fields=()):
        self.known, self.fields = known_files(rows), {p["id"]: p for p in fields}

    def name(self, path):
        return self.known.get(path, {}).get("name") or PurePosixPath(path).name

    def carried(self, f, copy):
        """Every source and tool of a file, its own and those that came along. Whatever a tool was made from only helped to make this file, so it stays with the tools."""
        out, seen = {"sources": [], "tools": []}, set()

        def add(e, to, brought):
            file, terms = e.get("path"), e.get("license")
            row = {"name": e.get("name") or self.name(file), **{k: e[k] for k in GIVEN if k in e}}
            if terms:
                row["license"] = {**terms, **({"copy": copy(terms["copy"])} if "copy" in terms else {})}
            if file:
                row["file"] = file
                lacking = [k for k in out if k not in self.known.get(file, {})]
            else:
                lacking = [k for k in ("author", "license") if k not in e] if to == "sources" else []
            row |= {"unrecorded": lacking} if lacking else {}
            same = next((r for r in out[to] if {k: v for k, v in r.items() if k != "from"} == row), None)
            if not same:
                out[to].append({**row, **({"from": [brought]} if brought else {})})
            elif not brought:
                same.pop("from", None)
            elif brought not in same.get("from", [brought]):
                same["from"].append(brought)

        def walk(f, into, brought=None):
            for k in ("tools", "sources"):  # its own tools come before those that came along
                to = "tools" if into == "tools" else k
                for e in origins(f, k):
                    add(e, to, brought)
                    if "path" in e and (e["path"], to) not in seen:  # an old report can still hold a loop
                        seen.add((e["path"], to))
                        walk(self.known.get(e["path"], {}), to, self.name(e["path"]))
        walk(f, "sources")
        return out

    def of(self, f, m, said, copy):
        """`f` is the file as it is listed, `m` how it is shown, and `said` the facts about who handed it in. A note is only about the place that has it, while the rest is true of the file wherever it is listed."""
        f = {**{k: v for k, v in self.known.get(f.get("path"), {}).items() if k != "note"}, **f}
        facts = [fact("file", "Link" if "link" in f else "File name", "text", m["listed"])]
        if m["kind"] not in ("missing", "changed"):
            facts.append(fact("type", "File type", "file-type", m["kind"], "file-type"))
        if "bytes" in m:
            facts.append(fact("size", "Size", "bytes", m["bytes"]))
        facts += updated(m) if said is None else said
        for k, v in f.get("properties", {}).items():
            if p := self.fields.get(k):
                facts.append(fact(f"property:{k}", p["name"], p["kind"], next((c["name"] for c in p.get("choices", []) if c["id"] == v), v), p.get("icon")))
        came = self.carried(f, copy)
        lacking = [k for k in came if k not in f]
        return {**({"note": f["note"]} if "note" in f else {}), "facts": facts,
                **{k: rows if rows or k in f else None for k, rows in came.items()}, **({"unrecorded": lacking} if lacking else {})}
