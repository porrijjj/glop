/**
 * The files that records list, which people and tools change without telling Glopper. Each is only read again when it
 * changed.
 */
import { isDeepStrictEqual } from 'node:util';
import { Folders, placeOfExtension } from '#backend/files/folders.ts';
import type { Mark } from '#backend/files/look.ts';
import type { Found } from '#backend/rules/disk.ts';
import { isAddress } from '#backend/rules/files.ts';
import { Invalid } from '#backend/rules/invalid.ts';
import { Contents } from './contents.ts';
import { type Database, type Steps, unpacked } from './database.ts';
import type { Installed } from './from.ts';

/** A file as it was last seen. It has no mark when it isn't there, and nothing found while nobody asked what is in it. */
interface Seen {
  readonly mark: Mark | undefined;
  readonly found?: Found;
}

/** The mark of a file that nobody can open right now. None is like this, so the next look tries again. */
const UNKNOWN: Mark = { size: -1, changed: 0 };

/** Nobody looks at what is behind a link. */
const ELSEWHERE: Seen = { mark: undefined };

const notOpen = (place: string, code: string) =>
  new Invalid([`Could not open ${place} (${code}). Close it in other programs and try again`]);

export const isSame = (a: Mark | undefined, b: Mark | undefined): boolean =>
  a?.size === b?.size && a?.changed === b?.changed;

/** A file with the size and date it had, which are none when it wasn't there. */
export type Row = [place: string, size: number | null, changed: number | null];

/** Whether it is another file now. */
export function isAnother(folders: Folders, [place, size, changed]: Row): boolean {
  const before = size === null || changed === null ? undefined : { size, changed };
  const now = folders.mark(place, (one) => isSame(before, one));
  return !isSame(before, typeof now === 'string' ? UNKNOWN : now);
}

/** Whether a file that an extension brings, and a record lists, is another one than when it was last seen. */
export function isAnyBroughtChanged(db: Database, root: string, { extensions }: Installed): boolean {
  const folders = new Folders(root, extensions);
  const rows = db.all<Row>("select place, size, changed from media where place like ? || '%'", placeOfExtension(''));
  return rows.some((row) => isAnother(folders, row));
}

/** Forgets what an earlier cache knew about files that no record lists any more. */
export const forgetUnlisted = (db: Database): void =>
  db.run('delete from media where place not in (select place from listed)');

export class Media {
  readonly #folders: Folders;
  readonly contents: Contents;
  readonly #db: Database;
  readonly #known = new Map<string, Seen | undefined>();
  readonly #now = new Map<string, Seen>();
  /** Why nobody can open some of them right now. */
  readonly #closed = new Map<string, string>();
  #asked = new Set<string>();

  constructor(root: string, { extensions }: Installed, db: Database, contents = new Contents()) {
    this.#folders = new Folders(root, extensions);
    this.contents = contents;
    this.#db = db;
  }

  /** What was known of it the last time. */
  #before(place: string): Seen | undefined {
    if (this.#known.has(place)) return this.#known.get(place);
    const [row] = this.#db.all<[number | null, number | null, string | null]>(
      'select size, changed, found from media where place = ?',
      place,
    );
    const [size = null, changed = null, found = null] = row ?? [];
    const seen = row && {
      mark: size === null || changed === null ? undefined : { size, changed },
      ...(found !== null && { found: unpacked<Found>(found) }),
    };
    this.#known.set(place, seen);
    return seen;
  }

  #seen(place: string): Seen {
    if (isAddress(place)) return ELSEWHERE;
    const known = this.#now.get(place);
    if (known) return known;
    const before = this.#before(place);
    const now = this.#folders.mark(place, (one) => isSame(before?.mark, one));
    if (typeof now === 'string') this.#closed.set(place, now);
    const mark = typeof now === 'string' ? UNKNOWN : now;
    const seen = before && isSame(before.mark, mark) ? before : { mark };
    this.#now.set(place, seen);
    return seen;
  }

  /** Whether it is another file than the last time, or gone, or there again. */
  isChanged = (place: string): boolean => !isAddress(place) && this.#seen(place) !== this.#before(place);

  /** Its size and date, or nothing when it isn't there. */
  mark(place: string): Mark | undefined {
    this.#asked.add(place);
    return this.#seen(place).mark;
  }

  /**
   * What is in it, or nothing while a large one has to be read first, which `contents` says. Refuses one that nobody can open
   * right now, such as while another program writes it.
   */
  look(place: string): Found | undefined {
    const { mark, found } = this.#seen(place);
    this.#asked.add(place);
    const file = this.#folders.file(place);
    if (!mark || found || file === undefined) return found;
    const why = this.#closed.get(place);
    if (why !== undefined) throw notOpen(place, why); // it could lie anywhere
    try {
      const read = this.contents.of(file, mark);
      if (!read) return undefined;
      if ('error' in read) throw read.error;
      this.#now.set(place, read); // with the size and date it had then, so another one since is read the next time
      return read.found;
    } catch (error) {
      if (!(error instanceof Error && 'code' in error)) throw error;
      this.#now.set(place, { mark: UNKNOWN });
      throw notOpen(place, String(error.code));
    }
  }

  /** What is known of a file that belongs to another record. It is no reason to take in anything when that changes. */
  known = (place: string): Found | undefined => (this.#now.get(place) ?? this.#before(place))?.found;

  /** Looks into files that are only shown. One that nobody can open right now is no reason to refuse anything. */
  know(places: readonly string[]): void {
    for (const place of places)
      try {
        this.look(place);
      } catch (error) {
        if (!(error instanceof Invalid)) throw error;
      }
  }

  /** Every file and link somebody asked for since the last time. */
  asked(): readonly string[] {
    const asked = [...this.#asked];
    this.#asked = new Set();
    return asked;
  }

  /** Says whether any of them is another file now. Of `dropped`, which a record listed before, it forgets those that none does now. */
  *save(dropped: Iterable<string>): Steps<boolean> {
    const db = this.#db;
    let isOther = false;
    for (const [place, seen] of this.#now) {
      yield;
      if (isDeepStrictEqual(seen, this.#before(place))) continue;
      isOther = true;
      db.run(
        'insert or replace into media values (?, ?, ?, ?)',
        place,
        seen.mark?.size ?? null,
        seen.mark?.changed ?? null,
        seen.found ? JSON.stringify(seen.found) : null,
      );
    }
    for (const place of new Set(dropped))
      db.run('delete from media where place = ? and not exists (select 1 from listed where place = ?)', place, place);
    return isOther;
  }
}
