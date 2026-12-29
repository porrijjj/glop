/** A project as the cache knows it, open for as many questions as somebody has. */
import { onPage } from '#backend/rules/sentence.ts';
import { isDamaged, type Steps } from './database.ts';
import { differing } from './differing.ts';
import type { Finds, Seen } from './from.ts';
import { forget, keepWebsites, measuring, type Website } from './measuring.ts';
import { isEmpty, isSince, versionOf } from './notes.ts';
import { type Now, nowOf } from './now.ts';
import { type Cache, openCache, renew, renewed } from './opening.ts';
import { type Named, takeIn, type Taken, takingIn, takingSome } from './take-in.ts';
import { isOtherInstalled, unreadBytes, unsaid } from './unsaid.ts';

interface ProjectOptions {
  readonly say?: Now['say'];
  /** Whether another thread has the same cache open, so that nobody can make a damaged one again alone. `renewed` does then. */
  readonly isShared?: boolean;
}

export class Project {
  readonly id: string;
  readonly #root: string;
  readonly #finds: Finds;
  readonly #say: Now['say'];
  readonly #isShared: boolean;
  #cache: Cache;
  #now: Now | undefined;

  /** `id` is what it is called in addresses, and `say` is for whoever asks. */
  constructor(id: string, root: string, finds: Finds, { say = onPage, isShared = false }: ProjectOptions = {}) {
    this.id = id;
    this.#root = root;
    this.#finds = finds;
    this.#say = say;
    this.#isShared = isShared;
    this.#cache = openCache(root);
  }

  /** Makes a damaged cache again. */
  #again(): void {
    this.close();
    this.#now = undefined;
    renew(this.#root);
    this.#cache = openCache(this.#root);
    this.#takeIn();
  }

  #sound<Of>(work: () => Of): Of {
    try {
      return work();
    } catch (error) {
      if (!isDamaged(error) || this.#isShared) throw error;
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

  /** The same in steps, since it can take long. Nobody may ask this one anything before it is over. */
  *lookInSteps(seen: Seen): Steps<string | undefined> {
    try {
      return yield* takingIn(this.#cache.db, this.#root, this.#finds(), seen);
    } catch (error) {
      if (!isDamaged(error) || this.#isShared) throw error;
      this.#again();
      return this.version();
    }
  }

  /** Where the files aren't what was taken in, given what somebody saw. None when only a look at everything can tell. */
  *differing(seen: Parameters<typeof differing>[3]): ReturnType<typeof differing> {
    try {
      return yield* differing(this.#cache.db, this.#root, this.#finds(), seen);
    } catch (error) {
      if (!isDamaged(error) || this.#isShared) throw error;
      return undefined; // that look makes it again
    }
  }

  /** Where something changed that the system never names, given the places that a look leaves out. None when only a look at everything can tell. */
  unsaid = (left: Iterable<string>): ReturnType<typeof unsaid> =>
    unsaid(this.#cache.db, this.#root, this.#finds(), left);

  /** Takes in only what changed at these places. None when only a look at everything can tell. */
  lookSome = (named: Named): Steps<Taken | undefined> => takingSome(this.#cache.db, this.#root, this.#finds(), named);

  /** Answers from what was taken in last. An answer never mixes two versions. */
  ask = <Of>(question: (now: Now) => Of): Of => this.#sound(() => this.#read(question));

  /** The same for a question that also does something, so nobody asks it twice. */
  askOnce<Of>(question: (now: Now) => Of): Of {
    try {
      return this.#read(question);
    } catch (error) {
      if (!isDamaged(error) || this.#isShared) throw error;
      this.#again();
      throw renewed();
    }
  }

  /** The version that was taken in last, by this program or another one. */
  version = (): string => this.#sound(() => this.#cache.db.read(() => versionOf(this.#cache.db)));

  /** Whether extensions, or files that they bring, are others than when somebody looked last. */
  isOtherInstalled = (): boolean => this.#sound(() => isOtherInstalled(this.#cache.db, this.#root, this.#finds()));

  /** Whether that is a version of this very cache, and nothing that was in it is missing. */
  isSince = (version: string): boolean =>
    this.#sound(() => this.#cache.db.read(() => isSince(this.#cache.db, version)));

  /** Whether nobody has looked at its files yet, since its cache was made. */
  isNew = (): boolean => this.#sound(() => isEmpty(this.#cache.db));

  /** How many bytes nobody has read yet of files that now have these sizes and dates. */
  unreadBytes = (files: Parameters<typeof unreadBytes>[1]): number =>
    this.#sound(() => unreadBytes(this.#cache.db, files));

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

  /** Whether nobody can ask it anything any more. */
  get isClosed(): boolean {
    return !this.#cache.db.isOpen;
  }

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
