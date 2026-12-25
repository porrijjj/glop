/** The saved files of a project, each only opened when it changed. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { type Files, look, type Mark } from '#backend/files/look.ts';
import * as places from '#backend/files/places.ts';
import type { Problem } from '#backend/files/problems.ts';
import { whyTooOld } from '#backend/files/version.ts';
import type { Database } from './database.ts';
import { isSame } from './media.ts';
import { Refused } from './refused.ts';

const RECORDS = [places.recordsIn('tasks'), places.recordsIn('assets')];

/** Whether a file is about the whole project and not about one record. */
export const isShared = (place: string): boolean =>
  place.startsWith(`${places.HOME}/`) && !RECORDS.some((home) => place.startsWith(`${home}/`));

export class Texts implements Files {
  readonly places: ReadonlyMap<string, Mark>;
  /** Those that are new, gone or other files than the last time. */
  readonly changed: ReadonlySet<string>;
  readonly #root: string;
  readonly #db: Database;
  readonly #read = new Set<string>();
  readonly #failed = new Set<string>();

  constructor(root: string, db: Database) {
    this.#root = root;
    this.#db = db;
    this.places = look(root);
    const before = new Map(
      db
        .all<[string, number, number]>('select place, size, changed from texts')
        .map(([place, size, changed]) => [place, { size, changed }]),
    );
    this.changed = new Set(
      [...before.keys(), ...this.places.keys()].filter((place) => !isSame(before.get(place), this.places.get(place))),
    );
  }

  /** This glop could misread what a newer one has written. */
  refuseTooNew(): void {
    const why = whyTooOld(() => this.text(places.PROJECT));
    if (why !== undefined) throw new Refused(why);
  }

  text = (place: string): string => {
    const mark = this.places.get(place);
    const [kept] = this.#db.all<[string, number, number]>(
      'select text, size, changed from texts where place = ?',
      place,
    );
    if (typeof kept?.[0] === 'string' && isSame(mark, { size: kept[1], changed: kept[2] })) return kept[0];
    try {
      const text = readFileSync(join(this.#root, place), 'utf8');
      if (mark) this.#db.run('insert or replace into texts values (?, ?, ?, ?)', place, mark.size, mark.changed, text);
      this.#read.add(place);
      return text;
    } catch (error) {
      this.#failed.add(place);
      throw error;
    }
  };

  /** Opens these again the next time, since an event looks the same after somebody corrected it or Git finished writing it. */
  doubt(problems: readonly Problem[]): void {
    for (const { place } of problems) {
      this.#failed.add(place);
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

  /** Whether any of them says something else. One that nobody can read is opened each time, and mostly still says the same. */
  isNews = (): boolean => [...this.changed].some((place) => !this.#failed.has(place));

  /** Remembers which files there were, also those that nobody read. */
  save(): void {
    for (const place of this.changed) {
      const mark = this.places.get(place);
      if (!mark) this.#db.run('delete from texts where place = ?', place);
      else if (!this.#read.has(place) && !this.#failed.has(place))
        this.#db.run('insert or replace into texts values (?, ?, ?, null)', place, mark.size, mark.changed);
    }
  }
}
