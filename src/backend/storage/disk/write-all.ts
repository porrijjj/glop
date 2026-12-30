/** Writes several files as one: all of them, or none. */
import { existsSync, readFileSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { staysInside } from '#backend/files/inside.ts';
import { placeOf, whyNot } from '#backend/files/why-not.ts';
import { alreadyThere, type Copy, isOther, NotSaved, type Write } from '#backend/files/write.ts';
import { copied, foldersOf, type Row, Saving, SAVING } from './saving.ts';

/** Why, when somebody else changed what is in there. */
const meanwhile = (place: string) =>
  new NotSaved(`Nothing was saved because ${place} changed at the same time. Try again`);

/** Whether a change has begun and not ended, because it goes on right now or a program was stopped. */
export const isUnfinished = (root: string): boolean => new Saving(root).isNoted();

/**
 * Undoes what a program left halfway when it was stopped, unless it was finished. Says whether there was any. Only while the
 * project is locked.
 */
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

/** Refuses to make a folder where a file is, and names that file. */
function refuseBlocked(root: string, place: string): void {
  const folder = foldersOf(place).find((one) => existsSync(join(root, one)));
  if (folder !== undefined && !statSync(join(root, folder)).isDirectory())
    throw new NotSaved(`Nothing was saved because ${folder} is a file, not a folder`);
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

/**
 * Only while the project is locked. Everything else goes on while it waits for the disk. Once the last of these files is on
 * the disk, it goes on to the end without a stop, so nothing here ever sees half of a change.
 */
export async function writeAll(root: string, copies: readonly Copy[], writes: readonly Write[]): Promise<void> {
  refuseTaken(root, writes);
  refuseChanged(root, writes);
  const outside = [...copies, ...writes].find((one) => !staysInside(root, one.place));
  if (outside) throw new NotSaved(`Nothing was saved because ${outside.place} is outside the project`);
  for (const { place } of [...copies, ...writes]) refuseBlocked(root, place);
  const saving = new Saving(root);
  const rows: Row[] = [];
  const byPlace = new Map(writes.map((one) => [one.place, one]));
  let now = '';
  try {
    saving.start();
    for (const [n, { place, from, fill, isNew, sha256 }] of everything(root, copies, writes).entries()) {
      now = from;
      const row = await saving.prepare(n, place, fill, isNew);
      rows.push(row);
      if (sha256 !== undefined && row.sha256 !== sha256) throw meanwhile(from);
    }
    if (rows.length > 1) await saving.note(rows); // one file alone is there as a whole or not at all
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
