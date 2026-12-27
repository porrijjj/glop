/**
 * The properties types.json calls calculated. An epic has tasks from one place and assets from others, so this takes all
 * records together.
 */
import { type Category, isOver } from './category.ts';
import { definitions } from './definitions.ts';
import { byCharacter } from './lists.ts';
import type { Parents } from './nesting.ts';
import { categoryOfStep } from './statuses.ts';

/** Where a record stands. A record of an extension can be without one, and then there is nothing to do or finish. */
interface Status {
  readonly id: string;
  readonly category?: Category;
}

/** Something a record holds itself, such as a step or a comment. */
interface Held {
  readonly workflow?: string;
  readonly resolved?: boolean;
  /** The user who works on it. */
  readonly by?: string;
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
  /** What each record that sits under it in that way counts as there. */
  readonly below: readonly (Category | undefined)[];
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
  const counted = below.filter((category) => category !== 'canceled');
  const all = held.length + counted.length;
  if (all === 0) return undefined;
  const finished = counted.filter(isDone);
  return (held.filter((one) => one.workflow === 'done').length + finished.length) / all;
}

type Value = string | number | readonly string[];
type How = (typeof definitions.calculated)[number]['how'];

/** One function for each way to work out a property. What `response`, `who` and `info` are about, an event says itself. */
const HOW: Readonly<Record<How, (about: About) => Value | undefined>> = {
  type: typeOf,
  parents,
  'status-category': ({ row }) => row.status?.category,
  unresolved: ({ held }) => held.filter((one) => one.resolved !== true).length,
  open: ({ below }) => below.filter((category) => !isDone(category)).length,
  done,
  busy: ({ below }) => (below.includes('in-progress') ? 'working' : 'free'),
  response: () => {},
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

/**
 * What a record counts as for one it sits under. Where each of its steps says who that is, only theirs count, and as one:
 * somebody can have several steps of an asset. Once the record is over, nothing in it is left to do.
 */
function categoryUnder(way: string, { type, status, detail }: Row, parent: string | undefined): Category | undefined {
  const { category } = status ?? {};
  const children = definitions.parents.find(({ id }) => id === way)?.children ?? [];
  const { each } = children.find((child) => child.type === type) ?? {};
  if (each === undefined || isDone(category)) return category;
  const own = (detail?.[each] ?? []).filter(({ by }) => by === parent).map((one) => categoryOfStep(one.workflow ?? ''));
  return own.find((one) => one === 'in-progress') ?? own.find((one) => !isOver(one)) ?? own[0];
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
        below: (below.get(where ?? '')?.get(link) ?? [])
          .flatMap((child) => rows.get(child) ?? [])
          .map((child) => categoryUnder(where ?? '', child, row.id)),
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
  const isLeft = (link: string, user: string) => {
    const row = rows.get(link);
    return !row || !isDone(categoryUnder('assignee', row, rows.get(user)?.id));
  };
  return new Map(
    [...linksUnder('assignee', rows, under)].map(([user, links]) => [
      user,
      links
        .filter((link) => isLeft(link, user))
        .toSorted((a, b) => byCharacter(changed(b), changed(a)) || byCharacter(a, b)),
    ]),
  );
}
