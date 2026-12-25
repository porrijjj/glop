/** A project as the cache knows it, open for as many questions as somebody has. */
import { join } from 'node:path';
import { folderFor } from '#backend/files/lock.ts';
import type { Area } from '#backend/rules/shapes.ts';
import { Columns } from './columns.ts';
import { Database, deleteCache, isDamaged } from './database.ts';
import { versionOf } from './notes.ts';
import { type Now, nowOf } from './now.ts';
import { Refused } from './refused.ts';
import { takeIn } from './take-in.ts';

interface Cache {
  readonly db: Database;
  readonly columns: Columns;
}

function opened(place: string): Cache {
  const db = new Database(place);
  try {
    return { db, columns: new Columns(db) };
  } catch (error) {
    db.close();
    throw error;
  }
}

/** Everything in it can be made again from the files. */
function emptied(place: string): Cache {
  try {
    deleteCache(place);
  } catch {
    throw new Refused('What glop remembers of this project is damaged, so close every glop and start it again');
  }
  return opened(place);
}

export class Project {
  readonly id: string;
  readonly #root: string;
  readonly #place: string;
  readonly #installed: readonly Area[];
  #cache: Cache;
  #now: Now | undefined;

  /** `id` is what it is called in addresses, and `installed` are the areas there are on this computer. */
  constructor(id: string, root: string, installed: readonly Area[]) {
    this.id = id;
    this.#root = root;
    this.#place = join(folderFor(root), 'cache.db');
    this.#installed = installed;
    try {
      this.#cache = opened(this.#place);
    } catch (error) {
      if (!isDamaged(error)) throw error;
      this.#cache = emptied(this.#place);
    }
  }

  /** Makes a damaged cache again. */
  #again(): void {
    this.close();
    this.#now = undefined;
    this.#cache = emptied(this.#place);
    this.#takeIn();
  }

  #sound<Of>(work: () => Of): Of {
    try {
      return work();
    } catch (error) {
      if (!isDamaged(error)) throw error;
      this.#again();
      return work();
    }
  }

  #takeIn = (): string => takeIn(this.#cache.db, this.#root, this.#installed);
  #read = <Of>(question: (now: Now) => Of): Of => this.#cache.db.read(() => question(this.#asNow()));

  /** Takes in what changed in the files. Whoever keeps a project open does this now and then, and anybody else before asking. */
  look = (): string => this.#sound(this.#takeIn);

  /** Answers from what was taken in last. An answer never mixes two versions. */
  ask = <Of>(question: (now: Now) => Of): Of => this.#sound(() => this.#read(question));

  /** The same for a question that also does something, so nobody asks it twice. */
  askOnce<Of>(question: (now: Now) => Of): Of {
    try {
      return this.#read(question);
    } catch (error) {
      if (!isDamaged(error)) throw error;
      this.#again();
      throw new Refused('What glop remembers of this project was damaged. It is made again now, so try once more');
    }
  }

  /** The version that was taken in last, by this program or another one. */
  version = (): string => this.#sound(() => this.#cache.db.read(() => versionOf(this.#cache.db)));

  close(): void {
    this.#cache.db.close();
  }

  #asNow(): Now {
    const { db, columns } = this.#cache;
    const version = versionOf(db);
    if (this.#now?.version !== version) this.#now = nowOf(this.id, version, columns, this.#installed);
    return this.#now;
  }
}
