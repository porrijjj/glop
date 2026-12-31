/** The same for `sample-files.ts`. Every new project is in memory, and only what a cache or an extension needs is in its folder. */
import * as disk from '#backend/files/sample-on-disk.ts';
import { Gathering, type Files, type Whole } from '#backend/files/look.ts';
import { forget, keep, type Kept, keptAt } from './kept.ts';
import { Memory } from './memory.ts';
import { sha256Of } from './turns.ts';

export const isInMemory: boolean = true;
export { storageOf as storageAt } from './storage-of.ts';

export function newProject(): string {
  const folder = disk.newProject();
  keep(folder);
  return folder;
}

export function isThere(file: string): boolean {
  const [kept, place = ''] = keptAt(file) ?? [];
  return kept ? kept.files.has(place) || kept.isFolder(place) : disk.isThere(file);
}

export function contentOf(file: string): Buffer {
  const [kept, place = ''] = keptAt(file) ?? [];
  if (!kept) return disk.contentOf(file);
  const content = kept.read(place);
  if ('code' in content) throw new Error(`${content.code}: ${file}`);
  return content;
}
export const fingerprint = (file: string): string => sha256Of(contentOf(file));

export function namesIn(folder: string): string[] {
  const [kept, place = ''] = keptAt(folder) ?? [];
  if (!kept) return disk.namesIn(folder);
  const rows = kept.rows(place);
  return typeof rows === 'object' ? rows.map(({ name }) => name) : [];
}

export function write(file: string, content: string | Buffer): void {
  const [kept, place = ''] = keptAt(file) ?? [];
  if (kept) kept.put(place, Buffer.from(content));
  else disk.write(file, content);
}

export function writeDated(file: string, content: string, date: Date): void {
  const [kept, place = ''] = keptAt(file) ?? [];
  if (kept) kept.put(place, Buffer.from(content), date.getTime());
  else disk.writeDated(file, content, date);
}

export function remove(place: string): void {
  const [kept, inside = ''] = keptAt(place) ?? [];
  if (kept && inside !== '') {
    kept.remove(inside);
    return;
  }
  forget(place);
  disk.remove(place);
}

function putAll(from: Kept, folder: string, to: string): void {
  for (const place of from.in(folder)) {
    const file = from.files.get(place);
    if (file) write(to + place.slice(folder.length), file.content);
  }
}

export function moveAll(from: string, to: string): void {
  const [kept, place = ''] = keptAt(from) ?? [];
  if (kept && place !== '') {
    putAll(kept, place, to);
    kept.remove(place);
    return;
  }
  disk.moveAll(from, to);
  if (!kept) return;
  forget(from);
  keep(to);
  putAll(kept, '', `${to}/`);
}

export function copyAll(from: string, to: string): void {
  const [kept, place = ''] = keptAt(from) ?? [];
  if (kept) putAll(kept, place, place === '' ? `${to}/` : to);
  else disk.copyAll(from, to);
}

export function allIn(root: string): ReturnType<typeof disk.allIn> {
  const [kept] = keptAt(root) ?? [];
  if (!kept) return disk.allIn(root);
  return new Map(Array.from(kept.files, ([place, { mark }]) => [place, { id: true, says: String(mark.changed) }]));
}

export function lookAtOnce(root: string, from?: readonly string[]): Whole {
  const [kept] = keptAt(root) ?? [];
  if (!kept) return disk.lookAtOnce(root, from);
  const all = new Gathering();
  all.add(new Memory(kept).list(from));
  return all.whole;
}

export const textsIn = (root: string): Pick<Files, 'text'> => ({
  text: (place) => contentOf(`${root}/${place}`).toString(),
});
