/** Whoever looks at the files of each open project: a thread of its own, or this one. */
import type { Finds } from '#backend/cache/from.ts';
import type { Project } from '#backend/cache/project.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Names } from '#backend/files/names.ts';
import type { Outside } from '#backend/files/outside.ts';
import { Stopped } from '#backend/files/thread.ts';
import type { Hears } from './hearing.ts';
import { type Looked, type Looker, Looking, type Wants } from './looking.ts';
import { LookingApart } from './looking-apart.ts';
import { outsideFor } from './outside-for.ts';

/** A project that is open, or that somebody opens. */
export interface Open {
  readonly project: Project;
  readonly folder: string;
}

export interface LookersOptions {
  /** Whether the first look at each project also finds events that somebody corrected or damaged. */
  readonly isThorough?: boolean;
  /** The program of a thread that looks at one project. Without one, whoever asks waits for it. */
  readonly thread?: string | undefined;
  /** The folder of whoever uses this computer. Without it, nobody can name a file outside of a project in a change. */
  readonly home?: string | undefined;
}

/** None from a thread that ended. */
async function unlessStopped<Of>(ask: () => Promise<Of> | undefined): Promise<Of | undefined> {
  try {
    return await ask();
  } catch (error) {
    if (!(error instanceof Stopped)) throw error;
    return undefined;
  }
}

export class Lookers {
  readonly #isThorough: boolean;
  readonly #thread: string | undefined;
  readonly #home: string | undefined;
  readonly #finds: Finds;
  readonly #all = new Map<string, Looker>();
  #isClosed = false;

  constructor(finds: Finds, { isThorough = false, thread, home }: LookersOptions = {}) {
    this.#finds = finds;
    this.#isThorough = isThorough;
    this.#thread = thread;
    this.#home = home;
  }

  #lookerFor({ project, folder }: Open): Looker {
    const { id } = project;
    if (project.isClosed) throw new Stopped('The project was closed'); // a new thread would open its cache again
    const known = this.#all.get(id);
    if (known && !(known instanceof LookingApart && known.isOver)) return known;
    const isThorough = this.#isThorough;
    const looker =
      this.#thread === undefined
        ? new Looking(project, { isThorough, isAlone: false })
        : new LookingApart(this.#thread, { id, folder, isThorough }, this.#finds);
    this.#all.set(id, looker);
    return looker;
  }

  /** What a change knows of the folders outside of its project. */
  outsideOf = (open: Open): Outside | undefined =>
    this.#home === undefined ? undefined : outsideFor(open.project.taking, this.#home);

  /** Hears from the system what changes in a project. */
  hear = (open: Open): Hears => this.#lookerFor(open).hear();

  /** Hears everything that changed until now. Gives what `Looked` says, or none when only a look at everything can tell. */
  untilNow = (open: Open): Promise<number | undefined> =>
    unlessStopped(() => {
      const looker = this.#lookerFor(open);
      return looker instanceof LookingApart ? looker.untilNow() : undefined;
    });

  /** Takes in everything that changed, and gives the version there is then. Another thread takes over from one that ended. */
  async all(open: Open, wants?: Wants): Promise<Looked> {
    const look = () => {
      this.goOn();
      return this.#lookerFor(open).all(wants);
    };
    try {
      return await look();
    } catch (error) {
      if (error instanceof Stopped) return look();
      throw error;
    }
  }

  /** Takes in only what changed at these places. None when only a look at everything can tell. */
  some = (open: Open, names: Names, isShown?: boolean): Promise<string | undefined> =>
    unlessStopped(() => this.#lookerFor(open).some(names, isShown));

  /** Lets go of a project that is closed. */
  async leave(id: string): Promise<void> {
    const looker = this.#all.get(id);
    this.#all.delete(id);
    await looker?.close();
  }

  /** Nothing begins any more once this is closed. */
  goOn(): void {
    if (this.#isClosed) throw new Refused('Glopper is shutting down');
  }

  close(): void {
    this.#isClosed = true;
    for (const id of this.#all.keys()) void this.leave(id);
  }
}
