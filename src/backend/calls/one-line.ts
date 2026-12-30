/** Lets only one use the cache of a project at a time, since all here use the same connection. */
import { Contents } from '#backend/cache/contents.ts';
import { atOnce, type Steps } from '#backend/cache/database.ts';
import type { How } from '#backend/cache/how.ts';
import type { Done } from '#backend/files/done.ts';
import { besideLarge, inTurns } from './patience.ts';

export class OneLine implements How {
  readonly #isAlone: boolean;
  #last: Promise<unknown> = Promise.resolve();

  /** `isAlone` is whether nobody else asks the project anything, so that a change can rest halfway. */
  constructor(isAlone: boolean) {
    this.#isAlone = isAlone;
  }

  ask = <Of>(work: () => Of | Promise<Of>): Promise<Of> => {
    const mine = this.#last.then(work);
    this.#last = mine.catch(() => {});
    return mine;
  };

  /** Everybody else has a turn while it waits for a large file. */
  change = <Of>(steps: (contents: Contents) => Steps<Of>): Promise<Of> =>
    besideLarge((contents) => this.ask(() => (this.#isAlone ? inTurns(steps(contents)) : atOnce(steps(contents)))));

  /** The same for a first look. Until that is over, the project shows at most what was known last, so it reads large files at once. */
  atFirst = (done: Done): How => ({
    ask: this.ask,
    change: (steps) => this.ask(() => inTurns(steps(new Contents({ done })))),
  });

  /** For what only asks. Others have the cache between its steps. */
  inTurns = <Of>(steps: Steps<Of>): Promise<Of> => inTurns(steps, { inLine: this.ask });

  /** Resolves once nobody has it any more. */
  async isDone(): Promise<void> {
    await this.#last;
  }
}
