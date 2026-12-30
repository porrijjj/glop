/** The records and events that belong to a record. Each section of Details is a tab that gathers only those, and so is each tab beside it. */
import type { Section as Said } from '#backend/files/section.ts';
import { isWhole } from '#backend/rules/whole-ids.ts';
import type { Collection } from './collection.ts';
import type { Collections } from './collections.ts';
import type { Columns } from './columns.ts';
import type { Database } from './database.ts';
import { isOfUsers } from './properties.ts';
import { type Tab, tabFrom } from './tabs.ts';

export interface Section {
  readonly tab: Tab;
  /** The properties that name the record it is in. */
  readonly by: readonly string[];
  /** The list of that record that names what is in it. */
  readonly from: string | undefined;
  /** The types of the records that can have it, or every type. */
  readonly types: readonly string[] | undefined;
}

/** Those that list something, as far as the project has any of that. */
export const listsOf = (all: readonly Said[], { all: collections, ids }: Collections): Section[] =>
  all.flatMap(({ data, by = [], from, types, ...section }) =>
    data !== undefined && collections.has(data)
      ? {
          tab: { ...tabFrom({ ...section, data }, ids), isInRecord: true },
          by,
          from,
          types,
        }
      : [],
  );

/**
 * The two pieces of a place with a list, which is PAGE/TAB or RECORD/SECTION. The ID of a section that an extension brings
 * has its extension in front, so the `sections` say how much belongs to it.
 */
export function cutPlace(place: string, sections: readonly Section[]): [owner: string, id: string] {
  const brought = sections.find(({ tab: { id } }) => isWhole(id) && place.endsWith(`/${id}`))?.tab.id;
  const cut = brought === undefined ? place.lastIndexOf('/') : place.length - brought.length - 1;
  return [place.slice(0, Math.max(cut, 0)), place.slice(cut + 1)];
}

/** What a record names in a list of its own. */
export const namedBy = (db: Database, record: string, list: string): string[] =>
  db
    .all<[string]>(
      'select value from facts where property = ? and n = (select n from items where id = ?) order by place',
      list,
      record,
    )
    .map(([id]) => id);

/** The replies, and the answers to a question, that stand with each comment of a record. One whose comment is gone stands by itself. */
export function repliesIn({ db }: Columns, record: string): ReadonlyMap<number, readonly number[]> {
  const pairs = db.all<[comment: number, reply: number]>(
    `select first.n, reply.n from items as reply join items as first
      on first.id = reply.record || '/' || coalesce(reply.row->>'$.comment.answers', reply.row->>'$.answered')
    where reply.record = ? and reply.kind = 'activity'
      and first.row->>'$.comment.id' is not null and first.row->>'$.comment.answers' is null`,
    record,
  );
  const byComment = Map.groupBy(pairs, ([comment]) => comment);
  return new Map(Array.from(byComment, ([comment, own]) => [comment, own.map(([, reply]) => reply)]));
}

/** The items that belong to a record. What happened to it does too, but there a reply stands with its comment. */
export function belongingTo(
  record: string,
  { by, from }: Section,
  { kinds, happened, properties }: Collection,
  { db, item: itemOf }: Columns,
  replies: ReturnType<typeof repliesIn> = new Map(),
): ReadonlySet<number> {
  const all = (sql: string, ...values: readonly string[]) => db.all<[number]>(sql, ...values).flat();
  const [type] = db.all<[string | null]>('select type from items where id = ?', record).flat();
  // A property for users never names another record, and looking there would mean to go through every event of the project
  const isPossible = (id: string) => {
    const property = properties.find((one) => one.id === id);
    return type === 'user' || !property || !isOfUsers(property);
  };
  const naming = by
    .filter(isPossible)
    .flatMap((property) =>
      kinds.flatMap((kind) =>
        all('select n from facts where kind = ? and property = ? and value = ?', kind, property, record),
      ),
    );
  const listed =
    from === undefined
      ? []
      : all(
          'select n from items where id in (select value from json_each(?))',
          JSON.stringify(namedBy(db, record, from)),
        );
  const within = new Set([...replies.values()].flat());
  const events = happened ? all("select n from items where record = ? and kind = 'activity'", record) : [];
  const own = new Set([...naming, ...listed, ...events.filter((item) => !within.has(item))]);
  own.delete(itemOf(record) ?? -1);
  return own;
}

/** Besides these events, what a list of them asks about: the replies inside of them, and the records they are about. */
export const besideEvents = (
  db: Database,
  events: Iterable<number>,
  replies: ReturnType<typeof repliesIn>,
): number[] => {
  const all = [...events, ...[...replies.values()].flat()];
  const about = db.all<[number]>(
    `select n from items where id in (select record from items where n in (select value from json_each(?)))`,
    JSON.stringify(all),
  );
  return [...all, ...about.flat()];
};
