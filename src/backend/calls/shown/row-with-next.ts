/** The row of a record, and when somebody has to be named for work that is moved by hand. Each step of any other says its own. */
import type { Now } from '#backend/cache/now.ts';
import type { StoredRecord } from '#backend/cache/stored.ts';
import { goesThroughStages } from '#backend/files/read.ts';
import type { Category } from '#backend/rules/category.ts';
import type { Mentioned } from './names.ts';
import { rowOf } from './row.ts';
import { savedRecord } from './saved.ts';

const OPEN: readonly Category[] = ['to-do', 'in-progress'];

/** Whether nobody has the next move, in work whose steps can't say so. */
function isNobodys(now: Now, item: number, record: StoredRecord): boolean {
  const facts = now.items.facts(item);
  const categories = facts.get('status-category') ?? [];
  if (facts.has('assignee') || !OPEN.some((category) => categories.includes(category))) return false;
  const saved = savedRecord(now, record);
  return saved !== undefined && !goesThroughStages(saved);
}

export function rowWithNext(now: Now, item: number, record: StoredRecord, mentioned: Mentioned) {
  return {
    row: rowOf(now, item, mentioned),
    ...(isNobodys(now, item, record) && {
      unnamed: `Needs an assignee. Name one with glopper assign ${record.id} USER`,
    }),
  };
}
