/** Finds what an extension names and doesn't have. It only looks whether each file is there, and starts nothing. */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { InstalledExtension } from '#backend/files/extension.ts';
import { OWN_FILE } from '#backend/files/run.ts';
import { addressOf, asFile, isAddress } from '#backend/rules/files.ts';
import { list } from './installed.ts';

const lostIn =
  (folder: string) =>
  (what: string, paths: readonly string[]): string[] =>
    [...new Set(paths)].filter((path) => !existsSync(join(folder, path))).map((path) => `${what}: missing ${path}`);

/** The files of one type of file. */
export const missingOf = (
  folder: string,
  { id, backend, page, style }: InstalledExtension['fileTypes'][number],
): string[] =>
  lostIn(folder)(
    `File type ${id}`,
    [backend, page, style].filter((path) => path !== undefined),
  );

/** Each in one sentence, with what names it. */
export function missingIn(
  home: string,
  { id, folder, guide, prepare, forAssets, fileTypes }: InstalledExtension,
): string[] {
  const { validations = [], tools = [] } = forAssets ?? {};
  // What a tool starts can be something that only its preparation makes
  const isReady = prepare.length === 0 || list.read(home)?.find((one) => one.id === id)?.prepared !== undefined;
  const lost = lostIn(folder);
  const listed = ({ files = [] }: (typeof validations)[number] | (typeof tools)[number]) =>
    files.map((file) => addressOf(asFile(file))).filter((path) => !isAddress(path));
  return [
    ...lost('Its guide', guide === undefined ? [] : [guide]),
    ...prepare.flatMap(({ lock }) => lost('What prepares its tools', [lock])),
    ...validations.flatMap((one) => lost(`Validation ${one.id}`, listed(one))),
    ...tools.flatMap((one) =>
      lost(`Tool ${one.id}`, [...(isReady ? one.run.filter((word) => OWN_FILE.test(word)) : []), ...listed(one)]),
    ),
    ...fileTypes.flatMap((one) => missingOf(folder, one)),
  ];
}
