/** What sits under what. types.json alone says what can, and which field of which file says so. */
import { definitions } from './definitions.ts';
import { leadsBack, turns, walk } from './graph.ts';

type Way = (typeof definitions.parents)[number];
type Child = Way['children'][number];

/** A record as other files can name it. The type is missing while its file can't be read. */
export interface Known {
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

/** Every field that names a parent, with the ways and children it is about. */
const fields = Map.groupBy(
  definitions.parents.flatMap((way) => way.children.map((child) => ({ way, child }))),
  ({ child }) => child.as,
);

const nameOf = (type: string) => typeOf(type).name.toLowerCase();
/** Such as a task or an epic. */
export const aRecord = (type: string) => `${typeOf(type).article} ${nameOf(type)}`;

interface Link {
  readonly way: string;
  readonly child: string;
  readonly parent: string;
}

/** Why nothing can name this one, if so. `what` is what it has to be. */
function whyMissing({ name }: Known, named: string, found: Known | undefined, what: string): string | undefined {
  if (!found) return `${name} references missing ${what} ${named}. Fix the reference or remove it.`;
  return found.isDeleted === true
    ? `${name} references deleted ${found.type === undefined ? what : nameOf(found.type)} ${found.name}. Choose another or remove it.`
    : undefined;
}

/** Why a record can't have itself for a property that holds records. */
export const holdsItself = (called: string, name: string): string =>
  `${called} on ${name} cannot be ${name} itself. Choose another or remove it.`;

/** Why a record can't have this one for a property that holds records of these types. One that nobody can read could be any. */
export function whyNotHeld(
  own: Known,
  named: string,
  found: Known | undefined,
  { called, of }: { readonly called: string; readonly of: readonly string[] },
): string | undefined {
  if (found === own) return holdsItself(called, own.name);
  const [only = '', ...others] = of;
  const name = `${called} on ${own.name}`;
  const why = whyMissing({ name }, named, found, others.length === 0 ? nameOf(only) : 'record');
  if (why !== undefined || found?.type === undefined || of.includes(found.type)) return why;
  return `${name}: ${found.name} is ${aRecord(found.type)}. Choose ${of.map(aRecord).join(' or ')} instead, or remove it.`;
}

/** What one name in one field comes to: a link, or what is wrong with it. */
function read(
  at: string,
  own: Known,
  named: string,
  ways: { way: Way; child: Child }[],
  known: ReadonlyMap<string, Known>,
) {
  const [first] = ways;
  if (!first || own.type === undefined) return []; // nobody knows what it could sit under
  const wanted = first.way.parent;
  const found = known.get(named);
  const why = whyMissing(own, named, found, nameOf(wanted));
  if (why !== undefined) return why;
  const { type = wanted, name } = found ?? own;
  const fit = ways.find(({ way, child }) => way.parent === type && child.type === own.type);
  if (!fit)
    return `${own.name} cannot sit under ${name} because ${aRecord(type)} cannot hold ${aRecord(own.type)}, so pick an allowed parent or remove it.`;
  return { way: fit.way.id, child: at, parent: named };
}

/**
 * `known` has every record there is, by its ID, and `files` what the file of each one says. `refused` has what is wrong
 * in a file, by the ID of its record.
 */
export function nest(
  known: ReadonlyMap<string, Known>,
  files: ReadonlyMap<string, Readonly<Record<string, string | readonly string[]>>>,
): { under: Map<string, Parents>; refused: Map<string, string[]> } {
  const refused = new Map<string, string[]>();
  const refuse = (at: string, problem: string) => refused.set(at, [...(refused.get(at) ?? []), problem]);
  const links: Link[] = [];
  for (const [at, file] of files) {
    const own = known.get(at);
    for (const [field, ways] of fields)
      for (const named of [file[field] ?? []].flat()) {
        const found = own ? read(at, own, named, ways, known) : [];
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
      const [child = '', parent = child] = turn;
      for (const link of links.filter((one) => one.child === child && one.parent === parent)) {
        looped.add(link);
        refuse(child, leadsBack(turn.map((at) => known.get(at)?.name ?? at)));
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
