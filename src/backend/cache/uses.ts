/**
 * What records use of others, and what that said when they were taken in. A change to such work can matter to any number of
 * records, so nobody waits for them: they are due from then on, and are taken in after the change itself. A cache remembers
 * that, so none is forgotten when Glopper closes in between.
 */
import { saysFor, type Used } from '#backend/rules/uses.ts';
import type { Database } from './database.ts';
import type { From } from './from.ts';
import { saysOf } from './made/standing.ts';
import { leadsTo } from './made/used.ts';

const written = ({ says, isLoop }: Pick<Used, 'says' | 'isLoop'>): string => JSON.stringify({ says, isLoop });

export class Uses {
  readonly #db: Database;
  readonly #from: Pick<From, 'setup' | 'others'>;

  constructor(db: Database, from: Pick<From, 'setup' | 'others'>) {
    this.#db = db;
    this.#from = from;
  }

  /** Remembers what a record uses. It has just been taken in, so it isn't due any more. */
  keep(id: string, uses: readonly Used[] = []): void {
    const before = new Set(this.#db.all<[string]>('select named from uses where id = ?', id).flat());
    this.#db.run('delete from uses where id = ?', id);
    for (const one of uses) this.#db.run('insert into uses values (?, ?, ?, ?, 0)', id, one.id, one.step, written(one));
    // Whether a record uses itself can depend on all that it uses, and only other uses of one change that
    const isSame = before.symmetricDifference(new Set(uses.map((one) => one.id))).size === 0;
    for (const one of isSame ? [id] : [id, ...this.#above(id)]) this.#compare(one);
  }

  /** Every record that uses this one, also through others. */
  #above = (id: string): string[] =>
    this.#db
      .all<[string]>(
        `with recursive above (id) as (
          select id from uses where named = ? union select uses.id from uses join above on named = above.id
        ) select id from above where id <> ?`,
        id,
        id,
      )
      .flat();

  /** Has every record taken in again that uses this one, when it says something else to that by now. */
  #compare(id: string): void {
    const all = this.#db.all<[string, string, string]>('select id, step, says from uses where named = ?', id);
    if (all.length === 0) return;
    const { setup, others } = this.#from;
    const now = saysOf(id, setup, others);
    for (const [user, step, before] of all) {
      const isLoop = leadsTo([id], user, others);
      const says = written({ ...(now && { says: saysFor(now, step) }), ...(isLoop && { isLoop }) });
      if (says !== before)
        this.#db.run('update uses set due = 1 where id = ? and named = ? and step = ?', user, id, step);
    }
  }
}

export const dueUsing = (db: Database, most = -1): string[] =>
  db.all<[string]>('select distinct id from uses where due = 1 order by id limit ?', most).flat();

/** The records that use this step. */
export const usersOf = (db: Database, id: string, step: string): string[] =>
  db.all<[string]>('select id from uses where named = ? and step = ? order by id', id, step).flat();

export const isDue = (db: Database, id: string): boolean =>
  db.one('select 1 from uses where id = ? and due = 1', id) !== undefined;
