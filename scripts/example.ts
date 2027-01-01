/** A copy of the example with a home folder of its own, since Glopper writes into both. */
import { promises } from 'node:fs';
import { join } from 'node:path';
import { extensionsIn, finding } from '#backend/extensions/file-types.ts';
import { list } from '#backend/extensions/installed.ts';
import { newProject, putProject, remove, NEEDED } from '#backend/files/sample.ts';
import { own } from './own.ts';

export const EXAMPLE = join(import.meta.dirname, '../example');

type Extension = ReturnType<typeof extensionsIn>[number];
const drawsNothing = ({ fileTypes, views, sections, propertyKinds }: Extension) =>
  [fileTypes, views, sections, propertyKinds].every(({ length }) => length === 0);

/** All files of a folder at once. One after the other takes more than twice as long, and each can have to wait for the disk. */
async function copy(from: string, to: string): Promise<void> {
  await promises.mkdir(to, { recursive: true });
  const all = await promises.readdir(from, { withFileTypes: true });
  await Promise.all(
    all.map((one) => {
      const [old, its] = [join(from, one.name), join(to, one.name)];
      return one.isDirectory() ? copy(old, its) : promises.copyFile(old, its);
    }),
  );
}

/** Without `isDrawn`, its project has no extension that draws something, which takes a real browser. */
export async function copyExample({ isDrawn = true } = {}) {
  const [root, home] = [newProject(), newProject()];
  await copy(join(EXAMPLE, 'game'), root);
  const its = extensionsIn(join(EXAMPLE, 'extensions')).filter((one) => isDrawn || drawsNothing(one));
  await list.change(home, () => its.map(({ id, folder }) => ({ id, folder })));
  if (!isDrawn) {
    const needed = its.map(({ id }) => ({ id, version: '0.0.0' }));
    putProject(root, { name: 'Saltport', extensions: [...NEEDED, ...needed] });
  }
  const finds = finding(home, isDrawn ? own : own.filter(drawsNothing));
  return {
    root,
    home,
    extensions: finds().extensions.filter(({ id }) => its.some((one) => one.id === id)),
    finds,
    remove: () => {
      for (const folder of [root, home]) remove(folder);
    },
  };
}
