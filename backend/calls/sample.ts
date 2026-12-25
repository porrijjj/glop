/** A small made-up project with everything there is to ask about it, for tests. */
import type { Finds } from '#backend/cache/from.ts';
import { EXTENSION, installed, INSTALLED } from '#backend/cache/sample-area.ts';
import type { InstalledExtension } from '#backend/files/extension.ts';
import { RandomProject } from '#backend/cache/sample.ts';
import { remove } from '#backend/files/sample.ts';
import { Asking } from './ask-all.ts';
import { Here } from './here.ts';

/** What there is on the computer of whoever uses it. */
export { EXTENSION, INSTALLED } from '#backend/cache/sample-area.ts';
export { zipOf } from '#backend/extensions/sample.ts';
export { newProject, put, remove } from '#backend/files/sample.ts';

/** The one that brings the area, in a folder of its own and with files that its validation shows. */
export const extensionAt = (folder: string, files: string[]): InstalledExtension => {
  const { area } = EXTENSION;
  const validations = area?.validations.map((one) => ({ ...one, files }));
  return { ...installed({ area: { ...area, validations } }), folder };
};

/** `finds` gives other extensions on that computer. */
export function bakery(finds: Finds = INSTALLED) {
  const made = new RandomProject(1);
  const { root } = made;
  const here = new Here([{ id: 'bakery', folder: root }], finds, root);
  const end = () => {
    here.close();
    remove(root);
  };
  return { root, made, here, asking: new Asking(here, 'bakery'), end };
}
