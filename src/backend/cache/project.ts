/** A project as the cache knows it, open for as many questions as somebody has. */
import { onPage } from '#backend/rules/sentence.ts';
import { storageOf } from '#backend/storage/storage-of.ts';
import { differing } from './differing.ts';
import type { Finds } from './from.ts';
import type { Taking } from './how.ts';
import { forget, keepWebsites, measuring, type Website } from './measuring.ts';
import { isEmpty, isSince, versionOf } from './notes.ts';
import { type Now, nowOf } from './now.ts';
import { type Cache, openCache } from './opening.ts';
import { doubt, isOtherInstalled, unreadBytes, unsaid } from './unsaid.ts';

export class Project {
  readonly id: string;
  readonly storage: Taking['storage'];
  readonly #root: string;
  readonly #finds: Finds;
  readonly #say: Now['say'];
  readonly #cache: Cache;
  #now: Now | undefined;

  /** `id` is what it is called in addresses, and `say` is for whoever asks. A damaged cache fails, and `Opened` makes it again. */
  constructor(id: string, root: string, finds: Finds, say: Now['say'] = onPage) {
    this.id = id;
    this.storage = storageOf(root);
    this.#root = root;
    this.#finds = finds;
    this.#say = say;
    this.#cache = openCache(root);
  }

  /** What whoever takes in something needs. */
  get taking(): Taking {
    return { db: this.#cache.db, root: this.#root, installed: this.#finds(), storage: this.storage };
  }

  /** Where the files aren't what was taken in, given what somebody saw. None when only a look at everything can tell. */
  differing = (seen: Parameters<typeof differing>[1], most?: number): ReturnType<typeof differing> =>
    differing(this.taking, seen, most);

  /** Where something changed that the system never names, given the places that a look leaves out. None when only a look at everything can tell. */
  unsaid = (left: Iterable<string>): ReturnType<typeof unsaid> => unsaid(this.taking, left);

  /** Answers from what was taken in last. An answer never mixes two versions. */
  ask = <Of>(question: (now: Now) => Of): Of => this.#cache.db.read(() => question(this.#asNow()));

  /** The version that was taken in last, by this program or another one. */
  version = (): string => this.#cache.db.read(() => versionOf(this.#cache.db));

  /** Whether extensions, or files that they bring, are others than when somebody looked last. */
  isOtherInstalled = (): boolean => isOtherInstalled(this.taking);

  /** Whether that is a version of this very cache, and nothing that was in it is missing. */
  isSince = (version: string): boolean => this.#cache.db.read(() => isSince(this.#cache.db, version));

  /** Whether nobody has looked at its files yet, since its cache was made. */
  isNew = (): boolean => isEmpty(this.#cache.db);

  /** How many bytes nobody has read yet of files that now have these sizes and dates. */
  unreadBytes = (files: Parameters<typeof unreadBytes>[1]): number => unreadBytes(this.#cache.db, files);

  /** Measures the files that nobody has measured yet, one with each step, and says at the end whether that was all of them. */
  *measure(): ReturnType<typeof measuring> {
    return yield* measuring(
      this.ask((now) => now),
      this.taking,
    );
  }

  /** Keeps what websites say, by the links that lead there. */
  learn = (all: ReadonlyMap<string, Website>): void => keepWebsites(this.#cache.db, this.#root, all);

  /** Has these files read again the next time somebody takes them in, whatever their size and date say. */
  doubt = (places: Iterable<string>): void => doubt(this.#cache.db, places);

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
