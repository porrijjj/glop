/** What a cache knows about itself: its version, and what changed with each one. */
import { randomUUID } from 'node:crypto';
import type { Look } from '#backend/files/look.ts';
import { type Database, type Steps, unpacked } from './database.ts';

/** How many versions back somebody can still learn what changed. */
const REMEMBERED = 100;

type Note = 'made' | 'version' | 'installed' | 'shared' | 'notices' | 'shut' | 'between' | 'wrong-types' | 'calculated';

export const note = (db: Database, name: Note): string | undefined =>
  db.all<[string]>('select value from notes where name = ?', name)[0]?.[0];

export const setNote = (db: Database, name: Note, value: string): void => {
  db.run('insert or replace into notes values (?, ?)', name, value);
};

/** What nobody could look into when the project was taken in, with the code the system gave. */
export const shutIn = (db: Database): Look['shut'] => new Map(unpacked<[string, string][]>(note(db, 'shut') ?? '[]'));

/** A text that is another one after each change. No two caches ever say the same. */
export const versionOf = (db: Database): string => `${note(db, 'made') ?? ''}.${note(db, 'version') ?? '0'}`;

/** Whether this is the same cache and has everything that was in it at that version. */
export function isSince(db: Database, before: string): boolean {
  const [made, version] = before.split('.');
  return made === note(db, 'made') && Number(version) <= Number(note(db, 'version'));
}

/** Whether nobody has taken in anything yet. */
export const isEmpty = (db: Database): boolean => note(db, 'version') === undefined;

/** The items that are others now than in an earlier version, or gone. None when nobody knows any more, since so much happened. */
export function changedSince(db: Database, before: string): number[] | undefined {
  const [made, version] = before.split('.');
  const now = Number(note(db, 'version'));
  if (made !== note(db, 'made') || Number(version) < now - REMEMBERED) return undefined;
  return db.all<[number]>('select distinct n from changes where version > ?', Number(version)).map(([item]) => item);
}

/** Gives its number. */
export function newVersion(db: Database): number {
  if (note(db, 'made') === undefined) setNote(db, 'made', randomUUID().slice(0, 8));
  const version = Number(note(db, 'version') ?? 0) + 1;
  setNote(db, 'version', String(version));
  db.run('delete from changes where version <= ?', version - REMEMBERED);
  return version;
}

/** The same where `changed` are the items that are others now, or gone. */
export function* newVersionOf(db: Database, changed: ReadonlySet<number>): Steps<void> {
  const version = newVersion(db);
  for (const item of changed) {
    db.run('insert into changes values (?, ?)', version, item);
    yield;
  }
}
