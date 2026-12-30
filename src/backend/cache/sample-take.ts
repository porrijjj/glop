/** Takes in the files of a project of a test into any database. */
import { storageOf } from '#backend/storage/storage-of.ts';
import { wholeOf } from '#backend/storage/whole.ts';
import type { Database } from './database.ts';
import type { Installed } from './from.ts';
import { versionOf } from './notes.ts';
import { ALONE } from './sample-open.ts';
import { takeWhole } from './take-whole.ts';

/** Gives the version with everything in it. */
export async function takeIn(db: Database, root: string, installed: Installed): Promise<string> {
  const storage = storageOf(root);
  const looks = { since: versionOf(db), names: new Map() };
  const seen = await wholeOf(storage);
  return (await takeWhole({ db, root, installed, storage }, seen, { looks, how: ALONE })).version;
}
