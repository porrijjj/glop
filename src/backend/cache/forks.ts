/**
 * Which records are forks, and what the work below each said when it was taken in. A change to that work can matter to any
 * number of forks, so nobody waits for them: they are due from then on, and are taken in after the change itself. A cache
 * remembers that, so none is forgotten when Glopper closes in between.
 */
import { type ForkedFrom, saysFor } from '#backend/rules/fork.ts';
import type { Database } from './database.ts';
import type { From } from './from.ts';
import { leadsTo } from './made/below.ts';
import { saysOf } from './made/standing.ts';

const written = ({ says, isLoop }: Pick<ForkedFrom, 'says' | 'isLoop'>): string => JSON.stringify({ says, isLoop });

export class Forks {
  readonly #db: Database;
  readonly #from: Pick<From, 'setup' | 'others'>;

  constructor(db: Database, from: Pick<From, 'setup' | 'others'>) {
    this.#db = db;
    this.#from = from;
  }

  /** Remembers what a record is forked from, or that it is no fork. It has just been taken in, so it isn't due any more. */
  keep(id: string, on?: ForkedFrom): void {
    const [before] = this.#db.all<[string]>('select named from forks where id = ?', id).flat();
    if (on) this.#db.run('insert or replace into forks values (?, ?, ?, ?, 0)', id, on.origin.id, on.step, written(on));
    else this.#db.run('delete from forks where id = ?', id);
    // Whether a fork comes from itself can depend on any work below it, and only another place for one changes that
    for (const one of before === on?.origin.id ? [id] : [id, ...this.#above(id)]) this.#compare(one);
  }

  /** Every fork on a record, and on those. */
  #above = (id: string): string[] =>
    this.#db
      .all<[string]>(
        `with recursive above (id) as (
          select id from forks where named = ? union select forks.id from forks join above on named = above.id
        ) select id from above where id <> ?`,
        id,
        id,
      )
      .flat();

  /** Has every fork on a record taken in again that this one says something else to by now. */
  #compare(id: string): void {
    const forks = this.#db.all<[string, string, string]>('select id, step, says from forks where named = ?', id);
    if (forks.length === 0) return;
    const { setup, others } = this.#from;
    const now = saysOf(id, setup, others);
    for (const [fork, step, before] of forks)
      if (
        written({ ...(now && { says: saysFor(now, step) }), ...(leadsTo(id, fork, others) && { isLoop: true }) }) !==
        before
      )
        this.#db.run('update forks set due = 1 where id = ?', fork);
  }
}

export const dueForks = (db: Database, most = -1): string[] =>
  db.all<[string]>('select id from forks where due = 1 order by id limit ?', most).flat();

export const isDue = (db: Database, id: string): boolean =>
  db.one('select 1 from forks where id = ? and due = 1', id) !== undefined;
