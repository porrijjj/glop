/** A copy of the example with a home folder of its own, since Glopper writes into both. */
import { cpSync } from 'node:fs';
import { join } from 'node:path';
import { extensionsIn, finding } from '#backend/extensions/file-types.ts';
import { list } from '#backend/extensions/installed.ts';
import { newProject, remove } from '#backend/files/sample.ts';
import { own } from './own.ts';

export const EXAMPLE = join(import.meta.dirname, '../example');

type Extension = ReturnType<typeof extensionsIn>[number];
const drawsNothing = ({ fileTypes, views, sections, propertyKinds }: Extension) =>
  [fileTypes, views, sections, propertyKinds].every(({ length }) => length === 0);

/** Without `isDrawn`, it has no extension that draws something, which takes a real browser. */
export async function copyExample({ isDrawn = true } = {}) {
  const [root, home] = [newProject(), newProject()];
  cpSync(join(EXAMPLE, 'game'), root, { recursive: true });
  const extensions = extensionsIn(join(EXAMPLE, 'extensions')).filter((one) => isDrawn || drawsNothing(one));
  await list.change(home, () => extensions.map(({ id, folder }) => ({ id, folder })));
  return {
    root,
    home,
    extensions,
    finds: finding(home, isDrawn ? own : []),
    remove: () => {
      for (const folder of [root, home]) remove(folder);
    },
  };
}
