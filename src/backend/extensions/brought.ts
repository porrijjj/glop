/** What extensions bring to the page, with everything Glopper has to know to use it. */
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { Drawing } from '#backend/files/drawn.ts';
import type { InstalledExtension } from '#backend/files/extension.ts';
import type { FileType } from '#backend/files/file-type.ts';
import { type Brought, iconsOf, OWN_FOR_PAGE } from '#backend/files/for-page.ts';
import { wholeId } from '#backend/rules/whole-ids.ts';
import { type Draws, isFile, missingOf, missingOfDrawn } from './missing.ts';
import { hashOf } from './source.ts';
import { codeOf } from './type-code.ts';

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

/** The views, the sections, the tabs or the kinds of properties of one, which only the page has code for. */
const drawnIn = <Of extends InstalledExtension['views' | 'sections' | 'recordTabs' | 'propertyKinds'][number]>(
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

/**
 * All there is: what Glopper brings itself, and what each extension does. Those that come with Glopper are its `own`.
 */
export function broughtBy(all: readonly Brings[], own: readonly Brings[]): Brought {
  const views = all.flatMap((one) => drawnIn(one, 'View', one.views));
  const sections = all.flatMap((one) => drawnIn(one, 'Section', one.sections));
  const recordTabs = all.flatMap((one) => drawnIn(one, 'Tab', one.recordTabs));
  const propertyKinds = all.flatMap((one) => drawnIn(one, 'Property kind', one.propertyKinds));
  const properties = all.flatMap((one) =>
    one.properties.map((property) =>
      Object.assign({}, property, { id: wholeId(one.id, property.id), extension: one.id }),
    ),
  );
  const choices = all.flatMap((one) =>
    one.choices.map((more) => Object.assign({}, more, { extension: one.id, by: one.name })),
  );
  return {
    own: own.map(({ id }) => id),
    icons: all.flatMap(iconsOf),
    types: all.flatMap((one) => typesIn(one, own.includes(one))),
    views: [...OWN_FOR_PAGE.views, ...views],
    sections: [...OWN_FOR_PAGE.sections, ...sections],
    recordTabs: [...OWN_FOR_PAGE.recordTabs, ...recordTabs],
    properties,
    choices,
    propertyKinds,
  };
}
