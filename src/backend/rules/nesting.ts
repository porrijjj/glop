/** What sits under what. Records say so in the properties that nest them. */
import { hasType } from './definitions.ts';
import { leadsBack, turns, walk } from './graph.ts';
import { aRecord, nameOf } from './type-names.ts';

/** A record as other files can name it. The type is missing while its file can't be read. */
export interface Known {
  readonly type?: string;
  readonly name: string;
  readonly isDeleted?: boolean;
}

/** The parents of a record, by the property that says so. */
export type Parents = Readonly<Record<string, readonly string[]>>;
/** The same as its file says it, with the type that they have to be of. */
export type Named = Readonly<Record<string, { readonly of: string; readonly all: readonly string[] }>>;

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
  `${name} cannot reference itself in ${called}. Choose another or remove it.`;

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
  if (why !== undefined || found?.type === undefined || hasType(of, found.type)) return why;
  return `${name}: ${found.name} is ${aRecord(found.type)}. Choose ${of.map(aRecord).join(' or ')} instead, or remove it.`;
}

/** Why a record can't sit under this one, which has to be of the type `of`. */
function whyNotUnder(own: Known, named: string, found: Known | undefined, of: string): string | undefined {
  const why = whyMissing(own, named, found, nameOf(of));
  if (why !== undefined || own.type === undefined) return why;
  const { type = of, name } = found ?? own;
  return type === of
    ? undefined
    : `${own.name} cannot sit under ${name} because ${aRecord(type)} cannot hold ${aRecord(own.type)}, so pick an allowed parent or remove it.`;
}

/**
 * `known` has every record there is, by its ID, and `files` what each one says. `refused` has what is wrong
 * in a file, by the ID of its record.
 */
export function nest(
  known: ReadonlyMap<string, Known>,
  files: ReadonlyMap<string, Named>,
): { under: Map<string, Parents>; refused: Map<string, string[]> } {
  const refused = new Map<string, string[]>();
  const refuse = (at: string, problem: string) => refused.set(at, [...(refused.get(at) ?? []), problem]);
  const links: Link[] = [];
  for (const [at, file] of files) {
    const own = known.get(at);
    if (own?.type === undefined) continue; // nobody knows what it could sit under
    for (const [way, { of, all }] of Object.entries(file))
      for (const parent of all) {
        const why = whyNotUnder(own, parent, known.get(parent), of);
        if (why === undefined) links.push({ way, child: at, parent });
        else refuse(at, why);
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
