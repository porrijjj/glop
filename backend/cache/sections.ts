/** The records and events that belong to a record. Each section of Details is a tab that gathers only those. */
import { definitions } from '#backend/rules/definitions.ts';
import type { Collection } from './collections.ts';
import type { Columns } from './columns.ts';
import type { Ids } from './properties.ts';
import { has, some, type Test } from './scope.ts';
import { type Tab, tabFrom } from './tabs.ts';

export interface Section {
  readonly tab: Tab;
  /** The properties that name the record it is in. */
  readonly by: readonly string[];
  /** The list of that record that names what is in it. */
  readonly from: string | undefined;
}

export const sectionsOf = (ids: Ids): Section[] =>
  definitions.sections.map((section) => ({
    tab: tabFrom(section, '', ids),
    by: 'by' in section ? section.by.map((property) => ids.property('', property)) : [],
    from: 'from' in section ? section.from : undefined,
  }));

/** What a record names in a list of its own. */
export const namedBy = (columns: Columns, record: string, list: string): string[] =>
  columns.db
    .all<[string]>(
      'select value from facts where property = ? and n = (select n from items where id = ?) order by place',
      list,
      record,
    )
    .map(([id]) => id);

/** Whether it stands with the comment it answers. One whose comment is gone stands by itself. */
const IS_SHOWN = `exists (
  select 1 from items as first
  where first.id = items.record || '/' || (items.row->>'$.comment.answers')
    and first.row->>'$.comment.id' is not null and first.row->>'$.comment.answers' is null
)`;

/** Which items belong to a record. What happened to it does too, but there a reply stands with its comment. */
export function belongsTo(record: string, { by, from }: Section, { kinds, types }: Collection, columns: Columns): Test {
  const isIn = (condition: string, ...values: readonly string[]): Test => {
    const found = columns.found(condition, ...values);
    return (item) => found.has(item);
  };
  const isAbout = some([
    ...by.map((property) => has(columns.column(property, kinds), [record])),
    ...(from === undefined
      ? []
      : [isIn('id in (select value from json_each(?))', JSON.stringify(namedBy(columns, record, from)))]),
    ...(types.includes('event') ? [isIn(`kind = 'activity' and record = ? and not ${IS_SHOWN}`, record)] : []),
  ]);
  return (item) => isAbout(item) && columns.id(item) !== record;
}
