/** The files that assets list, which people and tools change without telling glop. Each is only read again when it changed. */
import { statSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { isInside } from '#backend/files/file-at.ts';
import type { Mark } from '#backend/files/look.ts';
import type { Found } from '#backend/rules/disk.ts';
import { isAddress } from '#backend/rules/files.ts';
import { Invalid } from '#backend/rules/invalid.ts';
import { Contents } from './contents.ts';
import { type Database, unpacked } from './database.ts';

/** A file as it was last seen. It has no mark when it isn't there, and nothing found while nobody asked what is in it. */
interface Seen {
  readonly mark: Mark | undefined;
  readonly found?: Found;
}

/** Nobody looks at what is behind a link. */
const ELSEWHERE: Seen = { mark: undefined };

export const isSame = (a: Mark | undefined, b: Mark | undefined): boolean =>
  a?.size === b?.size && a?.changed === b?.changed;

export class Media {
  readonly #root: string;
  readonly contents: Contents;
  readonly #before: ReadonlyMap<string, Seen>;
  readonly #now = new Map<string, Seen>();
  #asked = new Set<string>();

  constructor(root: string, db: Database, contents = new Contents(root)) {
    this.#root = root;
    this.contents = contents;
    const rows = db.all<[string, number | null, number | null, string | null]>(
      'select place, size, changed, found from media',
    );
    this.#before = new Map(
      rows.map(([place, size, changed, found]) => [
        place,
        {
          mark: size === null || changed === null ? undefined : { size, changed },
          ...(found !== null && { found: unpacked<Found>(found) }),
        },
      ]),
    );
  }

  #seen(place: string): Seen {
    if (isAddress(place)) return ELSEWHERE;
    const known = this.#now.get(place);
    if (known) return known;
    const file = statSync(join(this.#root, place), { throwIfNoEntry: false });
    const there = file?.isFile() === true ? { size: file.size, changed: file.mtimeMs } : undefined;
    const before = this.#before.get(place);
    const mark = there && (isSame(before?.mark, there) || isInside(this.#root, place)) ? there : undefined;
    const seen = before && isSame(before.mark, mark) ? before : { mark };
    this.#now.set(place, seen);
    return seen;
  }

  /** Whether it is another file than the last time, or gone, or there again. */
  isChanged = (place: string): boolean => !isAddress(place) && this.#seen(place) !== this.#before.get(place);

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
    if (!mark || found) return found;
    try {
      const read = this.contents.of(place, mark);
      if (!read) return undefined;
      if ('error' in read) throw read.error;
      this.#now.set(place, read); // with the size and date it had then, so another one since is read the next time
      return read.found;
    } catch (error) {
      if (!(error instanceof Error && 'code' in error)) throw error;
      this.#now.set(place, { mark: { size: -1, changed: 0 } }); // no file is like this, so the next look tries again
      throw new Invalid([`${place} can't be opened (${String(error.code)}), so close it in other programs`]);
    }
  }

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

  /** Says whether any of them is another file now. Forgets those that no record lists any more. */
  save(db: Database): boolean {
    const others = Array.from(this.#now).filter(([place, seen]) => !isDeepStrictEqual(seen, this.#before.get(place)));
    for (const [place, seen] of others)
      db.run(
        'insert or replace into media values (?, ?, ?, ?)',
        place,
        seen.mark?.size ?? null,
        seen.mark?.changed ?? null,
        seen.found ? JSON.stringify(seen.found) : null,
      );
    db.run('delete from media where place not in (select place from listed)');
    return others.length > 0;
  }
}
