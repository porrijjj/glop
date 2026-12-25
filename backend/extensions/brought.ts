/** What extensions bring to the page, with everything glop has to know to use it. */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { Drawing } from '#backend/files/drawn.ts';
import { entryId } from '#backend/files/entries.ts';
import type { InstalledExtension } from '#backend/files/extension.ts';
import type { FileType } from '#backend/files/file-type.ts';
import { type Brought, OWN_FOR_PAGE } from '#backend/files/for-page.ts';
import { type Draws, missingOf, missingOfDrawn } from './missing.ts';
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

/** The views, the sections or the kinds of properties of one, which only the page has code for. */
const drawnIn = <Of extends InstalledExtension['views' | 'sections' | 'propertyKinds'][number]>(
  { id: extension, folder, version }: Brings,
  { what, all, isOwn }: { what: Draws; all: readonly Of[]; isOwn: boolean },
): (Of & Drawing)[] =>
  all.map((one) =>
    Object.assign({}, one, {
      id: entryId(extension, one.id, { isOwn }),
      extension,
      drawing: markOfAll(folder, version, one.page, one.style),
      missing: missingOfDrawn(folder, what, one),
      folder: () => folder,
    }),
  );

/** All there is: what glop brings itself, and what each extension does. Those that come with glop are its `own`. */
export function broughtBy(all: readonly Brings[], own: readonly Brings[]): Brought {
  const isOwn = (one: Brings) => own.includes(one);
  const views = all.flatMap((one) => drawnIn(one, { what: 'View', all: one.views, isOwn: isOwn(one) }));
  const sections = all.flatMap((one) => drawnIn(one, { what: 'Section', all: one.sections, isOwn: isOwn(one) }));
  const propertyKinds = all.flatMap((one) =>
    drawnIn(one, { what: 'Property kind', all: one.propertyKinds, isOwn: isOwn(one) }),
  );
  const properties = all.flatMap((one) =>
    one.properties.map((property) =>
      Object.assign({}, property, {
        id: entryId(one.id, property.id, { isOwn: isOwn(one) }),
        extension: one.id,
      }),
    ),
  );
  return {
    types: all.flatMap((one) => typesIn(one, isOwn(one))),
    views: [...OWN_FOR_PAGE.views, ...views],
    sections: [...OWN_FOR_PAGE.sections, ...sections],
    properties,
    propertyKinds,
  };
}
