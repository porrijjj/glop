/** Looks at the files of projects no more often than needed. In a large one a look takes long. */
import type { Seen } from '#backend/cache/from.ts';
import type { Now } from '#backend/cache/now.ts';
import type { Project } from '#backend/cache/project.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Change } from '#backend/files/change.ts';
import { changesOf } from '#backend/files/lock.ts';
import { lookAgain, lookAside } from '#backend/files/look.ts';
import { change } from '#backend/files/save.ts';
import { inTurns } from './patience.ts';

/** How often it looks again because somebody took in something newer meanwhile. */
const TRIES = 3;

interface Looked extends Seen {
  /** How often a glop had changed the project before. */
  readonly changes: number;
}

export class Looks {
  /** What the last one saw of each project. */
  readonly #seen = new Map<string, Looked>();
  #isClosed = false;

  /**
   * Takes in what changed, and gives the version there is then. Everything else goes on while it looks. With `tell`, it is the
   * first look, and all of it goes on beside everything else.
   */
  async aside(project: Project, folder: string, tell?: (share: number) => void): Promise<string> {
    for (let tries = 0; tries < TRIES; tries += 1) {
      const changes = changesOf(folder);
      const before = project.version();
      const files = await lookAside(folder);
      this.#goOn();
      const seen = { files, since: before };
      const since = tell
        ? await inTurns(project.lookFirst(seen), (share) => {
            this.#goOn();
            tell(share);
          })
        : project.look(seen);
      if (since === undefined) continue;
      this.#seen.set(project.id, { files, since, changes });
      return since;
    }
    this.#seen.delete(project.id);
    project.look();
    return project.version();
  }

  /**
   * Changes a project right after a look at it. It looks again only when a glop has changed something since. Gives the version
   * with the change in it, or none when only another look can tell.
   */
  change<Of>(
    project: Project,
    folder: string,
    work: (now: Now, all: Change) => Of,
  ): { readonly answer: Of; readonly version: string | undefined } {
    const last = this.#seen.get(project.id);
    const { answer, all, seen } = change(folder, (collected, changes) => {
      const still = last?.changes === changes ? last : undefined;
      if (!still) project.look();
      return { answer: project.askOnce((now) => work(now, collected)), all: collected, seen: still };
    });
    if (!seen) return { answer, version: undefined };
    const places = [...all.writes, ...all.copies].map(({ place }) => place);
    return { answer, version: project.look({ files: lookAgain(folder, seen.files, places), since: seen.since }) };
  }

  #goOn(): void {
    if (this.#isClosed) throw new Refused('glop is about to end');
  }

  close(): void {
    this.#isClosed = true;
  }
}
