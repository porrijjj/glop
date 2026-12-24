"""Work out what sits under what. record-types.json alone says which record type can sit under which, and which field of which file says so."""
from status import ROOT, looped, loops, read_json, shape

DEFINED = read_json(ROOT / "record-types.json")
shape("record-types", DEFINED)
RECORD_TYPES = {t["id"]: t for t in DEFINED["record_types"]}
FIELDS = {}  # field: [(the way it nests, the child it is about)]
for way in DEFINED["parents"]:
    for child in way["children"]:
        FIELDS.setdefault(child["as"], []).append((way, child))


def link(record_type, value):
    """Where the feeds have the record a file names, such as AREA.assets/ID for AREA.ID."""
    area, _, id = value.rpartition(".")
    return RECORD_TYPES[record_type]["link"].replace("AREA", area).replace("ID", id)


def a(record_type):
    name = RECORD_TYPES[record_type]["name"].lower()
    return f"{'an' if name[0] in 'aeiou' and not name.startswith('us') else 'a'} {name}"


def arrange(rows, known):
    """Turn whatever the files of `rows` say into one form: {child: {way: [parents]}}, all by link. Also {link: what is refused in its file}.

    Each row is (link, record type, name, what its file says). `known` maps every record there is to (record type, name). The type is None while its file cannot be read.
    """
    under, refused, said = {}, {}, {}
    for at, record_type, name, file in rows:
        for field in FIELDS.keys() & file.keys():
            ways = FIELDS[field]
            up = ways[0][1]["saved"] == "child"
            wanted = ways[0][0]["parent"] if up else ways[0][1]["record_type"]
            for value in file[field] if isinstance(file[field], list) else [file[field]]:
                other = link(wanted, value)
                if other not in known:
                    refused.setdefault(at, []).append(f"{name} names {RECORD_TYPES[wanted]['name'].lower()} {value}, which does not exist, so fix the name or remove it.")
                    continue
                its, called = known[other]
                (child, below, low), (parent, above, high) = ((at, record_type, name), (other, its or wanted, called))[::1 if up else -1]
                way = next((w["id"] for w, c in ways if (w["parent"], c["record_type"]) == (above, below)), None)
                if not way:
                    refused.setdefault(at, []).append(f"{low} cannot sit under {high} because {a(above)} cannot hold {a(below)}, so pick an allowed parent or remove it.")
                    continue
                under.setdefault(child, {}).setdefault(way, []).append(parent)
                said[child, parent] = at
    for ring in loops({child: [p for ps in ways.values() for p in ps] for child, ways in under.items()}):
        for n, child in enumerate(ring):
            parent = ring[(n + 1) % len(ring)]
            refused.setdefault(said[child, parent], []).append(looped([known[x][1] for x in ring[n:] + ring[:n]]))
            under[child] = {w: left for w, ps in under[child].items() if (left := [p for p in ps if p != parent])}
    return {child: ways for child, ways in under.items() if ways}, refused
