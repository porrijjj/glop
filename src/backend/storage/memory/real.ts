/** Files of this computer for what is in memory, since a tool can only open one of those. */
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { codeOf, type NotRead } from '#backend/files/shut.ts';
import { placeOf } from '#backend/files/why-not.ts';
import type { Kept } from './kept.ts';

const folders = new WeakMap<Kept, string>();

/** The full path of a copy. All of one project lie to each other as they do there. */
export function realOf(kept: Kept, place: string, content: Buffer): string {
  const folder = folders.get(kept) ?? mkdtempSync(join(tmpdir(), 'real-'));
  folders.set(kept, folder);
  const file = join(folder, place);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
  return file;
}

/** What is in a file of the project, or in another one of this computer by its full path. */
export function contentAt(kept: Kept, source: string): Buffer | NotRead {
  const place = placeOf(kept.folder, resolve(kept.folder, source));
  if (!isAbsolute(source) || kept.files.has(place)) return kept.read(place);
  try {
    return readFileSync(source);
  } catch (error) {
    return { code: codeOf(error) };
  }
}
