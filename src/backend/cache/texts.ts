/** The saved files of a project, each only opened when it changed. */
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { tooEarly } from '#backend/files/clock.ts';
import { whyOther } from '#backend/files/edition.ts';
import type { Files, Look, Mark } from '#backend/files/look.ts';
import * as places from '#backend/files/places.ts';
import type { Problem } from '#backend/files/problems.ts';
import type { Database, Steps } from './database.ts';
import { isSame } from './media.ts';
import { Refused } from './refused.ts';

/** What tells whether an event was corrected. One from the future is another one once its time has come. */
function markOf(root: string, place: string): Mark | undefined {
  const file = statSync(join(root, place), { throwIfNoEntry: false });
  const at = places.eventNamed(place)?.at;
  return file && { size: at && tooEarly(at) !== undefined ? 0 : file.size, changed: file.mtimeMs };
}

/** None when nobody can open it right now. */
function textAt(file: string): string | undefined {
  try {
    return readFileSync(file, 'utf8');
  } catch {
    return undefined;
  }
}

/** Forgets the text of an event that says something else now. Whoever takes it in next reads it again. */
function compare(db: Database, root: string, place: string): void {
  const kept = db.one('select text from texts where place = ?', place);
  if (typeof kept === 'string' && kept !== textAt(join(root, place)))
    db.run('update texts set size = -1, text = null where place = ?', place); // no file is like this
}

/** Remembers with what size and date somebody made sure that an event still says the same. */
const setCompared = (db: Database, place: string, { size, changed }: Mark): void => {
  db.run('insert or replace into compared values (?, ?, ?)', place, size, changed);
};

/** The same for all of these. An event never changes by itself, so one that somebody named was corrected, or Git is done with it now. */
export function doubt(db: Database, root: string, names: Iterable<string>): void {
  for (const place of names) {
    if (!places.isEvent(place)) continue;
    const file = statSync(join(root, place), { throwIfNoEntry: false });
    compare(db, root, place);
    if (file) setCompared(db, place, { size: file.size, changed: file.mtimeMs });
    else db.run('delete from compared where place = ?', place);
  }
}

/** The same for all there are, given the size and date of each. */
export function* compared(db: Database, root: string, events: ReadonlyMap<string, Mark>): Steps<void> {
  const before = new Map(
    db
      .all<[string, number, number]>('select place, size, changed from compared')
      .map(([place, size, changed]) => [place, { size, changed }]),
  );
  for (const place of before.keys()) if (!events.has(place)) db.run('delete from compared where place = ?', place);
  for (const [place, mark] of events) {
    if (isSame(before.get(place), mark)) continue;
    compare(db, root, place);
    setCompared(db, place, mark);
    yield;
  }
}

type Marks = ReadonlyMap<string, Mark>;

/** What there was of each file the last time. `where` says of which. */
export const marksIn = (db: Database, where = '', ...values: readonly string[]): Map<string, Mark> =>
  new Map(
    db
      .all<[string, number, number]>(`select place, size, changed from texts ${where}`, ...values)
      .map(([place, size, changed]) => [place, { size, changed }]),
  );

/** What there is of it now, when somebody saw this. An event that had a problem, see `doubt`, or was corrected has its real size and date. */
const markNow = (root: string, place: string, before: Mark | undefined, seen: Mark): Mark =>
  before && places.isEvent(place) && !isSame(before, seen) ? (markOf(root, place) ?? seen) : seen;

/** Whether a file is another one than before, when somebody saw this of it. */
export const isAnother = (root: string, place: string, before: Mark, seen: Mark | undefined): boolean =>
  !seen || !isSame(before, markNow(root, place, before, seen));

/** Events lie in the order they happened once all files are in the order of their names. */
const inOrder = (marks: readonly (readonly [string, Mark])[]): Map<string, Mark> =>
  new Map(marks.toSorted(([a], [b]) => (a < b ? -1 : 1)));

export class Texts implements Files {
  readonly places: Map<string, Mark>;
  readonly shut: ReadonlyMap<string, string>;
  /** Those that are new, gone or other files than the last time. */
  readonly changed: ReadonlySet<string>;
  readonly #root: string;
  readonly #db: Database;
  readonly #read = new Set<string>();
  readonly #failed = new Set<string>();
  readonly #given: Map<string, string>;

  /**
   * `before` are the files there were, of all that somebody wants to know about. `given` are texts that somebody has read
   * already.
   */
  constructor(root: string, db: Database, before: Marks, { files, shut }: Look, given = new Map<string, string>()) {
    this.#given = given;
    this.#root = root;
    this.#db = db;
    this.shut = shut;
    const folders = [...shut.keys()];
    // Of what nobody can look into now, everything stays as it was the last time
    const kept = [...before].filter(
      ([place]) => !files.has(place) && folders.some((folder) => places.isIn(place, folder)),
    );
    this.places = inOrder([...files, ...kept]);
    for (const [place, mark] of before) {
      const now = this.places.get(place);
      if (now) this.places.set(place, markNow(root, place, mark, now));
    }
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
    const given = this.#given.get(place);
    if (given !== undefined && mark) return this.#keep(place, mark, given);
    const [kept] = this.#db.all<[string, number, number]>(
      'select text, size, changed from texts where place = ?',
      place,
    );
    if (typeof kept?.[0] === 'string' && isSame(mark, { size: kept[1], changed: kept[2] })) return kept[0];
    try {
      const text = readFileSync(join(this.#root, place), 'utf8');
      return this.#keep(place, mark, text);
    } catch (error) {
      this.#failed.add(place);
      throw error;
    }
  };

  /** Remembers what is in a file, so that nobody reads it again before it changes. */
  #keep(place: string, mark: Mark | undefined, text: string): string {
    if (mark) this.#db.run('insert or replace into texts values (?, ?, ?, ?)', place, mark.size, mark.changed, text);
    this.#read.add(place);
    this.#given.delete(place);
    return text;
  }

  /** From now on asks events with a problem for their size and date, since somebody can correct them, or Git finish them. */
  doubt(problems: readonly Problem[]): void {
    for (const { place } of problems)
      if (places.isEvent(place) && this.places.has(place) && !this.#failed.has(place)) this.#ask(place);
  }

  #ask(place: string): void {
    const text = this.text(place);
    const mark = markOf(this.#root, place);
    if (mark && readFileSync(join(this.#root, place), 'utf8') === text) {
      this.places.set(place, mark);
      this.#db.run('update texts set size = ?, changed = ? where place = ?', mark.size, mark.changed, place);
    } else {
      this.#failed.add(place); // it became another one just now
      this.#db.run('delete from texts where place = ?', place);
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
    for (const place of this.changed) {
      yield;
      const mark = this.places.get(place);
      if (!mark) this.#db.run('delete from texts where place = ?', place);
      else if (!this.#read.has(place) && !this.#failed.has(place))
        this.#db.run('insert or replace into texts values (?, ?, ?, null)', place, mark.size, mark.changed);
    }
  }
}
