/** A project as the cache knows it, open for as many questions as somebody has. */
import { join } from 'node:path';
import { folderFor } from '#backend/files/lock.ts';
import type { Area } from '#backend/rules/shapes.ts';
import { Columns } from './columns.ts';
import { Database } from './database.ts';
import { versionOf } from './notes.ts';
import { type Now, nowOf } from './now.ts';
import { takeIn } from './take-in.ts';

export class Project {
  readonly id: string;
  readonly #root: string;
  readonly #db: Database;
  readonly #installed: readonly Area[];
  readonly #columns: Columns;
  #now: Now | undefined;

  /** `id` is what it is called in addresses, and `installed` are the areas there are on this computer. */
  constructor(id: string, root: string, installed: readonly Area[]) {
    this.id = id;
    this.#root = root;
    this.#db = new Database(join(folderFor(root), 'cache.db'));
    this.#installed = installed;
    this.#columns = new Columns(this.#db);
  }

  /** Takes in what changed in the files. Whoever keeps a project open does this now and then, and anybody else before asking. */
  look = (): string => takeIn(this.#db, this.#root, this.#installed);

  /** Answers from what was taken in last. An answer never mixes two versions. */
  ask = <Of>(question: (now: Now) => Of): Of => this.#db.read(() => question(this.#asNow()));

  /** The version that was taken in last, by this program or another one. */
  version = (): string => versionOf(this.#db);

  close(): void {
    this.#db.close();
  }

  #asNow(): Now {
    const version = versionOf(this.#db);
    if (this.#now?.version !== version) this.#now = nowOf(this.id, version, this.#columns, this.#installed);
    return this.#now;
  }
}
