/** Takes in what somebody changed in a project of a test, as a Glopper does that knows where that was. */
import type { Names } from '#backend/files/names.ts';
import { lookAtOnce } from '#backend/storage/disk/at-once.ts';
import type { Database } from './database.ts';
import { differing } from './differing.ts';
import { INSTALLED } from './sample-extension.ts';
import { ALONE, waited } from './sample-open.ts';
import { takeIn, takingIn } from './sample-take.ts';
import { takeSome } from './take-some.ts';
import { takeUsing } from './take-using.ts';

/** Those that use what changed come after that. When these places aren't enough, a look at everything follows. */
export async function takeInSome(db: Database, root: string, names: Names | undefined): Promise<void> {
  const project = takingIn(db, root, INSTALLED());
  if (!names || !(await takeSome(project, names, ALONE))) await takeIn(db, root, project.installed);
  let version: string | undefined;
  do version = await takeUsing(project, ALONE, () => {});
  while (version !== undefined);
}

/** Where a look at everything finds something else than what was taken in. */
export const lookedAt = (db: Database, root: string): Promise<Names | undefined> =>
  waited(differing(takingIn(db, root, INSTALLED()), lookAtOnce(root)));
