/** A project that takes long to make, for several tests that go on from there. */
import type { Finds } from '#backend/cache/from.ts';
import { MADE } from '#backend/files/places.ts';
import { copyAll } from '#backend/files/sample-files.ts';
import { type Bakery, newProject, opened, remove } from './sample.ts';

/** `work` makes it once. `copy` gives each test a project of its own with the same files, and what `work` said about it. */
export function once<Of>(finds: Finds, work: () => Promise<readonly [Bakery, Of]>) {
  let made: ReturnType<typeof work> | undefined;
  const make = () =>
    (made ??= work().then((all) => {
      const [{ here, root }] = all;
      here.close();
      remove(`${root}/${MADE}`); // each copy makes its own again
      return all;
    }));
  const copy = async (): Promise<readonly [Bakery, Of]> => {
    const [{ root: from }, said] = await make();
    const root = newProject();
    copyAll(from, root);
    return [opened(root, finds), said];
  };
  return { make, copy };
}
