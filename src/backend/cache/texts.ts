/** The saved files of a project, each only read when it changed. */
import { whyOther } from '#backend/files/edition.ts';
import { type Files, type Look, type Mark, NEVER_CHANGES } from '#backend/files/look.ts';
import * as places from '#backend/files/places.ts';
import { type Problem, unread } from '#backend/files/problems.ts';
import { markOfEvent } from './correcting.ts';
import type { Database, Steps } from './database.ts';
import type { Fetched } from './fetched.ts';
import { isSame } from './media.ts';
import { NotFetched } from './not-fetched.ts';
import { Refused } from './refused.ts';

type Marks = ReadonlyMap<string, Mark>;

/** What there was of each file the last time. `where` says of which. */
export const marksIn = (db: Database, where = '', ...values: readonly string[]): Map<string, Mark> =>
  new Map(
    db
      .all<[string, number, number]>(`select place, size, changed from texts ${where}`, ...values)
      .map(([place, size, changed]) => [place, { size, changed }]),
  );

/** Events lie in the order they happened once all files are in the order of their names. */
const inOrder = (marks: readonly (readonly [string, Mark])[]): Map<string, Mark> =>
  new Map(marks.toSorted(([a], [b]) => (a < b ? -1 : 1)));

export class Texts implements Files {
  readonly places: Map<string, Mark>;
  readonly shut: ReadonlyMap<string, string>;
  /** Those that are new, gone or other files than the last time. */
  readonly changed: ReadonlySet<string>;
  readonly #db: Database;
  readonly #fetched: Fetched;
  readonly #read = new Set<string>();
  readonly #failed = new Set<string>();
  /** Events with a problem whose real marks nobody has asked for. */
  readonly #unasked = new Set<string>();

  /** `before` are the files there were, and `files` those there are now, of all that somebody wants to know about. */
  constructor(db: Database, before: Marks, { files, shut }: Look, fetched: Fetched) {
    this.#db = db;
    this.#fetched = fetched;
    this.shut = shut;
    this.places = inOrder([...files]);
    this.changed = new Set(
      [...before.keys(), ...this.places.keys()].filter((place) => !isSame(before.get(place), this.places.get(place))),
    );
  }

  /** What another Glopper has saved could be misread. */
  refuseOther(): void {
    const why = whyOther(() => this.text(places.PROJECT));
    if (why !== undefined) throw new Refused(why);
  }

  text = (place: string): string => {
    const mark = this.places.get(place);
    if (!mark) return this.#fail(place, this.#whyMissing(place));
    const text = this.#fetched.text(place);
    if (typeof text === 'object') return this.#lose(place, text.code);
    if (text !== undefined) return this.#keep(place, mark, text);
    const [kept] = this.#db.all<[string, number, number]>(
      'select text, size, changed from texts where place = ?',
      place,
    );
    if (typeof kept?.[0] === 'string' && isSame(mark, { size: kept[1], changed: kept[2] })) return kept[0];
    throw new NotFetched([place]);
  };

  /** The code for why there is no such file, as a system says it. */
  #whyMissing = (place: string): string =>
    [...this.shut].find(([folder]) => places.isIn(place, folder))?.[1] ?? 'ENOENT';

  /** Remembers that nobody can read a file, so that nobody decides something as if it wasn't there. */
  #lose(place: string, code: string): never {
    this.#db.run('insert or replace into texts values (?, -1, 0, null, null, null, ?)', place, code);
    return this.#fail(place, code);
  }

  #fail(place: string, code: string): never {
    this.#failed.add(place);
    throw unread(place, code);
  }

  /** Remembers what is in a file, so that nobody reads it again before it changes. */
  #keep(place: string, { size, changed }: Mark, text: string): string {
    const real = this.#fetched.mark(place); // from right before it was read, and only events have one
    this.#db.run(
      'insert or replace into texts values (?, ?, ?, ?, ?, ?, null)',
      place,
      size,
      changed,
      real?.size ?? null,
      real?.changed ?? null,
      text,
    );
    this.#read.add(place);
    return text;
  }

  /** From now on an event with a problem has its real mark, since somebody can correct it, or Git finish it. */
  doubt(problems: readonly Problem[]): void {
    for (const { place } of problems) {
      const before = this.places.get(place);
      if (!places.isEvent(place) || !before || this.#failed.has(place)) continue;
      const real = this.#fetched.mark(place);
      if (real === undefined) {
        // One that had a problem before has it already. All others are asked for together, since everything begins again then
        if (isSame(before, NEVER_CHANGES) || before.size < 0) this.#unasked.add(place);
        continue;
      }
      if (real === null) {
        this.#failed.add(place); // it is gone just now
        this.#db.run('delete from texts where place = ?', place);
        continue;
      }
      const mark = markOfEvent(place, real);
      this.places.set(place, mark);
      this.#db.run('update texts set size = ?, changed = ? where place = ?', mark.size, mark.changed, place);
    }
  }

  /** Says which files something is made from. None while one of them couldn't be read, so that the next look tries again. */
  markOf(files: readonly string[]): string {
    if (files.some((place) => this.#failed.has(place))) return '';
    return files
      .map((place) => {
        const mark = this.places.get(place);
        return `${place} ${mark?.size ?? ''} ${mark?.changed ?? ''}`;
      })
      .join('\n');
  }

  /** What in a folder nobody can look into now. */
  shutIn = (folder: string): string => [...this.shut].filter(([place]) => places.isIn(place, folder)).join('\n');

  /** Whether any of them says something else. One that nobody can read is opened each time, and mostly still says the same. */
  isNews = (): boolean => [...this.changed].some((place) => !this.#failed.has(place));

  /** Remembers which files there were, also those that nobody read. */
  *save(): Steps<void> {
    if (this.#unasked.size > 0) throw new NotFetched([...this.#unasked]);
    for (const place of this.changed) {
      yield;
      const mark = this.places.get(place);
      if (!mark) this.#db.run('delete from texts where place = ?', place);
      else if (!this.#read.has(place) && !this.#failed.has(place))
        this.#db.run(
          'insert or replace into texts values (?, ?, ?, null, null, null, null)',
          place,
          mark.size,
          mark.changed,
        );
    }
  }
}
