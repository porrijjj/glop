/**
 * The files that records list, which people and tools change without telling Glopper. Each is only read again when it
 * changed.
 */
import { isDeepStrictEqual } from 'node:util';
import { Folders, placeOfExtension } from '#backend/files/folders.ts';
import { isSame, type Mark } from '#backend/files/look.ts';
import { isAddress } from '#backend/rules/files.ts';
import { Invalid } from '#backend/rules/invalid.ts';
import { withBrought } from '#backend/storage/brought.ts';
import type { Inside } from './content.ts';
import type { Contents } from './contents.ts';
import { answered, type Database, type Steps, unpacked } from './database.ts';
import type { Taking } from './how.ts';

/** A file as it was last seen. It has no mark when it isn't there, and nothing found while nobody asked what is in it. */
interface Seen {
  readonly mark: Mark | undefined;
  readonly found?: Inside;
}

/** The mark of a file that nobody can open right now. None is like this, so the next look tries again. */
const UNKNOWN: Mark = { size: -1, changed: 0 };

/** Nobody looks at what is behind a link. */
const ELSEWHERE: Seen = { mark: undefined };
/** Nobody asked for it yet. */
const UNASKED: Seen = { mark: undefined };

const notOpen = (place: string, code: string) =>
  new Invalid([`Could not open ${place} (${code}). Close it in other programs and try again`]);

/** A file with the size and date it had, which are none when it wasn't there. */
export type Row = [place: string, size: number | null, changed: number | null];

const markIn = ([, size, changed]: Row): Mark | undefined =>
  size === null || changed === null ? undefined : { size, changed };

/** The places of those that are other files now. */
export async function othersAmong({ storage, installed }: Taking, rows: readonly Row[]): Promise<string[]> {
  const marks = await withBrought(storage, installed.extensions).listed(rows.map(([place]) => place));
  const isOther = (row: Row) => {
    const now = marks.get(row[0]);
    return !isSame(markIn(row), now && 'code' in now ? UNKNOWN : now);
  };
  return rows.filter(isOther).map(([place]) => place);
}

/** The same for whoever takes a rest until there is an answer. */
export const othersIn = (project: Taking, rows: readonly Row[]): Steps<string[]> =>
  answered(othersAmong(project, rows));

/** Whether a file that an extension brings, and a record lists, is another one than when it was last seen. Somebody has to know that at once. */
export function isAnyBroughtChanged({ db, installed }: Taking): boolean {
  const folders = new Folders(installed.extensions);
  const rows = db.all<Row>("select place, size, changed from media where place like ? || '%'", placeOfExtension(''));
  return rows.some((row) => {
    const before = markIn(row);
    const now = folders.mark(row[0], (one) => isSame(before, one));
    return !isSame(before, typeof now === 'string' ? UNKNOWN : now);
  });
}

/** Nothing is taken in before somebody asked for all files that these records listed the last time, or for all there are. */
export function needListed(db: Database, contents: Contents, ids?: readonly string[]): void {
  const those = ids ? 'where place in (select place from listed where record in (select value from json_each(?)))' : '';
  const rows = db.all<[...Row, isRead: number]>(
    `select place, size, changed, found is not null from media ${those}`,
    ...(ids ? [JSON.stringify(ids)] : []),
  );
  for (const [place, size, changed, isRead] of rows)
    contents.need(place, { mark: markIn([place, size, changed]), isRead: isRead === 1 });
  contents.refuseMissing();
}

/** Forgets what an earlier cache knew about files that no record lists any more. */
export const forgetUnlisted = (db: Database): void =>
  db.run('delete from media where place not in (select place from listed)');

export class Media {
  readonly contents: Contents;
  readonly #db: Database;
  readonly #known = new Map<string, Seen | undefined>();
  readonly #now = new Map<string, Seen>();
  /** Why nobody can open some of them right now. */
  readonly #closed = new Map<string, string>();
  #asked = new Set<string>();

  constructor(db: Database, contents: Contents) {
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
      mark: markIn([place, size, changed]),
      ...(found !== null && { found: unpacked<Inside>(found) }),
    };
    this.#known.set(place, seen);
    return seen;
  }

  /** `isRead` is whether somebody wants to know what is in it. */
  #seen(place: string, isRead = false): Seen {
    if (isAddress(place)) return ELSEWHERE;
    const known = this.#now.get(place);
    if (known) return known;
    const before = this.#before(place);
    const now = this.contents.mark(place, { mark: before?.mark, isRead: before?.found !== undefined }, isRead);
    if (now === undefined) return UNASKED;
    if (now && 'code' in now) this.#closed.set(place, now.code);
    const mark = now && 'code' in now ? UNKNOWN : (now ?? undefined);
    const seen = before && isSame(before.mark, mark) ? before : { mark };
    this.#now.set(place, seen);
    return seen;
  }

  /** Whether it is another file than the last time, or gone, or there again. It can be while nobody asked. */
  isChanged = (place: string): boolean => !isAddress(place) && this.#seen(place) !== this.#before(place);

  /** Its size and date, or nothing when it isn't there. */
  mark(place: string): Mark | undefined {
    this.#asked.add(place);
    return this.#seen(place).mark;
  }

  /**
   * What is in it, or nothing while somebody has to read it first, which `contents` says. Refuses one that nobody can open right
   * now, such as while another program writes it.
   */
  look(place: string, isText = false): Inside | undefined {
    if (isText) this.contents.wantText(place);
    const { mark, found } = this.#seen(place, true);
    this.#asked.add(place);
    if (!mark || (found && (!isText || found.text !== undefined))) return found;
    const why = this.#closed.get(place);
    if (why !== undefined) throw notOpen(place, why); // it could lie anywhere
    const read = this.contents.found(place, mark);
    if (!read) return undefined;
    if ('code' in read) {
      this.#now.set(place, { mark: UNKNOWN });
      throw notOpen(place, read.code);
    }
    this.#now.set(place, { mark, found: read }); // with the size and date from before that, so another one since is read the next time
    return read;
  }

  /** What is known of a file that belongs to another record. It is no reason to take in anything when that changes. */
  known = (place: string): Inside | undefined => (this.#now.get(place) ?? this.#before(place))?.found;

  /** The same for one that is only shown. That nobody can open it right now is no reason to refuse anything. */
  #shown(place: string, isText?: boolean): Inside | undefined {
    try {
      return this.look(place, isText);
    } catch (error) {
      if (!(error instanceof Invalid)) throw error;
      return undefined;
    }
  }

  /** Looks into files that are only shown. */
  know(places: readonly string[]): void {
    for (const place of places) this.#shown(place);
  }

  /** The words of a file to read. None while it isn't there. */
  text = (place: string): string | undefined => this.#shown(place, true)?.text;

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
