/** Puts the files of a ZIP into a new folder. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { EXTENSION } from '#backend/files/extension.ts';
import { NotSaved } from '#backend/files/write.ts';
import { filesIn, type Packed } from './zip.ts';

/** What a Mac adds to a ZIP beside the files. */
const OF_MAC = '__MACOSX/';

/** The files of an extension. A repo comes with one folder around everything, which is left out. */
export function extensionFiles(zip: Buffer, from: string): readonly Packed[] {
  const files = filesIn(zip).filter(({ path }) => !path.startsWith(OF_MAC));
  if (files.some(({ path }) => path === EXTENSION)) return files;
  const [around = ''] = files[0]?.path.split('/') ?? [];
  const start = `${around}/`;
  if (!files.every(({ path }) => path.startsWith(start)) || !files.some(({ path }) => path === start + EXTENSION))
    throw new NotSaved(`No extension found in ${from}: missing ${EXTENSION}`, { isFinal: true });
  return files.map((one) => ({ path: one.path.slice(start.length), isProgram: one.isProgram, read: one.read }));
}

/** `folder` must not be there yet. Two names that some system can't tell apart are refused. */
export function unpack(files: readonly Packed[], folder: string): void {
  const names = new Set(files.map(({ path }) => path.toLowerCase().normalize()));
  if (names.size < files.length)
    throw new NotSaved('Two files in this ZIP collide on case-insensitive file systems', { isFinal: true });
  mkdirSync(dirname(folder), { recursive: true });
  mkdirSync(folder);
  for (const { path, isProgram, read } of files) {
    const file = join(folder, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, read(), { flag: 'wx', mode: isProgram ? 0o755 : 0o644 });
  }
}
