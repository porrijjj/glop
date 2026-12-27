/** A project as the cache knows it, open for as many questions as somebody has. */
import { onPage } from '#backend/rules/sentence.ts';
import { Columns } from './columns.ts';
import { cacheOf, Database, deleteCache, isDamaged, isOfNoUse, type Steps } from './database.ts';
import type { Finds, Seen } from './from.ts';
import { forget, keepWebsites, measuring, type Website } from './measuring.ts';
import { isEmpty, versionOf } from './notes.ts';
import { type Now, nowOf } from './now.ts';
import { Refused } from './refused.ts';
import { isOtherInstalled, takeIn, takingIn } from './take-in.ts';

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
    throw new Refused(
      'Glopper needs to rebuild its local cache for this project. Your files are safe. Close all Glopper instances and try again',
    );
  }
  return opened(place);
}

export class Project {
  readonly id: string;
  readonly #root: string;
  readonly #place: string;
  readonly #finds: Finds;
  readonly #say: Now['say'];
  #cache: Cache;
  #now: Now | undefined;

  /** `id` is what it is called in addresses, and `say` is for whoever asks. */
  constructor(id: string, root: string, finds: Finds, say: Now['say'] = onPage) {
    this.id = id;
    this.#root = root;
    this.#place = cacheOf(root);
    this.#finds = finds;
    this.#say = say;
    try {
      this.#cache = opened(this.#place);
    } catch (error) {
      if (!isOfNoUse(error)) throw error;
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

  #takeIn = (seen?: Seen): string | undefined => takeIn(this.#cache.db, this.#root, this.#finds(), seen);
  #read = <Of>(question: (now: Now) => Of): Of => this.#cache.db.read(() => question(this.#asNow()));

  /**
   * Takes in what changed in the files. Whoever keeps a project open does this now and then, and anybody else before asking.
   * None when what was seen is older than what is known by now.
   */
  look = (seen?: Seen): string | undefined => this.#sound(() => this.#takeIn(seen));

  /** The same in steps, for the first look, which can take long. Nobody may ask anything before it is over. */
  *lookFirst(seen: Seen): Steps<string | undefined> {
    try {
      return yield* takingIn(this.#cache.db, this.#root, this.#finds(), seen);
    } catch (error) {
      if (!isDamaged(error)) throw error;
      this.#again();
      return this.version();
    }
  }

  /** Answers from what was taken in last. An answer never mixes two versions. */
  ask = <Of>(question: (now: Now) => Of): Of => this.#sound(() => this.#read(question));

  /** The same for a question that also does something, so nobody asks it twice. */
  askOnce<Of>(question: (now: Now) => Of): Of {
    try {
      return this.#read(question);
    } catch (error) {
      if (!isDamaged(error)) throw error;
      this.#again();
      throw new Refused(
        "Glopper's local cache was corrupted and has been rebuilt from your files. Nothing was lost; try again",
      );
    }
  }

  /** The version that was taken in last, by this program or another one. */
  version = (): string => this.#sound(() => this.#cache.db.read(() => versionOf(this.#cache.db)));

  /** Whether extensions, or files that they bring, are others than when somebody looked last. */
  isOtherInstalled = (): boolean => this.#sound(() => isOtherInstalled(this.#cache.db, this.#root, this.#finds()));

  /** Whether nobody has looked at its files yet, since its cache was made. */
  isNew = (): boolean => this.#sound(() => isEmpty(this.#cache.db));

  /** Measures the files that nobody has measured yet, one with each step, and says at the end whether that was all of them. */
  *measure(): Generator<void, boolean> {
    return yield* measuring(this.ask((now) => now));
  }

  /** Keeps what websites say, by the links that lead there. */
  learn = (all: ReadonlyMap<string, Website>): void => this.#sound(() => keepWebsites(this.#cache.db, this.#root, all));

  /** Forgets what is known about files and links that no record lists any more. */
  tidy = (): void => {
    const { types } = this.ask((now) => now);
    forget(this.#cache.db, this.#root, types);
  };

  close(): void {
    this.#cache.db.close();
  }

  #asNow(): Now {
    const { db, columns } = this.#cache;
    const version = versionOf(db);
    if (this.#now?.version !== version)
      this.#now = nowOf(version, columns, this.#finds(), { id: this.id, root: this.#root, say: this.#say });
    return this.#now;
  }
}
