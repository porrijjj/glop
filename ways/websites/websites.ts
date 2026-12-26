/** Looks what websites say about the pages that records link to, each once, as soon as somebody sees such a link. */
import type { Here } from '#backend/calls/here.ts';
import { isSeen, type Website } from '#backend/calls/websites.ts';
import { find } from './find.ts';

/** How many it looks at once. */
const MANY = 4;
/** How long it collects what it found, so that the page doesn't draw everything again for each. */
const OFTEN = 300;
/** Until one that couldn't be reached is worth another try. */
const LATER = 10 * 60_000;

const keyOf = (project: string, link: string) => JSON.stringify([project, link]);

export class Websites {
  readonly #here: Here;
  readonly #find: typeof find;
  readonly #closed = new AbortController();
  /** Those somebody asked for, until they are kept or worth another try. */
  readonly #asked = new Set<string>();
  readonly #waiting: (() => Promise<void>)[] = [];
  readonly #found = new Map<string, Map<string, Website>>();
  #busy = 0;

  constructor(here: Here, how: typeof find = find) {
    this.#here = here;
    this.#find = how;
  }

  /** Gives whether a record of the project links there, and answers before anything is found. */
  async look(project: string, link: string): Promise<boolean> {
    if (!this.#here.ids.includes(project)) return false;
    const key = keyOf(project, link);
    if (this.#asked.has(key)) return true;
    const seen = await isSeen(this.#here, project, link);
    if (seen !== false || this.#asked.has(key)) return seen !== undefined;
    this.#asked.add(key);
    this.#waiting.push(async () => {
      try {
        this.#keep(project, link, await this.#find(link, this.#closed.signal));
      } catch {
        setTimeout(() => this.#asked.delete(key), LATER).unref(); // nobody has to hear of it, since the link still works
      }
    });
    this.#next();
    return true;
  }

  #next(): void {
    while (this.#busy < MANY) {
      const work = this.#closed.signal.aborted ? undefined : this.#waiting.shift();
      if (!work) return;
      this.#busy += 1;
      void work().finally(() => {
        this.#busy -= 1;
        this.#next();
      });
    }
  }

  #keep(project: string, link: string, website: Website): void {
    const all = this.#found.get(project) ?? new Map<string, Website>();
    if (all.size === 0) setTimeout(() => this.#save(project), OFTEN).unref();
    this.#found.set(project, all.set(link, website));
  }

  #save(project: string): void {
    const all = this.#found.get(project);
    this.#found.delete(project);
    if (!all || this.#closed.signal.aborted) return;
    this.#here
      .learn(project, all)
      .catch((error: unknown) => {
        console.error(project, error);
      })
      .finally(() => {
        for (const link of all.keys()) this.#asked.delete(keyOf(project, link));
      });
  }

  close(): void {
    this.#closed.abort();
  }
}
