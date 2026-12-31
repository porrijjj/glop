/** Lets only one use the cache of a project at a time, since all here use the same connection, and the most urgent first. */
import { Contents } from '#backend/cache/contents.ts';
import { atOnce, type Steps } from '#backend/cache/database.ts';
import type { How } from '#backend/cache/how.ts';
import type { Done } from '#backend/files/done.ts';
import { besideLarge, inTurns } from './patience.ts';

/** What wants the cache, the most urgent first. Whoever has it already is never interrupted. */
const JOBS = [
  /** What somebody has on the screen. */
  'shown',
  /** What the system named, or somebody saved. */
  'named',
  /** Finding out where something changed. */
  'look',
  /** Taking in what a look found. */
  'found',
  /** The records that use something that changed. */
  'using',
] as const;
export type Job = (typeof JOBS)[number];

/** A place in line for one kind of job. */
export interface InLine extends How {
  readonly ask: <Of>(work: () => Of | Promise<Of>) => Promise<Of>;
  /** For what only asks. Others have the cache between its steps. */
  readonly inTurns: <Of>(steps: Steps<Of>) => Promise<Of>;
}

export class OneLine {
  readonly #isAlone: boolean;
  /** Those of each kind, in the order they came. */
  readonly #waiting: readonly (() => Promise<void>)[][] = JOBS.map(() => []);
  #isBusy = false;

  /** `isAlone` is whether nobody else asks the project anything, so that a change can rest halfway. */
  constructor(isAlone: boolean) {
    this.#isAlone = isAlone;
  }

  async #goOn(): Promise<void> {
    if (this.#isBusy) return;
    this.#isBusy = true;
    await Promise.resolve(); // so nothing begins before whoever wants it goes on
    const next = () => this.#waiting.find((all) => all.length > 0)?.shift();
    for (let work = next(); work; work = next()) await work();
    this.#isBusy = false;
  }

  readonly #ask = <Of>(job: Job, work: () => Of | Promise<Of>): Promise<Of> => {
    const { promise, resolve, reject } = Promise.withResolvers<Of>();
    this.#waiting[JOBS.indexOf(job)]?.push(() => Promise.try(work).then(resolve, reject));
    void this.#goOn();
    return promise;
  };

  for(job: Job): InLine {
    const ask = <Of>(work: () => Of | Promise<Of>) => this.#ask(job, work);
    const change = <Of>(steps: Steps<Of>) => (this.#isAlone ? inTurns(steps) : atOnce(steps));
    return {
      ask,
      // Everybody else has a turn while it waits for a large file
      change: <Of>(steps: (contents: Contents) => Steps<Of>) =>
        besideLarge((contents) => ask(() => change(steps(contents)))),
      inTurns: (steps) => inTurns(steps, { inLine: ask }),
    };
  }

  /** The same for a first look. Until that is over, the project shows at most what was known last, so it reads large files at once. */
  atFirst = (done: Done): How => {
    const { ask } = this.for('found');
    return { ask, change: (steps) => ask(() => inTurns(steps(new Contents({ done })))) };
  };

  /** Resolves once nobody has it any more. */
  isDone = (): Promise<void> => this.#ask('using', () => {});
}
