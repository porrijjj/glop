/** Looks at the files of projects, each beside everything else, and changes a project only right after a look at it. */
import type { Now } from '#backend/cache/now.ts';
import type { Change } from '#backend/files/change.ts';
import type { Fingerprints } from '#backend/files/fingerprints.ts';
import type { Line } from '#backend/files/line.ts';
import { changeAside } from '#backend/files/save.ts';
import type { Open, Lookers } from './lookers.ts';
import type { Looked, Wants } from './looking.ts';
import type { Due } from './due.ts';
import { byLatest, Outdated } from './latest.ts';
import { lineUp, stillWritten } from './patience.ts';

/** How often it looks again because somebody changed something meanwhile. */
const TRIES = 3;
/** How often it tries again because a file that it is about was another one than what is known. */
const OUTDATED = 5;
/** For how long a change waits for those of others. */
const LONGEST = 30_000;

/** What somebody wants to know of a project, from one version of it. */
export type Question<Of> = (now: Now) => Of;

/** What changes a project, given it as it is then. */
export type Work<Of> = (now: Now, all: Change) => Of;

export interface Saving {
  readonly fingerprints?: Fingerprints | undefined;
  /** Takes in what others changed since the last look, before it tries again. */
  readonly again: (isLocked: boolean) => Promise<unknown>;
}

export interface Saved<Of> {
  readonly answer: Of;
  readonly all: Change;
}

export class Looks {
  readonly lookers: Lookers;
  /** What the last look at everything saw of each project. */
  readonly #seen = new Map<string, Looked>();

  constructor(lookers: Lookers) {
    this.lookers = lookers;
  }

  /** Takes in everything that changed, and gives the version there is then. */
  async all(open: Open, wants?: Wants): Promise<string> {
    const looked = await this.lookers.all(open, wants);
    this.#seen.set(open.project.id, looked);
    return looked.version;
  }

  /** Takes in only what the system has named until now. None when only a look at everything can tell. */
  async named(open: Open, due: Due): Promise<string | undefined> {
    const changes = await this.lookers.untilNow(open);
    if (changes === undefined) return undefined;
    const version = await due.some(async (_, names) => names && (await this.lookers.some(open, names)));
    if (version !== undefined) this.#seen.set(open.project.id, { version, changes });
    return version;
  }

  /**
   * Changes a project right after a look at it, while everything else goes on. It looks again only when a Glopper has
   * changed something since, and lets others change the project meanwhile. After a few times it no longer does, so that
   * its turn comes. It also tries again when a file that it is about is another one than
   * anybody heard of. Once this gives something, that is saved, so only `follow` may be tried again from then on.
   */
  async save<Of>(open: Open, work: Work<Of>, { fingerprints, again }: Saving): Promise<Saved<Of>> {
    let outdated = 0;
    for (let tries = 1; ;) {
      const isLast = tries === TRIES;
      const saved = await lineUp(
        open.folder,
        (line) => this.#save(open, work, { line, fingerprints, again, isLast }),
        LONGEST,
      );
      if (saved instanceof Outdated) {
        outdated += 1;
        if (outdated === OUTDATED) throw stillWritten();
        if ((await this.lookers.some(open, saved.names)) === undefined) await this.all(open);
        continue;
      }
      if (saved) return saved;
      tries += 1;
      await again(false);
    }
  }

  /** None when somebody else has changed something since the last look. Nothing was saved then, nor when it is outdated. */
  #save<Of>(
    open: Open,
    work: Work<Of>,
    { line, fingerprints, again, isLast }: Saving & { readonly line: Line; readonly isLast: boolean },
  ): Promise<Saved<Of> | Outdated | null> {
    this.lookers.goOn();
    const { project, folder } = open;
    const last = this.#seen.get(project.id);
    const isOld = (changes: number | undefined) => last === undefined || last.changes !== changes;
    return changeAside(
      folder,
      (all, changes) => {
        if (isOld(changes) && !isLast) return null;
        const answer = project.askOnce((now) => {
          all.refuseShut(now.shut); // or the work is refused for what only seems to be missing
          const saved = byLatest(now, (latest) => work(latest, all));
          all.refuseShut(now.shut);
          return saved;
        });
        return { answer, all };
      },
      line,
      { fingerprints, first: (changes) => (isLast && isOld(changes) ? again(true) : undefined) },
    ).catch((error: unknown) => {
      if (error instanceof Outdated) return error;
      throw error;
    });
  }

  /** Takes in what was saved. Gives the version with that in it, or none when only a look at everything can tell. */
  follow(open: Open, { all }: Saved<unknown>): Promise<string | undefined> {
    this.lookers.goOn();
    return this.lookers.some(open, new Map([...all.writes, ...all.copies].map(({ place }) => [place, true])));
  }

  /** Lets go of a project that is closed. */
  async leave(id: string): Promise<void> {
    this.#seen.delete(id);
    await this.lookers.leave(id);
  }
}
