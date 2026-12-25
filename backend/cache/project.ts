/** A project as the cache knows it, open for as many questions as somebody has. */
import { join } from 'node:path';
import { folderFor } from '#backend/files/lock.ts';
import type { Area } from '#backend/rules/shapes.ts';
import { Columns } from './columns.ts';
import { Database, unpacked } from './database.ts';
import { Everything } from './everything.ts';
import { Lists } from './lists.ts';
import { note, versionOf } from './notes.ts';
import { type Setup, setupIn } from './setup.ts';
import { takeIn } from './take-in.ts';

/** Everything as it is in one version. */
export interface Now {
  /** What the project is called in addresses. */
  readonly id: string;
  readonly version: string;
  readonly db: Database;
  readonly setup: Setup;
  readonly all: Everything;
  readonly lists: Lists;
  /** What somebody has to correct, one sentence each. */
  readonly notices: readonly string[];
}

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
    if (this.#now?.version === version) return this.#now;
    this.#columns.refresh();
    const setup = setupIn(this.#db, this.#installed);
    const all = new Everything(this.#columns, setup);
    const notices = [...unpacked<string[]>(note(this.#db, 'notices') ?? '[]'), ...all.notices];
    this.#now = { id: this.id, version, db: this.#db, setup, all, lists: new Lists(all), notices };
    return this.#now;
  }
}
