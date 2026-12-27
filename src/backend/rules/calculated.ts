/**
 * What types.json says is worked out from other records or from what a record holds. An epic has tasks from one place and
 * assets from others, so this takes all records together.
 */
import { type Category, isOver } from './category.ts';
import { definitions, type Source } from './definitions.ts';
import { fitsIn } from './filters.ts';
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

/** What a property of one record is worked out from. */
interface About {
  readonly row: Row;
  readonly rows: Rows;
  /** The IDs of what it sits under in a way. */
  readonly above: (way: string) => readonly string[];
  /** What each record that sits under it in a way counts as there. */
  readonly below: (way: string) => readonly (Category | undefined)[];
}

const isDone = (category: Category | undefined) => category !== undefined && isOver(category);

/** What a record is. An event goes by the first thing it is about. */
function typeOf({ row, rows }: About): string | undefined {
  const type = definitions.types.find((one) => one.id === row.type);
  return type?.about ? rows.get(row[type.about]?.[0] ?? '')?.type : type?.id;
}

type Value = string | number | readonly string[];
type Work = (about: About) => Value | undefined;

/** What no data can say. The other ones that types.json names are worked out from the files of one record, where those are read. */
const CODE: Readonly<Record<string, Work>> = {
  type: typeOf,
  'status-category': ({ row }) => row.status?.category,
  'user-status': ({ below }) => (below('assignee').includes('in-progress') ? 'working' : 'free'),
};

type Said = Readonly<Record<string, string | undefined>>;
type Among = Extract<Source, { readonly count: unknown }>['count'];

const said = ({ workflow, resolved }: Held): Said => ({ workflow, resolved: String(resolved === true) });

/** What a filter can ask about each thing that something is counted from. */
function among(from: Among): (about: About) => readonly Said[] {
  const fits = fitsIn(from.filter);
  if ('by' in from)
    return ({ below }) =>
      below(from.by)
        .map((one) => ({ 'status-category': one }))
        .filter(fits);
  return ({ row }) => (row.detail?.[from.of] ?? []).map(said).filter(fits);
}

/** How to work out a property from there. None for what a file says or something else works out. */
function workFor(id: string, source: Source): Work | undefined {
  if (source === 'itself') return ({ row }) => [row.id];
  if (typeof source === 'object') {
    if ('code' in source) return CODE[source.code];
    if ('count' in source) {
      const all = among(source.count);
      return (about) => all(about).length;
    }
    if ('share' in source) {
      const [all, isFinished] = [among(source.share), fitsIn(source.share.done)];
      return (about) => {
        const counted = all(about);
        return counted.length === 0 ? undefined : counted.filter(isFinished).length / counted.length;
      };
    }
    if ('info' in source || 'through' in source.values) return undefined;
  }
  // What it sits under is looked up for all records at once, since one of them can be missing or lead back to itself
  if (definitions.parents.every((way) => way.id !== id)) return undefined;
  return ({ above }) => {
    const ids = above(id);
    return ids.length > 0 ? ids : undefined;
  };
}

type Works = readonly (readonly [property: string, work: Work])[];
/** By the type of record. */
const WORKS: ReadonlyMap<string | undefined, Works> = new Map(
  definitions.types.map(({ id: type }) => [
    type,
    definitions.properties.flatMap(({ id, types }) => {
      const source = types[type];
      const work = source === undefined ? undefined : workFor(id, source);
      return work ? [[id, work] as const] : [];
    }),
  ]),
);
/** While its file can't be read nobody knows what a record is, and its status still says where it belongs. */
const UNREAD: Works = [['status-category', ({ row }) => row.status?.category]];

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

/** What is worked out for every record, or only for these, by its link. `under` is what nesting.ts gives. */
export function calculate(
  rows: Rows,
  under: ReadonlyMap<string, Parents>,
  links: Iterable<string> = rows.keys(),
): Map<string, Record<string, Value>> {
  const all = new Map(definitions.parents.map(({ id }) => [id, linksUnder(id, rows, under)]));
  const valuesOf = (link: string, row: Row) => {
    const about: About = {
      row,
      rows,
      above: (way) => (under.get(link)?.[way] ?? []).flatMap((one) => rows.get(one)?.id ?? []),
      below: (way) =>
        (all.get(way)?.get(link) ?? [])
          .flatMap((child) => rows.get(child) ?? [])
          .map((child) => categoryUnder(way, child, row.id)),
    };
    return (row.type === undefined ? UNREAD : (WORKS.get(row.type) ?? [])).flatMap(([id, work]) => {
      const value = work(about);
      return value === undefined ? [] : [[id, value] as const];
    });
  };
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
