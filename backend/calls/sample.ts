/** A small made-up project with everything there is to ask about it, for tests. */
import type { Installed } from '#backend/cache/from.ts';
import { INSTALLED } from '#backend/cache/sample-area.ts';
import { RandomProject } from '#backend/cache/sample.ts';
import { remove } from '#backend/files/sample.ts';
import { Asking } from './ask-all.ts';
import { Here } from './here.ts';

/** What there is on the computer of whoever uses it. */
export { INSTALLED } from '#backend/cache/sample-area.ts';

/** `installed` is another area on that computer. */
export function bakery(installed: Installed = INSTALLED) {
  const made = new RandomProject(1);
  const { root } = made;
  const here = new Here([{ id: 'bakery', folder: root }], installed, root);
  const end = () => {
    here.close();
    remove(root);
  };
  return { root, made, here, asking: new Asking(here, 'bakery'), end };
}
