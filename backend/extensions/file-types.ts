/** Finds what extensions bring for files: those that come with glop, and those that somebody installed. */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { entryId, inOrder } from '#backend/files/entries.ts';
import { type InstalledExtension, extensionIn } from '#backend/files/extension.ts';
import { type FileType, wrongWith } from '#backend/files/file-type.ts';
import { ownersOf, sayTaken, takenFrom } from './endings.ts';
import { contentIn, findExtensions } from './installed.ts';
import { missingIn, missingOf } from './missing.ts';
import { hashOf } from './source.ts';
import { codeOf } from './type-code.ts';

/** The extensions that come with glop, each in a folder with its ID. They are read like any other. */
export const extensionsIn = (folder: string): readonly InstalledExtension[] =>
  (existsSync(folder) ? readdirSync(folder) : []).flatMap((id) => {
    const content = contentIn(join(folder, id));
    return content === undefined ? [] : [extensionIn(id, join(folder, id), content)];
  });

/** What was in a file when it had this size and date. */
const seen = new Map<string, { readonly size: number; readonly changed: number; readonly mark: string }>();

/** Another one as soon as something else is in the file. Without the file it is always the same. */
function markOf(file: string): string {
  const { size = 0, mtimeMs: changed = 0 } = statSync(file, { throwIfNoEntry: false }) ?? {};
  const before = seen.get(file);
  if (before?.size === size && before.changed === changed) return before.mark;
  const mark = changed === 0 ? '' : hashOf(readFileSync(file)).slice(0, 16);
  seen.set(file, { size, changed, mark });
  return mark;
}

const NOTHING = {};

/** Its version counts too, since a file can have others beside it. */
function typesIn({ id: extension, folder, version = '', fileTypes }: InstalledExtension, isOwn: boolean): FileType[] {
  const markOfAll = (...files: readonly (string | undefined)[]) =>
    [version, ...files.map((file) => (file === undefined ? '' : markOf(join(folder, file))))].join('-');
  return fileTypes.map((type) => {
    const { backend, page, style } = type;
    const own = markOfAll(backend);
    const missing = missingOf(folder, type);
    const isThere = backend !== undefined && existsSync(join(folder, backend));
    return {
      ...type,
      id: entryId(extension, type.id, { isOwn }),
      extension,
      version: own,
      drawing: markOfAll(page, style),
      missing,
      folder: () => folder,
      code: () => (isThere ? codeOf(join(folder, backend), own) : NOTHING),
    };
  });
}

/** Gives what there is right now on this computer, of which each project only has what it uses. `own` are the extensions that come with glop. */
export function finding(home: string, own: readonly InstalledExtension[]) {
  const find = findExtensions(home);
  return () => {
    const extensions = find();
    const types = inOrder(own, extensions).flatMap((one) => typesIn(one, own.includes(one)));
    return { extensions, types };
  };
}

/** What is wrong with the files of each extension, by its ID and one sentence each. This runs the code of their file types. */
export function wrongFiles(home: string, own: readonly InstalledExtension[]): ReadonlyMap<string, readonly string[]> {
  const all = inOrder(own, findExtensions(home)());
  const owners = ownersOf(all);
  return new Map(
    all.map((extension) => {
      const types = typesIn(extension, own.includes(extension)).flatMap(wrongWith);
      const taken = takenFrom(extension, owners).map(sayTaken);
      return [extension.id, [...new Set([...missingIn(home, extension), ...types, ...taken])]];
    }),
  );
}
