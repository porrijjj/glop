/** Looks at the files of one project and takes in what changed. */
import type { Names } from '#backend/files/look-some.ts';
import { atOnce, type Steps } from '#backend/cache/database.ts';
import type { Project } from '#backend/cache/project.ts';
import { changesOf } from '#backend/files/lock.ts';
import { eventsAside, lookAside } from '#backend/files/look.ts';
import { settleFirst } from '#backend/files/save.ts';
import { besideLarge, inTurns } from './patience.ts';

/** How often it looks again because somebody took in something newer meanwhile. */
const TRIES = 3;

/** What somebody knows after a look at everything. */
export interface Looked {
  readonly version: string;
  /** How often a Glopper had changed the project before. */
  readonly changes: number;
}

export interface Wants {
  /** Where the system said that something changed. That is taken in before everything else. */
  readonly names?: Names | undefined;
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
  /** Whether the first look finds every event that somebody corrected or damaged. */
  readonly isThorough: boolean;
  /** Whether nobody else asks this project anything, so that taking in can rest halfway. */
  readonly isAlone: boolean;
}

export class Looking implements Looker {
  readonly #project: Project;
  readonly #folder: string;
  readonly #options: LookingOptions;
  /** In the order they began. */
  readonly #walks = new Set<Walk>();
  #last: Promise<unknown> = Promise.resolve();

  constructor(project: Project, folder: string, options: LookingOptions) {
    this.#project = project;
    this.#folder = folder;
    this.#options = options;
  }

  /** Only one takes in something at a time, since all use the same connection. */
  #inLine<Of>(work: () => Promise<Of>): Promise<Of> {
    const mine = this.#last.then(work);
    this.#last = mine.catch(() => {});
    return mine;
  }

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
      const taken = await besideLarge((contents) => this.#done(this.#project.lookSome({ names, contents })));
      if (taken) this.#tell(taken.before, taken.version);
      return taken?.version;
    });
  }

  async all({ names, tell, isLocked = false }: Wants = {}): Promise<Looked> {
    if (names && names.size > 0 && !tell) await this.some(names);
    for (let tries = 0; tries < TRIES; tries += 1) {
      const looked = await this.#once(tell, isLocked);
      if (looked) return looked;
    }
    return this.#inLine(() => {
      const before = this.#project.version();
      this.#project.look();
      const version = this.#project.version();
      this.#tell(before, version);
      return Promise.resolve({ version, changes: -1 }); // nobody counted, so the next change looks again
    });
  }

  async #once(tell: Wants['tell'], isLocked: boolean): Promise<Looked | undefined> {
    const count = () => {
      if (isLocked) return -1;
      settleFirst(this.#folder);
      return changesOf(this.#folder);
    };
    const changes = count();
    const walk: Walk = { since: this.#project.version(), names: new Map(), newer: undefined };
    this.#walks.add(walk);
    try {
      const look = await lookAside(this.#folder);
      const isFirst = tell !== undefined && (this.#options.isThorough || this.#project.isNew());
      const events = isFirst ? await eventsAside(this.#folder, look.files) : undefined;
      // Half of what is there can be from before a change that came meanwhile
      if (count() !== changes) return undefined;
      return await this.#inLine(() => this.#take(walk, { ...look, ...(events && { events }) }, changes, tell));
    } finally {
      this.#walks.delete(walk);
    }
  }

  async #take(
    walk: Walk,
    look: Awaited<ReturnType<typeof lookAside>>,
    changes: number,
    tell: Wants['tell'],
  ): Promise<Looked | undefined> {
    if (walk.newer) return walk.newer;
    const { since, names } = walk;
    const seen = { ...look, since, names };
    // Nobody asks anything before the first look is over
    const version = tell
      ? await inTurns(this.#project.lookInSteps(seen), tell)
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
