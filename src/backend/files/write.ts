/** Writes several files as one: all of them, or none. */
import { existsSync, readFileSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { inTerminal, onPage, type Sentence } from '#backend/rules/sentence.ts';
import type { Flushing } from './flushed.ts';
import { staysInside } from './inside.ts';
import { sayFolder } from './places.ts';
import type { NotRead } from './shut.ts';
import { copied, placeOf, type Row, Saving, SAVING, whyCode, whyNot, whyRefused } from './saving.ts';

/** Why nothing was saved, or what was if that could not be undone. */
export class NotSaved extends Error {
  override name = 'NotSaved';
  /** Whether it stays so, however often somebody asks for the same. */
  readonly isFinal: boolean;
  /** The same for a command. */
  readonly typed: string;

  constructor(why: Sentence, options: { readonly cause?: unknown; readonly isFinal?: boolean } = {}) {
    super(onPage(why), options);
    this.typed = inTerminal(why);
    this.isFinal = options.isFinal === true;
  }
}

/** Why, when somebody else changed what is in there. */
const meanwhile = (place: string) =>
  new NotSaved(`Nothing was saved because ${place} changed at the same time. Try again`);

/** Why, when a new file would take the place of another one. */
export const alreadyThere = (place: string) =>
  new NotSaved(`${place} already exists; IDs cannot be reused, even after deletion`);

/** Why, when nobody can read a file. */
export const refusedAt = (place: string, { code }: NotRead) =>
  new NotSaved(`Nothing was saved because ${whyCode(place, code)}`);

/** Why, when nobody may look into a folder. */
export const refusedIn = (folder: string, code: string) => refusedAt(sayFolder(folder), { code });

/** What the system refuses, in words. */
function worded(root: string, error: unknown): unknown {
  const why = whyRefused(root, error);
  return why === undefined ? error : new NotSaved(`Nothing was saved because ${why}`, { cause: error });
}

/** Does something that changes a project. What the system refuses is said in words. */
export function inWords<Of>(root: string, work: () => Of): Of {
  try {
    return work();
  } catch (error) {
    throw worded(root, error);
  }
}
/** The same for something that waits for the disk. */
export function* flushingInWords<Of>(root: string, work: Flushing<Of>): Flushing<Of> {
  try {
    return yield* work;
  } catch (error) {
    throw worded(root, error);
  }
}

export interface Write {
  readonly place: string;
  readonly content: string;
  /** What is there now. None for a file that nobody has yet. */
  readonly before: Buffer | undefined;
  /** Nobody has looked whether there is one, so that shows once it is saved. */
  readonly isMade?: true;
}
/** One that only tries whether it could be saved says the same as before. */
export const isOther = ({ content, before }: Write): boolean => before?.toString() !== content;

export interface Copy {
  readonly place: string;
  readonly source: string;
  /** Of what is copied. */
  readonly sha256: string;
}

/** Whether a change has begun and not ended, because it goes on right now or a program was stopped. */
export const isUnfinished = (root: string): boolean => new Saving(root).isNoted();

/** Undoes what a program left halfway when it was stopped, unless it was finished. Says whether there was any. Only while the project is locked. */
export function settle(root: string): boolean {
  const saving = new Saving(root);
  const isBegun = saving.isBegun();
  const rows = saving.noted();
  if (!rows)
    throw new NotSaved(
      `An earlier save was interrupted and ${SAVING} is unexpected. Delete that folder and inspect your files`,
    );
  const [why] = rows.every((row) => saving.isPut(row)) ? [] : saving.undo(rows);
  if (why !== undefined) throw new NotSaved(`Could not roll back an interrupted save: ${why}`);
  saving.end();
  return isBegun;
}

function isAsBefore(root: string, { place, before }: Write): boolean {
  const file = join(root, place);
  if (!existsSync(file)) return before === undefined;
  return before?.equals(readFileSync(file)) ?? false;
}

function refuseTaken(root: string, writes: readonly Write[]): void {
  const taken = writes.find((one) => one.isMade === true && !isAsBefore(root, one));
  if (taken) throw alreadyThere(taken.place);
}

function refuseChanged(root: string, writes: readonly Write[]): void {
  const changed = writes.find((one) => !isAsBefore(root, one));
  if (changed) throw meanwhile(changed.place);
}

/** What is written, each with the file to name when that fails. */
function everything(root: string, copies: readonly Copy[], writes: readonly Write[]) {
  return [
    ...copies.map(({ place, source, sha256 }) => ({
      place,
      sha256,
      from: placeOf(root, source),
      isNew: true,
      fill: (draft: string) => {
        copied(source, draft);
      },
    })),
    ...writes.map((write) => ({
      place: write.place,
      sha256: undefined,
      from: write.place,
      isNew: write.before === undefined,
      fill: (draft: string) => {
        writeFileSync(draft, write.content);
        if (isOther(write)) return;
        const { atime, mtimeMs } = statSync(join(root, write.place));
        utimesSync(draft, atime, mtimeMs / 1000); // so that nobody has to look what is different
      },
    })),
  ];
}

/** Only while the project is locked. Once the last of these files is on the disk, it goes on to the end without a stop. */
export function* writeAll(root: string, copies: readonly Copy[], writes: readonly Write[]): Flushing<void> {
  refuseTaken(root, writes);
  refuseChanged(root, writes);
  const outside = [...copies, ...writes].find((one) => !staysInside(root, one.place));
  if (outside) throw new NotSaved(`Nothing was saved because ${outside.place} is outside the project`);
  const saving = new Saving(root);
  const rows: Row[] = [];
  const byPlace = new Map(writes.map((one) => [one.place, one]));
  let now = '';
  try {
    saving.start();
    for (const [n, { place, from, fill, isNew, sha256 }] of everything(root, copies, writes).entries()) {
      now = from;
      const row = yield* saving.prepare(n, place, fill, isNew);
      rows.push(row);
      if (sha256 !== undefined && row.sha256 !== sha256) throw meanwhile(from);
    }
    if (rows.length > 1) yield* saving.note(rows); // one file alone is there as a whole or not at all
    refuseChanged(root, writes); // the disk can have taken seconds
    for (const row of rows) {
      now = row.place;
      const write = byPlace.get(row.place) ?? { place: row.place, content: '', before: undefined };
      if (!saving.put(row, () => isAsBefore(root, write))) throw meanwhile(row.place);
    }
    // Somebody who had one of them open can still have written what was there before, when Windows let us move it
    const late = rows.find(
      (row) => saving.replaced(row)?.equals(byPlace.get(row.place)?.before ?? Buffer.of()) === false,
    );
    if (late) throw meanwhile(late.place);
  } catch (error) {
    const why = whyNot(now, error);
    const left = saving.undo(rows);
    if (left.length > 0)
      throw new NotSaved(
        `Only part of the change was saved because ${why}. The next write will roll it back automatically. Remaining: ${left.join(' and ')}`,
        { cause: error },
      );
    saving.end();
    throw error instanceof NotSaved ? error : new NotSaved(`Nothing was saved because ${why}`, { cause: error });
  }
  try {
    saving.end();
  } catch {
    // everything is in its place, and the next change clears this away
  }
}
