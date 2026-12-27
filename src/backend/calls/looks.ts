/** Looks at the files of projects no more often than needed. In a large one a look takes long. */
import type { Seen } from '#backend/cache/from.ts';
import type { Now } from '#backend/cache/now.ts';
import type { Project } from '#backend/cache/project.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Change } from '#backend/files/change.ts';
import type { Fingerprints } from '#backend/files/fingerprints.ts';
import { changesOf } from '#backend/files/lock.ts';
import { eventsAside, lookAgain, lookAside } from '#backend/files/look.ts';
import { changeAside, settleFirst } from '#backend/files/save.ts';
import { besideLarge, inTurns, patiently } from './patience.ts';

/** How often it looks again because somebody took in something newer meanwhile. */
const TRIES = 3;
/** For how long a change waits for those of others. */
const LONGEST = 30_000;

interface Looked extends Seen {
  /** How often a Glopper had changed the project before. */
  readonly changes: number;
}

/** What somebody wants to know of a project, from one version of it. */
export type Question<Of> = (now: Now) => Of;

/** What changes a project, given it as it is then. */
export type Work<Of> = (now: Now, all: Change) => Of;

interface Saved<Of> {
  readonly answer: Of;
  readonly all: Change;
  /** What was known right before. None when somebody else changed something since. */
  readonly seen: Seen | undefined;
}

export class Looks {
  /** What the last one saw of each project. */
  readonly #seen = new Map<string, Looked>();
  readonly #isThorough: boolean;
  #isClosed = false;

  /** A thorough one also finds events that somebody corrected or damaged, with the first look at each project. */
  constructor({ isThorough = false } = {}) {
    this.#isThorough = isThorough;
  }

  /**
   * Takes in what changed, and gives the version there is then. Everything else goes on while it looks. With `tell`, it is the
   * first look, and all of it goes on beside everything else.
   */
  async aside(project: Project, folder: string, tell?: (share: number) => void): Promise<string> {
    for (let tries = 0; tries < TRIES; tries += 1) {
      settleFirst(folder);
      const changes = changesOf(folder);
      const before = project.version();
      const look = await lookAside(folder);
      const events = tell && (this.#isThorough || project.isNew()) ? await eventsAside(folder, look.files) : undefined;
      this.#goOn();
      // Half of what is there can be from before a change that came meanwhile
      settleFirst(folder);
      if (changesOf(folder) !== changes) continue;
      const seen = { ...look, since: before, ...(events && { events }) };
      const since = tell
        ? await inTurns(project.lookFirst(seen), (share) => {
            this.#goOn();
            tell(share);
          })
        : await this.#beside(project, seen);
      if (since === undefined) continue;
      this.#seen.set(project.id, { ...look, since, changes });
      return since;
    }
    this.#seen.delete(project.id);
    project.look();
    return project.version();
  }

  /**
   * Changes a project right after a look at it, while everything else goes on. It looks again only when a Glopper has
   * changed something since, and lets others change the project meanwhile. After a few times it no longer does, so that
   * its turn comes. Once this gives something, that is saved, so only `follow` may be tried again from then on.
   */
  async save<Of>(project: Project, folder: string, work: Work<Of>, fingerprints?: Fingerprints): Promise<Saved<Of>> {
    for (let tries = 1; ; tries += 1) {
      const isLast = tries === TRIES;
      const saved = await patiently(() => this.#save(project, folder, work, { fingerprints, isLast }), LONGEST);
      if (saved) return saved;
      await patiently(() => this.aside(project, folder));
    }
  }

  /** None when somebody else has changed something since the last look, and nothing was saved. */
  #save<Of>(
    project: Project,
    folder: string,
    work: Work<Of>,
    { fingerprints, isLast }: { readonly fingerprints: Fingerprints | undefined; readonly isLast: boolean },
  ): Promise<Saved<Of> | null> {
    this.#goOn();
    const last = this.#seen.get(project.id);
    return changeAside(
      folder,
      (all, changes) => {
        const seen = last?.changes === changes ? last : undefined;
        if (!seen) {
          if (!isLast) return null;
          project.look();
        }
        const answer = project.askOnce((now) => {
          all.refuseShut(now.shut); // or the work is refused for what only seems to be missing
          const saved = work(now, all);
          all.refuseShut(now.shut);
          return saved;
        });
        return { answer, all, seen };
      },
      fingerprints,
    );
  }

  /** Takes in what was saved. Gives the version with that in it, or none when only another look can tell. */
  follow(project: Project, folder: string, { all, seen }: Saved<unknown>): Promise<string | undefined> | undefined {
    if (!seen) return undefined;
    const places = [...all.writes, ...all.copies].map(({ place }) => place);
    return this.#beside(project, { ...lookAgain(folder, seen, places), since: seen.since });
  }

  #beside = (project: Project, seen: Seen): Promise<string | undefined> =>
    besideLarge(
      (contents) => project.look({ ...seen, contents }),
      () => {
        this.#goOn();
      },
    );

  /** Forgets what is in a project that is closed. That is much in a large one. */
  leave(id: string): void {
    this.#seen.delete(id);
  }

  #goOn(): void {
    if (this.#isClosed) throw new Refused('Glopper is shutting down');
  }

  close(): void {
    this.#isClosed = true;
  }
}
