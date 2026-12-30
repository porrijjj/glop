/** Looks at the files of one project and takes in what changed. */
import type { Names } from '#backend/files/names.ts';
import type { Project } from '#backend/cache/project.ts';
import { type Taken, takeSome } from '#backend/cache/take-some.ts';
import { type Looks, type Seen, takeWhole } from '#backend/cache/take-whole.ts';
import { eventsOf, wholeOf } from '#backend/storage/whole.ts';
import { type Done, expectAll, firstDone } from './first-look.ts';
import { Hearing, type Hears } from './hearing.ts';
import { ForksDue } from './forks-due.ts';
import { type Job, OneLine } from './one-line.ts';
import { portionsOf } from './portions.ts';

/** How often it looks again because a Glopper changed something meanwhile. After that it takes in what it saw. */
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
  /**
   * Takes in only what changed at these places, and gives the version with that. None when only `all` can tell. What somebody
   * has on the screen `isShown` goes before everything else, unless it matters to more than that.
   */
  some: (names: Names, isShown?: boolean) => Promise<string | undefined>;
  /** Hears what changes from now on. A look waits until that has begun, so it misses nothing. */
  hear: () => Hears;
  /** Resolves once nothing here holds the project any more. */
  close: () => Promise<void>;
}

/** Somebody who goes through all files right now. */
interface Walk extends Looks {
  since: string;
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
  readonly #options: LookingOptions;
  #hearing: Hearing | undefined;
  /** In the order they began. */
  readonly #walks = new Set<Walk>();
  readonly #line: OneLine;
  readonly #forks: ForksDue;
  /** When it last looked at the events too. */
  #compared = -RARELY;
  readonly #going = new Set<Promise<unknown>>();
  /** What the last look left out, where the system doesn't name every change. */
  #left = new Set<string>();

  constructor(project: Project, folder: string, options: LookingOptions) {
    this.#project = project;
    this.#folder = folder;
    this.#options = options;
    this.#line = new OneLine(options.isAlone);
    this.#forks = new ForksDue(project, this.#line, this.#tell);
  }

  hear(wants?: ConstructorParameters<typeof Hearing>[1]): Hearing {
    this.#hearing = new Hearing(this.#project.storage, wants);
    return this.#hearing;
  }

  /** What the others see by now is older than this version only where they hear of it. */
  readonly #tell = ({ before, version, names }: Taken): void => {
    for (const walk of this.#walks) {
      if (walk.since === before) walk.since = version;
      for (const [name, isMoved] of names) walk.names.set(name, isMoved || walk.names.get(name) === true);
    }
  };

  /** Lets nobody close the project before this is over. */
  #during<Of>(work: () => Promise<Of>): Promise<Of> {
    const going = work().finally(() => this.#going.delete(going));
    this.#going.add(going);
    return going;
  }

  some = (names: Names, isShown = false): Promise<string | undefined> =>
    this.#some(names, isShown ? 'shown' : 'named', isShown);

  /** With `isFew`, also none when it matters to more than the records there. */
  #some = (names: Names, job: Job, isFew = false): Promise<string | undefined> =>
    this.#during(async () => {
      await this.#project.storage.settle();
      const taken = await takeSome(this.#project.taking, names, this.#line.for(job), { onTaken: this.#tell, isFew });
      for (const place of await this.#project.storage.left(names)) this.#left.add(place);
      if (this.#options.isThorough) this.#forks.soon();
      return taken?.version;
    });

  /** Where something changed that the system never names. None when only `all` can tell. */
  unsaid = (): Promise<Names | undefined> => this.#line.for('named').ask(() => this.#project.unsaid(this.#left));

  all = ({ names, tell, ...how }: Wants = {}): Promise<Looked> =>
    this.#during(async () => {
      await this.#hearing?.begun;
      if (names && names.size > 0 && !tell) await this.some(names);
      const done = firstDone(tell); // one for all tries, so that it never falls
      for (let tries = 1; ; tries += 1) {
        const looked = await this.#once(how, { done, isLast: tries === TRIES });
        if (looked) return how.isLocked === true ? looked : this.#withForks(looked); // others wait for the lock
      }
    });

  /** One that stays takes them in once it has answered. Any other would leave them to whoever asks next. */
  async #withForks(looked: Looked): Promise<Looked> {
    if (this.#options.isThorough) this.#forks.soon();
    else return { ...looked, version: (await this.#forks.all()) ?? looked.version };
    return looked;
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
    const count = () => (isLocked ? Promise.resolve(-1) : this.#project.storage.changes());
    const changes = await count();
    const began = performance.now();
    const walk = await this.#line.for('look').ask(() => {
      const begun: Walk = { since: this.#project.version(), names: new Map(), newer: undefined };
      this.#walks.add(begun); // at once, so that it hears of whatever anybody takes in from here on
      return begun;
    });
    try {
      const seen = await wholeOf(this.#project.storage, done?.searched);
      const isEach = this.#isEach(wants, done !== undefined);
      if (done) await expectAll({ project: this.#project, folder: this.#folder, files: seen.files, done }, isEach);
      if (isEach && !done) await this.#only(seen); // the events take as long again, and most changes show by now
      const events = isEach
        ? await eventsOf(this.#project.storage, seen.files, (many) => done?.did('asked', many))
        : undefined;
      const isOld = (await count()) !== changes;
      const all = { ...seen, ...(events && { events }) };
      const version = await (done ? this.#inPortions(all, done) : this.#only(all)); // looks again at each place, so it can be old
      // Otherwise half of what is there can be from before that change. Whoever counts knows, also after the last time
      if (version === undefined && isOld && !isLast) return undefined;
      const looked = version === undefined ? await this.#take(walk, all, changes, done) : { version, changes };
      if (events) this.#compared = began;
      this.#left = new Set(seen.left); // `some` adds to it from here on
      for (const place of await this.#project.storage.left(walk.names)) this.#left.add(place);
      return looked;
    } finally {
      this.#walks.delete(walk);
    }
  }

  /** Takes in only what isn't what was known, so that others have a turn in between. None when that isn't enough. */
  async #only(look: Parameters<Project['differing']>[0]): Promise<string | undefined> {
    const names = await this.#line.for('look').inTurns(this.#project.differing(look));
    return names?.size === 0 ? this.#line.for('look').ask(this.#project.version) : names && this.#some(names, 'found');
  }

  /**
   * The same for a first look, while everybody sees what was known last. So nobody minds seeing some of it before the rest, and
   * whatever is on the screen can be taken in between two portions. None for a new cache, where there is nothing to see yet, and
   * for a command, since a Glopper that is up to date can have the same cache and would show half of it.
   */
  async #inPortions(look: Parameters<Project['differing']>[0], done: Done): Promise<string | undefined> {
    if (this.#project.isNew() || !this.#options.isThorough) return undefined;
    const names = await this.#line.for('look').inTurns(this.#project.differing(look, Infinity));
    if (!names) return undefined;
    const portions = portionsOf(names);
    done.expect({ record: portions.reduce((sum, { count }) => sum + count, 0) });
    for (const { names: some, count } of portions) {
      if ((await this.#some(some, 'found', true)) === undefined) return undefined;
      done.did('record', count);
    }
    return this.#line.for('look').ask(this.#project.version);
  }

  async #take(walk: Walk, seen: Seen, changes: number, done: Done | undefined): Promise<Looked> {
    if (walk.newer) return walk.newer;
    // Until a first look is over, this project shows at most what was known last, so it reads large files at once
    const how = done ? this.#line.atFirst(done) : this.#line.for('found');
    const { before, version, again } = await takeWhole(this.#project.taking, seen, { looks: walk, how }, (many) =>
      done?.did('read', many),
    );
    this.#tell({ before, version, names: new Map() });
    const looked = await this.#onceMore(again, { version, changes });
    for (const other of this.#walks) {
      if (other === walk) break;
      other.newer = looked;
    }
    return looked;
  }

  /** Asks for these again. When others take in something newer there all the time, somebody looks again as soon as it is time. */
  async #onceMore(again: ReadonlySet<string>, looked: Looked): Promise<Looked> {
    if (again.size === 0) return looked;
    const version = await this.#some(new Map(Array.from(again, (place) => [place, true])), 'found');
    if (version !== undefined) return { ...looked, version };
    this.#hearing?.lose();
    return { ...looked, changes: -1 }; // so the next change looks again too
  }

  async close(): Promise<void> {
    await this.#forks.close();
    await Promise.allSettled(this.#going);
    await this.#line.isDone();
  }
}
