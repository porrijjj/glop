"""Work out the properties types.json calls calculated. It takes every feed of a dashboard together: an epic has tasks from one and assets from others."""
from nesting import DEFINED, TYPES

CALCULATED = DEFINED["calculated"]
LEADS = {w["id"]: w["parent"] for w in DEFINED["parents"]}  # what others sit under, by the way they do
FIRST, LAST = ("type", "status", "epic"), ("at", "created")  # where these stand among the properties of a collection


def finished(item):
    """Whether a record, a step or a comment asks for nothing any more."""
    now = item.get("status")
    return "resolved" in item or now == "done" or isinstance(now, dict) and bool(now.get("done"))


class Feeds:
    """Everything a dashboard shows, as {id: feed}, by the links its records go by."""

    def __init__(self, feeds):
        self.collections = {name if id == "project" else f"{id}.{name}": c for id, feed in feeds.items() for name, c in feed["collections"].items()}
        self.records = {f"{name}/{r['id']}": r for name, c in self.collections.items() for r in c["records"]}
        self.under = {child: ways for feed in feeds.values() for child, ways in feed["under"].items()}

    def named_by(self, property):
        """The records that have another one as this property: {link of that one: [their links]}."""
        out = {}
        for name, c in self.collections.items():
            p = next((p for p in c["properties"] if p["id"] == property), {})
            leads = {k["id"]: k["record"] for k in p.get("choices", []) if "record" in k}
            for r in c["records"] if leads else ():
                own = r["properties"].get(property, [])
                for v in own if isinstance(own, list) else [own]:
                    if v in leads:
                        out.setdefault(leads[v], []).append(f"{name}/{r['id']}")
        return out

    def type(self, r):
        """What a record is. One that only tells about others goes by the first of them."""
        field = TYPES.get(r.get("type"), {}).get("about")
        return self.records.get((r.get(field) or [None])[0], {}).get("type") if field else r.get("type")


def calculate(feeds):
    """Give every record its calculated properties. Those it already had are worked out again, so a feed can come back any number of times."""
    all = Feeds(feeds)
    for p in CALCULATED:
        id, wanted, how, named = p["id"], p.get("for"), p["how"], {}
        for name, c in all.collections.items():
            rows = [r for r in c["records"] if (r.get("type") in wanted if wanted else all.type(r) in TYPES)]
            if not rows:
                continue
            choices = [{"id": t["id"], "name": t["name"]} for t in TYPES.values()] if how == "type" else p.get("choices", [])
            for r in rows:
                at, own = f"{name}/{r['id']}", r["properties"]
                own.pop(id, None)
                if how == "type":
                    own[id] = all.type(r)
                    continue
                where = wanted[r["type"]]
                if how == "parents":
                    above = [at] if r["type"] == LEADS[where] else [k for k in all.under.get(at, {}).get(where, []) if k in all.records]  # what others sit under is its own
                    choices += [k for k in ({"id": all.records[a]["id"], "name": all.records[a]["name"], "record": a} for a in above) if k not in choices]
                    if above:
                        own[id] = [all.records[a]["id"] for a in above]
                    continue
                if where in r.get("detail", {}):
                    items = r["detail"][where]
                else:
                    if where not in named:
                        named[where] = all.named_by(where)
                    items = [{**all.records[k], "link": k} for k in named[where].get(at, []) if k != at]
                items = [i for i in items if "of" not in p or i.get("type") in p["of"]]
                left = [i for i in items if not finished(i)]
                if how == "busy":
                    r["status"], r["works"] = choices[0 if left else 1], [i["link"] for i in sorted(left, key=lambda i: i.get("at", ""), reverse=True)]
                elif how == "open":
                    own[id] = len(left)
                elif items:
                    own[id] = (len(items) - len(left)) / len(items)
            new = {k: p[k] for k in ("id", "name", "kind")} | ({"choices": choices} if p["kind"] == "choice" else {}) | ({"names": True} if p.get("names") else {})
            rest = [o for o in c["properties"] if o["id"] not in (id, *LAST)]
            c["properties"] = sorted([*rest, new], key=lambda o: FIRST.index(o["id"]) if o["id"] in FIRST else len(FIRST)) + [o for o in c["properties"] if o["id"] in LAST]
