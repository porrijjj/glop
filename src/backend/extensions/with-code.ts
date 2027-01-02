/** What an extension brings with code of its own for the page, with a mark of its files that changes when they do. */
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { Drawing } from '#backend/files/drawn.ts';
import type { InstalledExtension } from '#backend/files/extension.ts';
import type { FileType } from '#backend/files/file-type.ts';
import type { LinkType } from '#backend/files/link-type.ts';
import { wholeId } from '#backend/rules/whole-ids.ts';
import { type Drawn, type Draws, isFile, missingOf, missingOfDrawn, missingOfLink } from './missing.ts';
import { hashOf } from '#backend/rules/hash.ts';
import { codeOf, linkCodeOf } from './type-code.ts';

/** What was in a file when it had this size and date. */
const seen = new Map<string, { readonly size: number; readonly changed: number; readonly mark: string }>();

/**
 * Another one as soon as something else is in the file. One that nobody can read now, or that is no file, has the same as one
 * that isn't there: every project asks for the marks of all extensions, so none of them may stop it.
 */
function markOf(file: string): string {
  try {
    const { size, mtimeMs: changed } = statSync(file);
    const before = seen.get(file);
    if (before?.size === size && before.changed === changed) return before.mark;
    const mark = hashOf(readFileSync(file)).slice(0, 16);
    seen.set(file, { size, changed, mark });
    return mark;
  } catch {
    return '';
  }
}

/** One for several of its files. Its version counts too, since a file can have others beside it. */
const markOfAll = (folder: string, version = '', ...files: readonly (string | undefined)[]) =>
  [version, ...files.map((file) => (file === undefined ? '' : markOf(join(folder, file))))].join('-');

const NOTHING = {};

type Brings = InstalledExtension;

/**
 * Two extensions can use one ID for different things, so it names both. Only a type of file that comes with Glopper has
 * a name of its own, such as `image`.
 */
export function typesIn({ id: extension, folder, version, fileTypes }: Brings, isOwn: boolean): FileType[] {
  return fileTypes.map((type) => {
    const { backend, page, style } = type;
    const own = markOfAll(folder, version, backend);
    const missing = missingOf(folder, type);
    const isThere = backend !== undefined && isFile(join(folder, backend));
    return {
      ...type,
      id: isOwn ? type.id : wholeId(extension, type.id),
      extension,
      version: own,
      drawing: markOfAll(folder, version, page, style),
      missing,
      folder: () => folder,
      code: () => (isThere ? codeOf(join(folder, backend), own) : NOTHING),
    };
  });
}

/** The same for its types of links. */
export const linkTypesIn = ({ id: extension, folder, version, linkTypes }: Brings): LinkType[] =>
  linkTypes.map((type) => {
    const file = join(folder, type.backend);
    return {
      ...type,
      id: wholeId(extension, type.id),
      extension,
      missing: missingOfLink(folder, type),
      code: () => (isFile(file) ? linkCodeOf(file, markOfAll(folder, version, type.backend)) : NOTHING),
    };
  });

/** Each that has the viewer of another one gets the code of that, which also measures it unless it does so itself. */
export const withViewers = (all: readonly FileType[]): FileType[] =>
  all.map((type) => {
    const from = type.viewer === undefined ? undefined : all.find(({ id }) => id === type.viewer);
    if (!from) return type;
    return {
      ...type,
      draws: from,
      missing: [...type.missing, ...from.missing],
      ...(type.backend === undefined && { version: from.version, code: from.code }),
    };
  });

/** The views, the sections, the tabs or the kinds of properties of one, which only the page has code for. */
export const drawnIn = <Of extends Drawn>(
  { id: extension, folder, version }: Brings,
  what: Draws,
  all: readonly Of[],
): (Of & Drawing)[] =>
  all.map((one) =>
    Object.assign({}, one, {
      id: wholeId(extension, one.id),
      extension,
      drawing: markOfAll(folder, version, one.page, one.style),
      missing: missingOfDrawn(folder, what, one),
      folder: () => folder,
    }),
  );
