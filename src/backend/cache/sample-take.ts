/** Takes in the files of a project of a test into any database. */
import { storageOf } from '#backend/storage/storage-of.ts';
import { wholeOf } from '#backend/storage/whole.ts';
import type { Database } from './database.ts';
import type { Installed } from './from.ts';
import type { Taking } from './how.ts';
import { versionOf } from './notes.ts';
import { ALONE } from './sample-open.ts';
import { takeWhole } from './take-whole.ts';

/** What somebody needs who takes it in. */
export const takingIn = (db: Database, root: string, installed: Installed): Taking => ({
  db,
  root,
  installed,
  storage: storageOf(root),
});

/** Gives the version with everything in it. */
export async function takeIn(db: Database, root: string, installed: Installed): Promise<string> {
  const project = takingIn(db, root, installed);
  const looks = { since: versionOf(db), names: new Map() };
  const seen = await wholeOf(project.storage);
  return (await takeWhole(project, seen, { looks, how: ALONE })).version;
}
