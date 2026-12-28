/**
 * What only all records together can say, and no data: what each sits under, since one of them can be missing or lead back to
 * itself, and what somebody has to do. `calculation.ts` has everything that data says.
 */
import { categoryIn, type Held } from './calculation.ts';
import { type Category, isOver } from './category.ts';
import { BROUGHT, calledHere, definitions, hasType } from './definitions.ts';
import { byCharacter } from './lists.ts';
import type { Parents } from './nesting.ts';

/** Where a record stands. A record of an extension can be without one, and then there is nothing to do or finish. */
interface Status {
  readonly id: string;
  readonly category?: Category;
}

/** A record as far as this asks about it. The type is missing while its file can't be read. */
export interface Row {
  readonly id: string;
  readonly type?: string;
  readonly status?: Status | null;
  /** When it last changed. */
  readonly at?: string;
  /** Of a user, that they aren't on the team any more. */
  readonly archived?: boolean;
  readonly detail?: Readonly<Record<string, readonly Held[]>>;
}

/** Every record, by its link. */
export type Rows = ReadonlyMap<string, Row>;

/** What a property of one record is worked out from. */
interface About {
  readonly row: Row;
  /** The IDs of what it sits under in a way. */
  readonly above: (way: string) => readonly string[];
  /** What each record that somebody works on counts as for them. */
  readonly work: () => readonly (Category | undefined)[];
}

const isDone = (category: Category | undefined) => category !== undefined && isOver(category);

type Value = string | readonly string[];
type Work = (about: About) => Value | undefined;

/** By the property. The code for the others is where the files of one record are read. */
const CODE: Readonly<Record<string, Work>> = {
  type: ({ row }) => row.type,
  'status-category': ({ row }) => row.status?.category,
  'user-status': ({ row, work }) => {
    if (row.archived === true) return 'archived';
    return work().includes('in-progress') ? 'working' : 'free';
  },
};

/** The ways a record can sit under another. */
export const WAYS: ReadonlySet<string> = new Set(definitions.parents.map(({ id }) => id));

type Works = readonly (readonly [property: string, work: Work])[];
/** By the type of record. */
const WORKS: ReadonlyMap<string | undefined, Works> = new Map(
  [...definitions.types.map(({ id }) => id), BROUGHT].map((type) => [
    type,
    definitions.properties.flatMap(({ id, types }): Works => {
      const from = types[type];
      if (from === undefined) return [];
      const code = from === 'code' ? CODE[id] : undefined;
      if (code) return [[id, code]];
      if (!WAYS.has(id)) return [];
      if (from === 'itself') return [[id, ({ row }) => [row.id]]];
      return [
        [
          id,
          ({ above }) => {
            const ids = above(id);
            return ids.length > 0 ? ids : undefined;
          },
        ],
      ];
    }),
  ]),
);
/** While its file can't be read nobody knows what a record is, and its status still says where it belongs. */
const UNREAD: Works = [['status-category', ({ row }) => row.status?.category]];

/** The links of all work that each user has. */
function linksOf(rows: Rows, under: ReadonlyMap<string, Parents>): ReadonlyMap<string, string[]> {
  const links = [...under]
    .filter(([child]) => rows.get(child)?.status)
    .flatMap(([child, ways]) => (ways['assignee'] ?? []).map((user) => ({ child, user })));
  const byUser = Map.groupBy(links, (link) => link.user);
  return new Map(Array.from(byUser, ([user, all]) => [user, all.map((link) => link.child)]));
}

/** The records that sit under another only with a part of them, such as the steps that somebody works on. `each` is the list with those. */
export const IN_PARTS = definitions.parents.flatMap(({ id: way, children }) =>
  children.flatMap(({ type, each }) => (each === undefined ? [] : { way, type, each })),
);

/**
 * What a record counts as for one it sits under. Where each of its steps says who that is, only theirs count, and as one:
 * somebody can have several steps of a record.
 */
export function categoryUnder(
  way: string,
  { type, status, detail }: Omit<Row, 'id'>,
  parent: string | undefined,
): Category | undefined {
  const { category } = status ?? {};
  const called = calledHere(type ?? '');
  const each = IN_PARTS.find((one) => one.way === way && one.type === called)?.each;
  if (each === undefined || isDone(category)) return category;
  const own = (detail?.[each] ?? []).filter(({ by }) => by === parent).map((one) => categoryIn(one, category));
  return own.find((one) => one === 'in-progress') ?? own.find((one) => !isOver(one)) ?? own[0];
}

/** Whether a record can be of both, where any of them can be one word for all that extensions bring. */
export const overlaps = (one: string, other: string): boolean => hasType([one], other) || hasType([other], one);

/** What is worked out for every record, or only for these, by its link. `under` is what nesting.ts gives. */
export function calculate(
  rows: Rows,
  under: ReadonlyMap<string, Parents>,
  links: Iterable<string> = rows.keys(),
): Map<string, Record<string, Value>> {
  const all = linksOf(rows, under);
  const valuesOf = (link: string, row: Row) => {
    const about: About = {
      row,
      above: (way) => (under.get(link)?.[way] ?? []).flatMap((one) => rows.get(one)?.id ?? []),
      work: () =>
        (all.get(link) ?? [])
          .flatMap((child) => rows.get(child) ?? [])
          .map((child) => categoryUnder('assignee', child, row.id)),
    };
    return (row.type === undefined ? UNREAD : (WORKS.get(calledHere(row.type)) ?? [])).flatMap(([id, work]) => {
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
    [...linksOf(rows, under)].map(([user, links]) => [
      user,
      links
        .filter((link) => isLeft(link, user))
        .toSorted((a, b) => byCharacter(changed(b), changed(a)) || byCharacter(a, b)),
    ]),
  );
}
