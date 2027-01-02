/**
 * Finds what extensions bring to Glopper, its types of files, views, sections and properties: those that come with it,
 * and those that somebody installed.
 */
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { inOrder } from '#backend/files/entries.ts';
import { type InstalledExtension, extensionIn } from '#backend/files/extension.ts';
import { outsideOn } from '#backend/files/outside-folders.ts';
import { broughtBy } from './brought.ts';
import { contentIn, reading, triedExtensions } from './installed.ts';
import { withNeeds } from './with-needs.ts';

export { wrongFiles } from './wrong-files.ts';

/** The extensions that come with Glopper, each in a folder with its ID. They are read like any other. */
export const extensionsIn = (folder: string): readonly InstalledExtension[] =>
  (existsSync(folder) ? readdirSync(folder) : []).flatMap((id) => {
    const content = contentIn(join(folder, id));
    return content === undefined ? [] : [extensionIn(id, join(folder, id), content)];
  });

/**
 * Gives what there is right now on this computer, of which each project only has what it uses. `own` are the extensions
 * that come with Glopper.
 */
export function finding(home: string, own: readonly InstalledExtension[]) {
  const read = reading();
  const complete = withNeeds();
  const ours = new Set(own.map(({ folder }) => folder));
  return () => {
    const { extensions: installed, why } = triedExtensions(home, read);
    const extensions = complete(inOrder(own, installed));
    const builtIn = extensions.filter(({ folder }) => ours.has(folder));
    return {
      extensions,
      outside: outsideOn(home),
      ...broughtBy(extensions, builtIn),
      ...(why !== undefined && { whyUnknown: why }),
    };
  };
}
