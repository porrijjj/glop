/** The row of a record, and when somebody has to be named for an epic or a task. Each step of any other work says its own. */
import { kindOfWork } from '#backend/cache/item.ts';
import type { Now } from '#backend/cache/now.ts';
import type { StoredRecord } from '#backend/cache/stored.ts';
import type { Category } from '#backend/rules/category.ts';
import type { Mentioned } from './names.ts';
import { rowOf } from './row.ts';

const OPEN: readonly Category[] = ['to-do', 'in-progress'];

export function rowWithNext(now: Now, item: number, { id, type }: StoredRecord, mentioned: Mentioned) {
  const facts = now.items.facts(item);
  const categories = facts.get('status-category') ?? [];
  const isOpen = OPEN.some((category) => categories.includes(category));
  const isNobodys = type !== undefined && kindOfWork(type) === 'tasks' && isOpen && !facts.has('assignee');
  return {
    row: rowOf(now, item, mentioned),
    ...(isNobodys && { unnamed: `Needs an assignee. Name one with glopper assign ${id} USER` }),
  };
}
