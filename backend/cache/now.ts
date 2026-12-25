/** Everything a question can be answered from. */
import type { FileType } from '#backend/files/file-type.ts';
import type { Columns } from './columns.ts';
import { type Database, unpacked } from './database.ts';
import { Everything } from './everything.ts';
import type { Installed } from './from.ts';
import { Items } from './items.ts';
import { Lists } from './lists.ts';
import { note } from './notes.ts';
import { Previews } from './previews.ts';
import { type WholeSetup, setupIn } from './setup.ts';

/** Everything as it is in one version. */
export interface Now {
  /** What the project is called in addresses. */
  readonly id: string;
  readonly version: string;
  readonly db: Database;
  readonly setup: WholeSetup;
  readonly all: Everything;
  readonly lists: Lists;
  readonly items: Items;
  /** The types that files can have. */
  readonly types: readonly FileType[];
  readonly previews: Previews;
  /** What somebody has to correct, one sentence each. */
  readonly notices: readonly string[];
}

interface Named {
  readonly id: string;
  readonly root: string;
}

/** What was taken in last, which is `version`. */
export function nowOf(version: string, columns: Columns, { extensions, types }: Installed, { id, root }: Named): Now {
  const { db } = columns;
  columns.refresh();
  const setup = setupIn(db, extensions);
  const all = new Everything(columns, setup);
  const notices = [...unpacked<string[]>(note(db, 'notices') ?? '[]'), ...all.notices];
  const previews = new Previews(root);
  return { id, version, db, previews, setup, types, all, lists: new Lists(all), items: new Items(db), notices };
}
