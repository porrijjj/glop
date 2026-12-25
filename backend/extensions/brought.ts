/** What one extension brings to the page, with everything glop has to know to use it. */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { entryId } from '#backend/files/entries.ts';
import type { InstalledExtension } from '#backend/files/extension.ts';
import type { FileType } from '#backend/files/file-type.ts';
import type { View } from '#backend/files/view.ts';
import { missingOf, missingOfView } from './missing.ts';
import { hashOf } from './source.ts';
import { codeOf } from './type-code.ts';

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

/** One for several of its files. Its version counts too, since a file can have others beside it. */
const markOfAll = (folder: string, version = '', ...files: readonly (string | undefined)[]) =>
  [version, ...files.map((file) => (file === undefined ? '' : markOf(join(folder, file))))].join('-');

const NOTHING = {};

type Brings = InstalledExtension;

export function typesIn({ id: extension, folder, version, fileTypes }: Brings, isOwn: boolean): FileType[] {
  return fileTypes.map((type) => {
    const { backend, page, style } = type;
    const own = markOfAll(folder, version, backend);
    const missing = missingOf(folder, type);
    const isThere = backend !== undefined && existsSync(join(folder, backend));
    return {
      ...type,
      id: entryId(extension, type.id, { isOwn }),
      extension,
      version: own,
      drawing: markOfAll(folder, version, page, style),
      missing,
      folder: () => folder,
      code: () => (isThere ? codeOf(join(folder, backend), own) : NOTHING),
    };
  });
}

export function viewsIn({ id: extension, folder, version, views }: Brings, isOwn: boolean): View[] {
  return views.map((view) => {
    const drawing = markOfAll(folder, version, view.page, view.style);
    const missing = missingOfView(folder, view);
    return { ...view, id: entryId(extension, view.id, { isOwn }), extension, drawing, missing, folder: () => folder };
  });
}
