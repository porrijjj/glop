/** Finds what an extension names and doesn't have. It only looks whether each file is there, and starts nothing. */
import { existsSync } from 'node:fs';
import { join, posix } from 'node:path';
import type { InstalledExtension } from '#backend/files/extension.ts';
import { OWN_FILE } from '#backend/files/run.ts';
import { addressOf, asFile, isAddress } from '#backend/rules/files.ts';
import { list } from './installed.ts';

/** Whether it has a file or a folder. */
type Has = (path: string) => boolean;

const onDisk =
  (folder: string): Has =>
  (path) =>
    existsSync(join(folder, path));

const lostWith =
  (has: Has) =>
  (what: string, paths: readonly string[]): string[] =>
    [...new Set(paths)].filter((path) => !has(path)).map((path) => `${what}: missing ${path}`);

type FileType = InstalledExtension['fileTypes'][number];
type Drawn = InstalledExtension['views' | 'sections' | 'propertyKinds'][number];
/** What it calls whatever draws something other than a file. */
export type Draws = 'View' | 'Section' | 'Property kind';

const lostOf = (has: Has, what: string, all: readonly (string | undefined)[]): string[] =>
  lostWith(has)(
    what,
    all.filter((path) => path !== undefined),
  );
const lostOfType = (has: Has, { id, backend, page, style }: FileType) =>
  lostOf(has, `File type ${id}`, [backend, page, style]);
const lostOfDrawn = (has: Has, what: Draws, { id, page, style }: Drawn) => lostOf(has, `${what} ${id}`, [page, style]);

/** The files of one type of file, and those of a view, a section or a kind of property. */
export const missingOf = (folder: string, type: FileType): string[] => lostOfType(onDisk(folder), type);
export const missingOfDrawn = (folder: string, what: Draws, one: Drawn): string[] =>
  lostOfDrawn(onDisk(folder), what, one);

/**
 * Each in one sentence, with what names it. What a tool starts can be something that only its preparation makes, so that
 * counts once it `isReady`.
 */
function allLost(
  has: Has,
  isReady: boolean,
  { guide, prepare, forAssets, fileTypes, views, sections, propertyKinds }: InstalledExtension,
): string[] {
  const { validations = [], tools = [] } = forAssets ?? {};
  const lost = lostWith(has);
  const listed = ({ files = [] }: (typeof validations)[number] | (typeof tools)[number]) =>
    files.map((file) => addressOf(asFile(file))).filter((path) => !isAddress(path));
  return [
    ...lost('Its guide', guide === undefined ? [] : [guide]),
    ...prepare.flatMap(({ lock }) => lost('What prepares its tools', [lock])),
    ...validations.flatMap((one) => lost(`Validation ${one.id}`, listed(one))),
    ...tools.flatMap((one) =>
      lost(`Tool ${one.id}`, [...(isReady ? one.run.filter((word) => OWN_FILE.test(word)) : []), ...listed(one)]),
    ),
    ...fileTypes.flatMap((one) => lostOfType(has, one)),
    ...views.flatMap((one) => lostOfDrawn(has, 'View', one)),
    ...sections.flatMap((one) => lostOfDrawn(has, 'Section', one)),
    ...propertyKinds.flatMap((one) => lostOfDrawn(has, 'Property kind', one)),
  ];
}

/** Those of one on this computer. */
export const missingIn = (home: string, extension: InstalledExtension): string[] =>
  allLost(
    onDisk(extension.folder),
    extension.prepare.length === 0 || list.read(home)?.find(({ id }) => id === extension.id)?.prepared !== undefined,
    extension,
  );

/** The same for one that is only a ZIP yet, with the files at these paths. */
export function missingAmong(paths: readonly string[], extension: InstalledExtension): string[] {
  const all = new Set(paths.flatMap((path) => path.split('/').map((_, n, names) => names.slice(0, n + 1).join('/'))));
  const has = (path: string) => all.has(posix.normalize(path).replace(/\/$/u, ''));
  return allLost(has, extension.prepare.length === 0, extension);
}
