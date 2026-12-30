/**
 * Which records are layers, and what the work below each said when it was taken in. A change to that work can matter to any
 * number of layers, so nobody waits for them: they are due from then on, and are taken in after the change itself. A cache
 * remembers that, so none is forgotten when Glopper closes in between.
 */
import { type BuildsOn, saysFor } from '#backend/rules/builds-on.ts';
import type { Database } from './database.ts';
import type { From } from './from.ts';
import { leadsTo } from './made/below.ts';
import { saysOf } from './made/standing.ts';

const written = ({ says, isLoop }: Pick<BuildsOn, 'says' | 'isLoop'>): string => JSON.stringify({ says, isLoop });

export class Layers {
  readonly #db: Database;
  readonly #from: Pick<From, 'setup' | 'others'>;

  constructor(db: Database, from: Pick<From, 'setup' | 'others'>) {
    this.#db = db;
    this.#from = from;
  }

  /** Remembers what a record is built on, or that it is no layer. It has just been taken in, so it isn't due any more. */
  keep(id: string, on?: BuildsOn): void {
    const [before] = this.#db.all<[string]>('select named from layers where id = ?', id).flat();
    if (on) this.#db.run('insert or replace into layers values (?, ?, ?, ?, 0)', id, on.id, on.step, written(on));
    else this.#db.run('delete from layers where id = ?', id);
    // Whether a layer is built on itself can depend on any work below it, and only another place for one changes that
    for (const one of before === on?.id ? [id] : [id, ...this.#above(id)]) this.#compare(one);
  }

  /** Every layer on a record, and on those. */
  #above = (id: string): string[] =>
    this.#db
      .all<[string]>(
        `with recursive above (id) as (
          select id from layers where named = ? union select layers.id from layers join above on named = above.id
        ) select id from above where id <> ?`,
        id,
        id,
      )
      .flat();

  /** Has every layer on a record taken in again that this one says something else to by now. */
  #compare(id: string): void {
    const layers = this.#db.all<[string, string, string]>('select id, step, says from layers where named = ?', id);
    if (layers.length === 0) return;
    const { setup, others } = this.#from;
    const now = saysOf(id, setup, others);
    for (const [layer, step, before] of layers)
      if (
        written({ ...(now && { says: saysFor(now, step) }), ...(leadsTo(id, layer, others) && { isLoop: true }) }) !==
        before
      )
        this.#db.run('update layers set due = 1 where id = ?', layer);
  }
}

export const dueLayers = (db: Database, most = -1): string[] =>
  db.all<[string]>('select id from layers where due = 1 order by id limit ?', most).flat();

export const isDue = (db: Database, id: string): boolean =>
  db.one('select 1 from layers where id = ? and due = 1', id) !== undefined;
