/** The files of the steps of a record, by their place. */
import { familyOf } from '#backend/cache/family.ts';
import type { Now } from '#backend/cache/now.ts';
import type { StoredRecord } from '#backend/cache/stored.ts';
import { StagedFiles, type StepFiles } from './staged-files.ts';
import type { File } from './facts.ts';
import type { Mentioned } from './names.ts';
import { savedStaged } from './saved.ts';

interface Wanted {
  /** From the folder of the project. */
  readonly path: string;
  /** Only in this step. */
  readonly step?: string | undefined;
}

const LISTS = ['files', 'attachments', 'live'] as const;

/** A file that a step of a record has now. */
export class StepFile {
  readonly record: StoredRecord;
  readonly step: string;
  /** From the folder of the record. */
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
    const own = savedStaged(now, record);
    if (!own) return;
    const files = new StagedFiles(now, own, mentioned.add);
    for (const [key, found] of own.steps) {
      if (step !== undefined && step !== key) continue;
      const all = files.of(key, found);
      for (const list of LISTS) for (const file of all[list]) yield new StepFile(record, key, list, file);
    }
  }

  static find(now: Now, record: StoredRecord, { path, step }: Wanted, mentioned: Mentioned): StepFile | undefined {
    return StepFile.all(now, record, step, mentioned).find(({ file }) => file.path === path);
  }

  /** The same file in the other forks, as far as they have it. */
  alike = (now: Now, mentioned: Mentioned): { record: string; file: File }[] =>
    familyOf(now.db, this.record.id).flatMap((id) => {
      const found = now.items.named(id);
      const file = found && this.#alikeIn(now, found, mentioned);
      return file ? { record: mentioned.add(id), file } : [];
    });

  get #isBeside(): boolean {
    return this.#list === 'attachments';
  }

  /**
   * The one that another record has in its place, if it is there: with the same path, or for what the step is about any of the
   * same type. What somebody still changes comes before what was handed in.
   */
  #alikeIn(now: Now, other: StoredRecord, mentioned: Mentioned): File | undefined {
    const all = [...StepFile.all(now, other, this.step, mentioned)]
      .filter((one) => one.#isBeside === this.#isBeside && one.file.type === this.file.type)
      .filter(({ file }) => file.state !== 'missing')
      .toSorted((one, two) => Number(two.#list === 'live') - Number(one.#list === 'live'));
    return (all.find(({ path }) => path === this.path) ?? (this.#isBeside ? undefined : all[0]))?.file;
  }
}
