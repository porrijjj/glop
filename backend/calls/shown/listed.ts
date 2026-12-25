/** Finds a file by its place where a record lists it. */
import { listedIn, placesOf } from '#backend/cache/made/shown.ts';
import type { Now } from '#backend/cache/now.ts';
import type { StoredRecord } from '#backend/cache/stored.ts';
import { asFile } from '#backend/rules/files.ts';
import type { ListedFile } from '#backend/rules/shapes.ts';
import { AssetFiles, type StepFiles } from './asset-files.ts';
import type { File } from './facts.ts';
import { Files } from './files.ts';
import type { Mentioned } from './names.ts';
import { savedAsset, savedRecord } from './saved.ts';

interface Wanted {
  /** From the folder of the project. */
  readonly path: string;
  /** Only in this step. */
  readonly step?: string | undefined;
}

const LISTS = ['files', 'attachments', 'live'] as const;

/** A file that a step of an asset has now. */
export class StepFile {
  readonly record: StoredRecord;
  readonly step: string;
  /** From the folder of the asset. */
  readonly path: string;
  readonly file: File;
  readonly #list: keyof StepFiles;

  private constructor(record: StoredRecord, step: string, list: keyof StepFiles, file: File) {
    this.record = record;
    this.step = step;
    this.#list = list;
    this.file = file;
    const inside = `${record.row.folder ?? ''}/`;
    this.path = file.path.startsWith(inside) ? file.path.slice(inside.length) : file.path;
  }

  /** Those of one step, or of all. */
  static *all(
    now: Now,
    record: StoredRecord,
    step: string | undefined,
    mentioned: Mentioned,
  ): Generator<StepFile, undefined> {
    const own = savedAsset(now, record);
    if (!own) return;
    const files = new AssetFiles(now, own, mentioned.add);
    for (const [key, found] of own.steps) {
      if (step !== undefined && step !== key) continue;
      const all = files.of(key, found);
      for (const list of LISTS) for (const file of all[list]) yield new StepFile(record, key, list, file);
    }
  }

  static find(now: Now, record: StoredRecord, { path, step }: Wanted, mentioned: Mentioned): StepFile | undefined {
    return StepFile.all(now, record, step, mentioned).find(({ file }) => file.path === path);
  }

  /** The one that another asset has in its place, if it is there. */
  alikeIn(now: Now, other: StoredRecord, mentioned: Mentioned): File | undefined {
    const [path = ''] = placesOf(other.row.folder ?? '', [this.path]);
    const own = StepFile.find(now, other, { path, step: this.step }, mentioned);
    return own && own.#list === this.#list && own.file.state !== 'missing' ? own.file : undefined;
  }
}

/** Any other file that a record or its history lists, such as one with a comment. */
export function listedFile(now: Now, record: StoredRecord, path: string): File {
  const { folder = '' } = record.row;
  const saved = savedRecord(now, record);
  const listed = saved ? listedIn(saved.events, 'files' in saved.text ? saved.text.files : []) : [];
  const files = new Files(now, folder, listed);
  const isIt = (one: ListedFile) => placesOf(folder, [one])[0] === path;
  // The last one says what is known about it now
  return files.show(listed.findLast(isIt) ?? { path: folder === '' ? path : path.slice(folder.length + 1) });
}

/** Those of a task itself. Those of an asset belong to its steps. */
export function ownFiles(now: Now, found: StoredRecord): File[] {
  const saved = savedRecord(now, found);
  const listed = saved && 'files' in saved.text ? saved.text.files.map(asFile) : [];
  const files = new Files(now, found.row.folder, listed);
  return listed.map((file) => files.show(file));
}
