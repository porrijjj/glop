/** The records and events that belong to a record. Each section of Details is a tab that gathers only those, and so is each tab beside it. */
import type { Section as Said } from '#backend/files/section.ts';
import { isWhole } from '#backend/rules/whole-ids.ts';
import type { Collection, Collections } from './collections.ts';
import type { Columns } from './columns.ts';
import { every, has, some, type Test } from './scope.ts';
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
          by: by.map((property) => ids.property('', property)),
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
export const namedBy = (columns: Columns, record: string, list: string): string[] =>
  columns.db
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

/** Which items belong to a record. What happened to it does too, but there a reply stands with its comment. */
export function belongsTo(
  record: string,
  { by, from }: Section,
  { kinds, happened }: Collection,
  columns: Columns,
  replies: ReturnType<typeof repliesIn> = new Map(),
): Test {
  const within = new Set([...replies.values()].flat());
  const isIn = (condition: string, ...values: readonly string[]): Test => {
    const found = columns.found(condition, ...values);
    return (item) => found.has(item);
  };
  const isAbout = some([
    ...by.map((property) => has(columns.column(property, kinds), [record])),
    ...(from === undefined
      ? []
      : [isIn('id in (select value from json_each(?))', JSON.stringify(namedBy(columns, record, from)))]),
    ...(happened ? [every([isIn("kind = 'activity' and record = ?", record), (item) => !within.has(item)])] : []),
  ]);
  return (item) => isAbout(item) && columns.id(item) !== record;
}
