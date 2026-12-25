/** What sits under what. types.json alone says what can, and which field of which file says so. */
import { definitions } from './definitions.ts';
import { leadsBack, turns, walk } from './graph.ts';

type Way = (typeof definitions.parents)[number];
type Child = Way['children'][number];

/** A record as other files can name it. The type is missing while its file can't be read. */
interface Known {
  readonly type?: string;
  readonly name: string;
  readonly isDeleted?: boolean;
}

/** The parents of a record, by the way it sits under them. */
export type Parents = Readonly<Record<string, readonly string[]>>;

const typeOf = (id: string) => {
  const type = definitions.types.find((one) => one.id === id);
  if (!type) throw new Error(`types.json has no type ${id}`);
  return type;
};

/** Every field that names another record, with the ways and children it is about. */
const fieldsOf = (ways: readonly Way[]) =>
  Map.groupBy(
    ways.flatMap((way) => way.children.map((child) => ({ way, child }))),
    ({ child }) => child.as,
  );

/** How files name each other. */
export interface Naming {
  readonly ways: readonly Way[];
  /** The link of a record of some type that a file names. */
  readonly linkTo: (type: string, named: string) => string;
}

/** Where the record is that a file names, such as AREA.assets/ID for AREA.ID. */
function linkTo(type: string, named: string): string {
  const dot = named.lastIndexOf('.');
  const link = typeOf(type).link ?? '';
  return link.replace('AREA', () => named.slice(0, Math.max(dot, 0))).replace('ID', () => named.slice(dot + 1));
}

const TODAY: Naming = { ways: definitions.parents, linkTo };

const nameOf = (type: string) => typeOf(type).name.toLowerCase();
/** Such as a task or an epic. */
export const aRecord = (type: string) => `${typeOf(type).article} ${nameOf(type)}`;

interface Link {
  readonly way: string;
  readonly child: string;
  readonly parent: string;
  /** Whose file says so. */
  readonly saidBy: string;
}

/** What one name in one field comes to: a link, or what is wrong with it. */
function read(
  at: string,
  own: Known,
  named: string,
  ways: { way: Way; child: Child }[],
  known: ReadonlyMap<string, Known>,
  naming: Naming,
) {
  const [first] = ways;
  if (!first || own.type === undefined) return []; // nobody knows what it could sit under
  const isChild = first.child.saved === 'child';
  const wanted = isChild ? first.way.parent : first.child.type;
  const other = naming.linkTo(wanted, named);
  const found = known.get(other);
  if (!found)
    return `${own.name} names ${nameOf(wanted)} ${named}, which does not exist, so fix the name or remove it.`;
  if (found.isDeleted === true)
    return `${own.name} names ${nameOf(found.type ?? wanted)} ${found.name}, which was deleted, so name another or remove it.`;
  const here = { at, name: own.name, type: own.type };
  const there = { at: other, name: found.name, type: found.type ?? wanted };
  const [low, high] = isChild ? [here, there] : [there, here];
  const fit = ways.find(({ way, child }) => way.parent === high.type && child.type === low.type);
  if (!fit)
    return `${low.name} cannot sit under ${high.name} because ${aRecord(high.type)} cannot hold ${aRecord(low.type)}, so pick an allowed parent or remove it.`;
  return { way: fit.way.id, child: low.at, parent: high.at, saidBy: at };
}

/**
 * `known` has every record there is, by its link, and `files` what the file of each one says. `refused` has what is wrong
 * in a file, by the link of its record.
 */
export function nest(
  known: ReadonlyMap<string, Known>,
  files: ReadonlyMap<string, Readonly<Record<string, string | readonly string[]>>>,
  naming: Naming = TODAY,
): { under: Map<string, Parents>; refused: Map<string, string[]> } {
  const refused = new Map<string, string[]>();
  const refuse = (at: string, problem: string) => refused.set(at, [...(refused.get(at) ?? []), problem]);
  const links: Link[] = [];
  const fields = fieldsOf(naming.ways);
  for (const [at, file] of files) {
    const own = known.get(at);
    for (const [field, ways] of fields)
      for (const named of [file[field] ?? []].flat()) {
        const found = own ? read(at, own, named, ways, known, naming) : [];
        if (typeof found === 'string') refuse(at, found);
        else links.push(...[found].flat());
      }
  }
  const above = new Map(
    [...Map.groupBy(links, (link) => link.child)].map(([at, rows]) => [at, rows.map((row) => row.parent)]),
  );
  const looped = new Set<Link>();
  for (const loop of walk(above).loops)
    for (const turn of turns(loop)) {
      const [child, parent = child] = turn;
      for (const link of links.filter((one) => one.child === child && one.parent === parent)) {
        looped.add(link);
        refuse(link.saidBy, leadsBack(turn.map((at) => known.get(at)?.name ?? at)));
      }
    }
  const under = Map.groupBy(
    links.filter((link) => !looped.has(link)),
    (link) => link.child,
  );
  return { under: new Map([...under].map(([at, rows]) => [at, parentsOf(rows)])), refused };
}

function parentsOf(links: readonly Link[]): Parents {
  const ways = Map.groupBy(links, (link) => link.way);
  return Object.fromEntries([...ways].map(([way, rows]) => [way, rows.map((row) => row.parent)]));
}
