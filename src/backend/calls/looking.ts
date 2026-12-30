/** Looks at the files of one project and takes in what changed. */
import type { Names } from '#backend/files/names.ts';
import { atOnce, type Steps } from '#backend/cache/database.ts';
import type { Project } from '#backend/cache/project.ts';
import { Done } from '#backend/files/done.ts';
import { settledChanges, settleFirst } from '#backend/files/save.ts';
import { storageOf } from '#backend/storage/storage-of.ts';
import { eventsOf, wholeOf } from '#backend/storage/whole.ts';
import { expectAll, takenFirst, textsOf } from './first-look.ts';
import { Hearing, type Hears } from './hearing.ts';
import { besideLarge, inTurns } from './patience.ts';

/** How often it looks again because somebody took in something newer meanwhile. */
const TRIES = 3;

/**
 * Events never change by themselves, and asking for the size and date of all of them takes long. So that is only done after
 * the system lost something, and otherwise this often, for those that somebody corrected without anybody hearing of it.
 */
const RARELY = 10 * 60_000;

/** What somebody knows after a look at everything. */
export interface Looked {
  readonly version: string;
  /** How often a Glopper had changed the project before. */
  readonly changes: number;
}

export interface Wants {
  /** Where the system said that something changed. That is taken in before everything else. */
  readonly names?: Names | undefined;
  /** Whether the system said more than that, and nobody knows what. */
  readonly isLost?: boolean;
  /** Hears how much of it is done. It is for the first look, which also finds events that somebody corrected. */
  readonly tell?: ((share: number) => void) | undefined;
  /** Nobody else can change the project now, and whoever asks saw to it that no change is left halfway. */
  readonly isLocked?: boolean;
}

/** Whoever looks at the files of a project, in this thread or in another one. */
export interface Looker {
  /** Takes in everything that changed. */
  all: (wants?: Wants) => Promise<Looked>;
  /** Takes in only what changed at these places, and gives the version with that. None when only `all` can tell. */
  some: (names: Names) => Promise<string | undefined>;
  /** Hears what changes from now on. A look waits until that has begun, so it misses nothing. */
  hear: () => Hears;
  /** Resolves once nothing here holds the project any more. */
  close: () => Promise<void>;
}

/** Somebody who goes through all files right now. */
interface Walk {
  /** The version there was when it began, or since somebody here took in more. */
  since: string;
  /** Where something changed since then. */
  readonly names: Map<string, boolean>;
  /** What one that began later has found. */
  newer: Looked | undefined;
}

interface LookingOptions {
  /** Whether it also finds every event that somebody corrected or damaged. */
  readonly isThorough: boolean;
  /** Whether nobody else asks this project anything, so that taking in can rest halfway. */
  readonly isAlone: boolean;
}

export class Looking implements Looker {
  readonly #project: Project;
  readonly #folder: string;
  readonly #storage: ReturnType<typeof storageOf>;
  readonly #options: LookingOptions;
  #hearing: Hearing | undefined;
  /** In the order they began. */
  readonly #walks = new Set<Walk>();
  #last: Promise<unknown> = Promise.resolve();
  /** When it last looked at the events too. */
  #compared = -RARELY;
  /** What the last look left out, where the system doesn't name every change. */
  #left = new Set<string>();

  constructor(project: Project, folder: string, options: LookingOptions) {
    this.#project = project;
    this.#folder = folder;
    this.#storage = storageOf(folder);
    this.#options = options;
  }

  hear(wants?: ConstructorParameters<typeof Hearing>[1]): Hearing {
    this.#hearing = new Hearing(this.#storage, wants);
    return this.#hearing;
  }

  /** Only one takes in something at a time, since all use the same connection. */
  readonly #inLine = <Of>(work: () => Of | Promise<Of>): Promise<Of> => {
    const mine = this.#last.then(work);
    this.#last = mine.catch(() => {});
    return mine;
  };

  /** Nobody can ask for it while somebody takes in something. */
  #version = (): Promise<string> => this.#inLine(() => this.#project.version());

  /** While others ask the same project, nobody may ask anything halfway. */
  #done = <Of>(steps: Steps<Of>): Of | Promise<Of> => (this.#options.isAlone ? inTurns(steps) : atOnce(steps));

  /** What the others see by now is older than this version only where they hear of it. */
  #tell(before: string, version: string): void {
    for (const walk of this.#walks) if (walk.since === before) walk.since = version;
  }

  some(names: Names): Promise<string | undefined> {
    for (const walk of this.#walks)
      for (const [name, isMoved] of names) walk.names.set(name, isMoved || walk.names.get(name) === true);
    return this.#inLine(async () => {
      settleFirst(this.#folder);
      const taken = await besideLarge((contents) => this.#done(this.#project.lookSome({ names, contents })));
      for (const place of await this.#storage.left(names)) this.#left.add(place);
      if (taken) this.#tell(taken.before, taken.version);
      return taken?.version;
    });
  }

  /** Where something changed that the system never names. None when only `all` can tell. */
  unsaid = (): Promise<Names | undefined> => this.#inLine(() => this.#project.unsaid(this.#left));

  async all({ names, tell, ...how }: Wants = {}): Promise<Looked> {
    await this.#hearing?.begun;
    if (names && names.size > 0 && !tell) await this.some(names);
    const done = tell && new Done(tell); // one for all tries, so that it never falls
    for (let tries = 0; tries < TRIES; tries += 1) {
      const looked = await this.#once(how, { done, isLast: tries === TRIES - 1 });
      if (looked) return looked;
    }
    return this.#inLine(async () => {
      const before = this.#project.version();
      const seen = await wholeOf(this.#storage);
      // Another Glopper can have taken in something newer just now
      if (this.#project.look({ ...seen, since: before }) === undefined) this.#project.look();
      this.#left = new Set(seen.left);
      const version = this.#project.version();
      this.#tell(before, version);
      return { version, changes: -1 }; // nobody counted, so the next change looks again
    });
  }

  /** Whether this look also has to find events that are others now. */
  #isEach({ isLost = false, isLocked = false }: Wants, isFirst: boolean): boolean {
    if (isFirst && this.#project.isNew()) return true;
    const isLate = performance.now() - this.#compared >= RARELY;
    return this.#options.isThorough && !isLocked && (isLost || isLate);
  }

  /** `done` is only there for a first look. */
  async #once(
    wants: Wants,
    { done, isLast }: { readonly done: Done | undefined; readonly isLast: boolean },
  ): Promise<Looked | undefined> {
    const { isLocked = false } = wants;
    const count = () => (isLocked ? -1 : settledChanges(this.#folder));
    const changes = count();
    const began = performance.now();
    const walk = await this.#inLine(() => {
      const begun: Walk = { since: this.#project.version(), names: new Map(), newer: undefined };
      this.#walks.add(begun); // at once, so that it hears of whatever anybody takes in from here on
      return begun;
    });
    try {
      const seen = await wholeOf(this.#storage, done?.searched);
      const isEach = this.#isEach(wants, done !== undefined);
      const first = done && { project: this.#project, folder: this.#folder, files: seen.files, done };
      if (first) await expectAll(first, isEach);
      if (isEach && !done) await this.#only(seen); // the events take as long again, and most changes show by now
      const events = isEach ? await eventsOf(this.#storage, seen.files, (many) => done?.did('asked', many)) : undefined;
      const isOld = count() !== changes;
      const all = { ...seen, ...(events && { events }) };
      const version = done ? undefined : await this.#only(all); // looks again at each place, so it can be old
      // Otherwise half of what is there can be from before that change. Whoever counts knows, also after the last time
      if (version === undefined && isOld && !isLast) return undefined;
      const texts = first && (await textsOf(first));
      const read = { ...all, ...(texts && { texts }) };
      const looked =
        version === undefined ? await this.#inLine(() => this.#take(walk, read, changes, done)) : { version, changes };
      if (looked && events) this.#compared = began;
      if (looked)
        await this.#inLine(async () => {
          this.#left = new Set([...seen.left, ...(await this.#storage.left(walk.names))]);
        });
      return looked;
    } finally {
      this.#walks.delete(walk);
    }
  }

  /** Takes in only what isn't what was known, so that others have a turn in between. None when that isn't enough. */
  async #only(look: Parameters<Project['differing']>[0]): Promise<string | undefined> {
    const names = await inTurns(this.#project.differing(look), { inLine: this.#inLine });
    return names?.size === 0 ? this.#version() : names && this.some(names);
  }

  async #take(
    walk: Walk,
    look: Omit<Parameters<Project['lookInSteps']>[0], 'since' | 'names'>,
    changes: number,
    done: Done | undefined,
  ): Promise<Looked | undefined> {
    if (walk.newer) return walk.newer;
    const { since, names } = walk;
    const seen = { ...look, since, names };
    const version = done
      ? await takenFirst(this.#project, seen, done)
      : await besideLarge((contents) => this.#done(this.#project.lookInSteps({ ...seen, contents })));
    if (version === undefined) return undefined;
    const looked = { version, changes };
    for (const other of this.#walks) {
      if (other === walk) break;
      other.newer = looked;
    }
    this.#tell(since, version);
    return looked;
  }

  async close(): Promise<void> {
    await this.#last;
  }
}
