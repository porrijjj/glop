/** Has the forks taken in that are due because the work below them changed, while nobody waits for it. */
import type { Project } from '#backend/cache/project.ts';
import { takeForks } from '#backend/cache/take-forks.ts';
import type { OneLine } from './one-line.ts';

export class ForksDue {
  readonly #project: Project;
  readonly #line: OneLine;
  readonly #tell: Parameters<typeof takeForks>[2];
  #last: Promise<unknown> = Promise.resolve();
  #isClosed = false;

  constructor(project: Project, line: OneLine, tell: Parameters<typeof takeForks>[2]) {
    this.#project = project;
    this.#line = line;
    this.#tell = tell;
  }

  /** Takes in all that are due, a few at a time, so that others have a turn in between. Gives the version with them, if there were any. */
  async all(): Promise<string | undefined> {
    let version: string | undefined;
    while (!this.#isClosed) {
      const next = await takeForks(this.#project.taking, this.#line.for('forks'), this.#tell);
      if (next === undefined) break;
      version = next;
    }
    return version;
  }

  /** The same once whoever is at it is done. What couldn't be done stays due, and the next look starts it again. */
  soon(): void {
    this.#last = this.#last.then(() => this.all()).catch(() => {});
  }

  async close(): Promise<void> {
    this.#isClosed = true;
    await this.#last;
  }
}
