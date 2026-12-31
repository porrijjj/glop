/** Takes in what somebody changed in a project of a test, as a Glopper does that knows where that was. */
import type { Names } from '#backend/files/names.ts';
import { storageOf } from '#backend/storage/storage-of.ts';
import type { Database } from './database.ts';
import { INSTALLED } from './sample-extension.ts';
import { ALONE } from './sample-open.ts';
import { takeIn } from './sample-take.ts';
import { takeSome } from './take-some.ts';
import { takeUsing } from './take-using.ts';

/** Those that use what changed come after that. When these places aren't enough, a look at everything follows. */
export async function takeInSome(db: Database, root: string, names: Names | undefined): Promise<void> {
  const project = { db, root, installed: INSTALLED(), storage: storageOf(root) };
  if (!names || !(await takeSome(project, names, ALONE))) await takeIn(db, root, project.installed);
  let version: string | undefined;
  do version = await takeUsing(project, ALONE, () => {});
  while (version !== undefined);
}
