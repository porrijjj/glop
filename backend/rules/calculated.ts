/**
 * The properties types.json calls calculated. An epic has tasks from one place and assets from others, so this takes all
 * records together.
 */
import { type Category, isOver } from './category.ts';
import { definitions } from './definitions.ts';
import { byCharacter } from './lists.ts';
import type { Parents } from './nesting.ts';

/** Where a record stands. A record of an extension can be without one, and then there is nothing to do or finish. */
interface Status {
  readonly id: string;
  readonly category?: Category;
}

/** Something a record holds itself, such as a step or a comment. */
interface Held {
  readonly workflow?: string;
  readonly resolved?: boolean;
}

/** A record as far as this asks about it. The type is missing while its file can't be read. */
export interface Row {
  readonly id: string;
  readonly type?: string;
  readonly status?: Status | null;
  /** When it last changed. */
  readonly at?: string;
  /** What an event is about, by link. */
  readonly mentions?: readonly string[];
  readonly detail?: Readonly<Record<string, readonly Held[]>>;
}

/** Every record, by its link. */
export type Rows = ReadonlyMap<string, Row>;

/** What one property of one record is worked out from. */
interface About {
  readonly row: Row;
  /** What types.json has under `for` about this type of record. */
  readonly where: string;
  readonly rows: Rows;
  /** The links of what it sits under in that way. */
  readonly above: readonly string[];
  /** The records that sit under it in that way. */
  readonly below: readonly Row[];
  /** What it holds itself. */
  readonly held: readonly Held[];
}

const isDone = (category: Category | undefined) => category !== undefined && isOver(category);

/** What a record is. An event goes by the first thing it is about. */
function typeOf({ row, rows }: About): string | undefined {
  const type = definitions.types.find((one) => one.id === row.type);
  return type?.about ? rows.get(row[type.about]?.[0] ?? '')?.type : type?.id;
}

/** The records it sits under, or itself when it is one the others sit under. */
function parents({ row, where, rows, above }: About): string[] | undefined {
  if (definitions.parents.some((way) => way.id === where && way.parent === row.type)) return [row.id];
  const ids = above.flatMap((link) => rows.get(link)?.id ?? []);
  return ids.length > 0 ? ids : undefined;
}

/** How much is done of all that isn't canceled. */
function done({ held, below }: About): number | undefined {
  const counted = below.filter((row) => row.status?.category !== 'canceled');
  const all = held.length + counted.length;
  if (all === 0) return undefined;
  const finished = counted.filter((row) => isDone(row.status?.category));
  return (held.filter((one) => one.workflow === 'done').length + finished.length) / all;
}

type Value = string | number | readonly string[];
type How = (typeof definitions.calculated)[number]['how'];

/** One function for each way to work out a property. What `who` and `info` are about, an event says itself. */
const HOW: Readonly<Record<How, (about: About) => Value | undefined>> = {
  type: typeOf,
  parents,
  'status-category': ({ row }) => row.status?.category,
  unresolved: ({ held }) => held.filter((one) => one.resolved !== true).length,
  open: ({ below }) => below.filter((row) => !isDone(row.status?.category)).length,
  done,
  busy: ({ below }) => (below.some((row) => row.status?.category === 'in-progress') ? 'working' : 'free'),
  who: () => {},
  info: () => {},
};

/** The links of all with a status that sit under each record in one way. */
function linksUnder(way: string, rows: Rows, under: ReadonlyMap<string, Parents>): ReadonlyMap<string, string[]> {
  const links = [...under]
    .filter(([child]) => rows.get(child)?.status)
    .flatMap(([child, ways]) => (ways[way] ?? []).map((parent) => ({ child, parent })));
  const byParent = Map.groupBy(links, (link) => link.parent);
  return new Map(Array.from(byParent, ([parent, all]) => [parent, all.map((link) => link.child)]));
}

/** The calculated properties of every record, or only of these, by its link. `under` is what nesting.ts gives. */
export function calculate(
  rows: Rows,
  under: ReadonlyMap<string, Parents>,
  links: Iterable<string> = rows.keys(),
): Map<string, Record<string, Value>> {
  const below = new Map(definitions.parents.map(({ id }) => [id, linksUnder(id, rows, under)]));
  const valuesOf = (link: string, row: Row) =>
    definitions.calculated.flatMap((property) => {
      // While its file can't be read nobody knows what it is, and its status still says where it belongs
      const isUnread = row.type === undefined && property.how === 'status-category';
      const where = property.for ? property.for[row.type ?? ''] : 'type';
      if (where === undefined && !isUnread) return [];
      const value = HOW[property.how]({
        row,
        where: where ?? '',
        rows,
        above: under.get(link)?.[where ?? ''] ?? [],
        below: (below.get(where ?? '')?.get(link) ?? []).flatMap((child) => rows.get(child) ?? []),
        held: row.detail?.[where ?? ''] ?? [],
      });
      return value === undefined ? [] : [[property.id, value] as const];
    });
  return new Map(
    [...links].flatMap((link) => {
      const row = rows.get(link);
      return row ? [[link, Object.fromEntries(valuesOf(link, row))] as const] : [];
    }),
  );
}

/** What each user still has to do, by link, the newest first. */
export function openWork(rows: Rows, under: ReadonlyMap<string, Parents>): Map<string, string[]> {
  const changed = (link: string) => rows.get(link)?.at ?? '';
  return new Map(
    [...linksUnder('assignee', rows, under)].map(([user, links]) => [
      user,
      links
        .filter((link) => !isDone(rows.get(link)?.status?.category))
        .toSorted((a, b) => byCharacter(changed(b), changed(a)) || byCharacter(a, b)),
    ]),
  );
}
