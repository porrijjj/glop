/** The extensions on this computer, for every project on it. */
import { readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { AtHome } from '#backend/files/at-home.ts';
import { EXTENSION, extensionIn, type InstalledExtension } from '#backend/files/extension.ts';
import { parsed } from '#backend/files/json.ts';
import { word } from '#backend/files/pieces.ts';
import { NotSaved } from '#backend/files/write.ts';

/** One that somebody works on is used from their own folder, so what they change there counts at once. */
const known = z.strictObject({ id: word, folder: z.string().min(1) });
const list = new AtHome('extensions.json', z.array(known));

const isGone = (error: unknown) =>
  error instanceof Error && 'code' in error && ['ENOENT', 'ENOTDIR'].includes(String(error.code));

/** What the file in a folder says. None when there is no such file. */
function contentIn(folder: string): string | undefined {
  try {
    return readFileSync(join(folder, EXTENSION), 'utf8');
  } catch (error) {
    if (isGone(error)) return undefined;
    throw error;
  }
}

const missing = (id: string, folder: string): InstalledExtension => ({
  id,
  folder,
  name: id,
  version: undefined,
  area: undefined,
  why: `The extension ${id} is not in ${folder} any more. Install it again`,
  problems: [],
});

/** Gives what is installed right now. It reads a file again only when that says something else than before. */
export function findExtensions(home: string): () => readonly InstalledExtension[] {
  const read = new Map<string, { readonly content: string; readonly extension: InstalledExtension }>();
  return () =>
    (list.read(home) ?? []).map(({ id, folder }) => {
      const content = contentIn(folder);
      if (content === undefined) return missing(id, folder);
      const before = read.get(id);
      if (before?.content === content && before.extension.folder === folder) return before.extension;
      const extension = extensionIn(id, folder, content);
      read.set(id, { content, extension });
      return extension;
    });
}

/** The extension in a folder, by the ID it gives itself. */
function extensionAt(folder: string): InstalledExtension {
  const content = contentIn(folder);
  if (content === undefined) throw new NotSaved(`There is no extension in ${folder}, since it has no ${EXTENSION}`);
  const { data } = z.looseObject({ id: word }).safeParse(parsed(content));
  if (!data) throw new NotSaved(`${join(folder, EXTENSION)} has no id that glop can use`);
  return extensionIn(data.id, folder, content);
}

/** From now on it is used from this folder. Refuses one that nobody could use, and then the one before stays. */
export function installFrom(home: string, folder: string): InstalledExtension {
  const extension = extensionAt(realpathSync.native(folder)); // however somebody wrote it
  const { id, why } = extension;
  if (why !== undefined) throw new NotSaved(why);
  list.change(home, (all = []) => [...all.filter((one) => one.id !== id), { id, folder: extension.folder }]);
  return extension;
}

/** Gives whether it was there. A folder that somebody works in stays as it is. */
export function uninstall(home: string, id: string): boolean {
  if (!(list.read(home) ?? []).some((one) => one.id === id)) return false;
  list.change(home, (all = []) => all.filter((one) => one.id !== id));
  return true;
}
