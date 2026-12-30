/**
 * How somebody takes in what a storage says.
 *
 * A storage can take a while for each answer, and nobody can wait for it while the cache is being changed. So everything is
 * asked first, and taken in after that. Meanwhile anybody else can have taken in something newer, also for the same files. So
 * each file counts only while the cache still knows the same of it as before somebody asked. What others did elsewhere stays,
 * and never makes anybody begin again.
 */
import { isRead } from '#backend/files/places.ts';
import type { Storage } from '#backend/storage/storage.ts';
import type { Contents } from './contents.ts';
import type { Database, Steps } from './database.ts';
import type { Fetched } from './fetched.ts';
import type { Installed } from './from.ts';
import { NotFetched } from './not-fetched.ts';

/** When whoever wants something of the cache can have it. Nothing else happens there meanwhile. */
export interface How {
  readonly ask: <Of>(work: () => Of) => Promise<Of>;
  /** The same for what changes it. It begins again after large files had to be read first. */
  readonly change: <Of>(steps: (contents: Contents) => Steps<Of>) => Promise<Of>;
}

/** A project and what there is of it. */
export interface Taking {
  readonly db: Database;
  readonly root: string;
  readonly installed: Installed;
  readonly storage: Storage;
}

/** Whoever takes in what was asked. */
export interface Around extends Taking {
  readonly contents: Contents;
  readonly fetched: Fetched;
}

/** Files whose text nobody has needed yet. */
const neverRead = (db: Database): string[] =>
  db.all<[string]>('select place from texts where text is null').flat().filter(isRead);

/** Changes the cache once these files are read, and whatever else turns out to be needed. */
export async function onceRead<Of>(
  { db, how }: { readonly db: Database; readonly how: How },
  { fetched, needed }: { readonly fetched: Fetched; readonly needed: readonly string[] },
  steps: (contents: Contents) => Steps<Of>,
): Promise<Of> {
  await fetched.read(needed);
  while (true)
    try {
      return await how.change(steps);
    } catch (error) {
      if (!(error instanceof NotFetched)) throw error;
      await fetched.read([error.place]);
      await fetched.read(await how.ask(() => neverRead(db)));
      await fetched.read(needed); // some can be forgotten by now
    }
}
