/** What a test keeps in memory instead of in a folder, and which folders those are. */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { Readable } from 'node:stream';
import type { Mark } from '#backend/files/look.ts';
import { isIn, MADE, PROJECT } from '#backend/files/places.ts';
import type { NotRead } from '#backend/files/shut.ts';
import type { Line } from '#backend/files/turn.ts';
import type { OpenFile } from '#backend/files/open-file.ts';
import type { Row } from '#backend/storage/disk/walk.ts';
import type { Listener } from '#backend/storage/storage.ts';

export interface File {
  readonly content: Buffer;
  readonly mark: Mark;
}
/** One that somebody added to a draft. */
export interface Unsent {
  readonly name: string;
  readonly content: Buffer;
  /** Since when it is in no draft. */
  left: number;
}

const rowOf = (name: string, isFolder: boolean): Row => ({
  name,
  isFile: () => !isFolder,
  isDirectory: () => isFolder,
  isSymbolicLink: () => false,
});

/** Another one than before, also when that was in the same millisecond. */
const markOf = (content: Buffer, before?: Mark): Mark => ({
  size: content.length,
  changed: Math.max(Date.now(), (before?.changed ?? 0) + 0.001),
});

/** Whoever has it open keeps what was in it then. */
export function opened(content: Buffer, mark: Mark = markOf(content)): OpenFile {
  let isClosed = false;
  return {
    mark,
    part: (from, to) => {
      if (isClosed) throw new Error('Somebody closed this file before');
      return Readable.from([content.subarray(from, to + 1)]);
    },
    close: () => {
      isClosed = true;
      return Promise.resolve();
    },
  };
}

export class Kept {
  /** Where it would be on this computer. */
  readonly folder: string;
  readonly files = new Map<string, File>();
  /** What nobody may open, with the code for why. */
  readonly shut = new Map<string, string>();
  readonly unsent = new Map<string, Unsent>();
  /** The change of each text that somebody asked for last, by its name. */
  readonly last = new Map<string, Promise<unknown>>();
  /** Copies of large files that have no place yet, by their names. */
  readonly ready = new Map<string, Buffer>();
  readonly listeners = new Set<Listener>();
  /** How often somebody was done with a change. */
  changes = 0;
  /** Whether somebody has the project, and who has it next. */
  isTaken = false;
  next: Line | undefined;

  constructor(folder: string) {
    this.folder = folder;
  }

  #tell(place: string, isMoved: boolean): void {
    if (isIn(place, MADE)) return;
    for (const { onNews } of this.listeners) onNews(place, isMoved);
  }

  /** `changed` is for one that keeps a date. */
  put(place: string, content: Buffer, changed?: number): void {
    const before = this.files.get(place);
    const mark = markOf(content, before?.mark);
    this.files.set(place, { content, mark: { ...mark, changed: changed ?? mark.changed } });
    if (isProjectFile(place)) {
      mkdirSync(dirname(join(this.folder, place)), { recursive: true });
      writeFileSync(join(this.folder, place), content);
    }
    this.#tell(place, before === undefined);
  }

  /** A file, or a folder with all that is in it. */
  remove(place: string): void {
    for (const one of this.in(place)) {
      this.files.delete(one);
      if (isProjectFile(one)) rmSync(join(this.folder, one), { force: true });
    }
    this.#tell(place, true);
  }

  /** The file at a place, or all in a folder. */
  in(place: string): string[] {
    const inside = place === '' ? '' : `${place}/`;
    return [...this.files.keys()].filter((one) => one === place || one.startsWith(inside));
  }

  isFolder = (place: string): boolean => place === '' || (!this.files.has(place) && this.in(place).length > 0);

  read(place: string): Buffer | NotRead {
    const code = this.shut.get(place);
    if (code !== undefined) return { code };
    return this.files.get(place)?.content ?? { code: this.isFolder(place) ? 'EISDIR' : 'ENOENT' };
  }

  /** What is in a folder. The code when nobody may look into it, and none when it isn't there. */
  rows(folder: string): readonly Row[] | string | undefined {
    const code = this.shut.get(folder);
    if (code !== undefined || !this.isFolder(folder)) return code;
    const start = folder === '' ? 0 : folder.length + 1;
    const all = new Map<string, Row>();
    for (const place of this.in(folder)) {
      const [name = '', ...inside] = place.slice(start).split('/');
      all.set(name, rowOf(name, inside.length > 0));
    }
    return [...all.values()];
  }
}

/** Glopper asks this computer whether a folder has a project in it, see `around.ts`. So this one file is also there. */
const isProjectFile = (place: string) => place === PROJECT || place.endsWith(`/${PROJECT}`);

/** By their folders. */
const all = new Map<string, Kept>();
const pathOf = (path: string): string => resolve(path).replaceAll('\\', '/');

/** From here on all that is in this folder is in memory. */
export function keep(folder: string): Kept {
  const kept = new Kept(pathOf(folder));
  all.set(kept.folder, kept);
  return kept;
}
export const forget = (folder: string): boolean => all.delete(pathOf(folder));
/** Whether there is nothing in its place by now, or another one. */
export const isElsewhere = (kept: Kept): boolean => all.get(kept.folder) !== kept;

/** Which of them has something by its full path, and its place there. None for what is on the disk. */
export function keptAt(path: string): readonly [Kept, string] | undefined {
  const full = pathOf(path);
  const kept = [...all.values()].find(({ folder }) => full === folder || full.startsWith(`${folder}/`));
  return kept && [kept, full.slice(kept.folder.length + 1)];
}
