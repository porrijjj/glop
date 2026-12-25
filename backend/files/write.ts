/** Writes several files as one: all of them, or none. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fingerprint } from './ids.ts';
import { copied, placeOf, type Row, Saving, whyNot, whyRefused, writtenOut } from './saving.ts';

/** Why nothing was saved, or what was if that could not be undone. */
export class NotSaved extends Error {
  override name = 'NotSaved';
}

/** Does something that changes a project. What the system refuses is said in words. */
export function inWords<Of>(root: string, work: () => Of): Of {
  try {
    return work();
  } catch (error) {
    const why = whyRefused(root, error);
    throw why === undefined ? error : new NotSaved(`Nothing was saved, because ${why}`, { cause: error });
  }
}

export interface Write {
  readonly place: string;
  readonly content: string;
  /** What is there now. None for a file that nobody has yet. */
  readonly before: Buffer | undefined;
}
export interface Copy {
  readonly place: string;
  readonly source: string;
  /** Of what is copied. */
  readonly sha256: string;
}

/** Undoes what a program left halfway when it was stopped, unless it was finished. Says whether there was any. Only while the project is locked. */
export function settle(root: string): boolean {
  const saving = new Saving(root);
  const rows = saving.noted();
  const [why] = rows.every((row) => saving.isPut(row)) ? [] : saving.undo(rows);
  if (why !== undefined) throw new NotSaved(`A change that stopped halfway has to be undone first, but ${why}`);
  saving.end();
  return rows.length > 0;
}

function isAsBefore(root: string, { place, before }: Write): boolean {
  const file = join(root, place);
  if (!existsSync(file)) return before === undefined;
  return before?.equals(readFileSync(file)) ?? false;
}

/** What is written, each with the file to name when that fails. */
function everything(root: string, copies: readonly Copy[], writes: readonly Write[]) {
  return [
    ...copies.map(({ place, source }) => ({
      place,
      from: placeOf(root, source),
      isNew: true,
      fill: (draft: string) => {
        copied(source, draft);
      },
    })),
    ...writes.map(({ place, content, before }) => ({
      place,
      from: place,
      isNew: before === undefined,
      fill: (draft: string) => {
        writtenOut(draft, content);
      },
    })),
  ];
}

/** Only while the project is locked. */
export function writeAll(root: string, copies: readonly Copy[], writes: readonly Write[]): void {
  const [changed] = [
    ...writes.filter((one) => !isAsBefore(root, one)).map(({ place }) => place),
    ...copies.filter(({ source, sha256 }) => fingerprint(source) !== sha256).map(({ source }) => placeOf(root, source)),
  ];
  if (changed !== undefined)
    throw new NotSaved(`Nothing was saved, because ${changed} changed at the same time. Try again`);
  const saving = new Saving(root);
  const rows: Row[] = [];
  let now = '';
  try {
    saving.start();
    for (const [n, { place, from, fill, isNew }] of everything(root, copies, writes).entries()) {
      now = from;
      rows.push(saving.prepare(n, place, fill, isNew));
    }
    saving.note(rows);
    for (const row of rows) {
      now = row.place;
      saving.put(row);
    }
  } catch (error) {
    const why = whyNot(now, error);
    const left = saving.undo(rows);
    if (left.length > 0)
      throw new NotSaved(
        `Only a part was saved, because ${why}. The next change undoes it first. Until then ${left.join(' and ')}`,
        { cause: error },
      );
    saving.end();
    throw new NotSaved(`Nothing was saved, because ${why}`, { cause: error });
  }
  try {
    saving.end();
  } catch {
    // everything is in its place, and the next change clears this away
  }
}
