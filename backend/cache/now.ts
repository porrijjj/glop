/** Everything a question can be answered from. */
import type { Area } from '#backend/rules/shapes.ts';
import type { Columns } from './columns.ts';
import { type Database, unpacked } from './database.ts';
import { Everything } from './everything.ts';
import { Items } from './items.ts';
import { Lists } from './lists.ts';
import { note } from './notes.ts';
import { type Setup, setupIn } from './setup.ts';

/** Everything as it is in one version. */
export interface Now {
  /** What the project is called in addresses. */
  readonly id: string;
  readonly version: string;
  readonly db: Database;
  readonly setup: Setup;
  readonly all: Everything;
  readonly lists: Lists;
  readonly items: Items;
  /** What somebody has to correct, one sentence each. */
  readonly notices: readonly string[];
}

/** What was taken in last, which is `version`. */
export function nowOf(id: string, version: string, columns: Columns, installed: readonly Area[]): Now {
  const { db } = columns;
  columns.refresh();
  const setup = setupIn(db, installed);
  const all = new Everything(columns, setup);
  const notices = [...unpacked<string[]>(note(db, 'notices') ?? '[]'), ...all.notices];
  return { id, version, db, setup, all, lists: new Lists(all), items: new Items(db), notices };
}
