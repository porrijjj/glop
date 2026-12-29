/** Keeps a Glopper running for as long as the app is open. Without one, nothing keeps what somebody writes. */
import { join } from 'node:path';
import { app } from 'electron';
import { onceStarted, servedOn, type Serving, startServing, tell } from '#ways/for-app.ts';

/** One that is gone again within this long would only go on doing so. */
const SOON = 10_000;

export class Keeper {
  readonly #home: string;
  /** Where it was last, for when nobody can read that any more. */
  #at: Serving | undefined;
  #last = -SOON;
  #isWatching = false;
  #isLeaving = false;
  #isThere = false;
  /** The origin of the last one that answered. */
  #origin: string | undefined;

  constructor(home: string) {
    this.#home = home;
    app.once('will-quit', () => {
      this.#isLeaving = true;
    });
  }

  start = (): Promise<void> => {
    // What Node starts inherits every pipe that is open for others at that moment. If Glopper kept the one to the page,
    // nobody would hear that the page has crashed. This program hands on none of them
    return startServing(this.#home, [join(process.resourcesPath, '../bin/glopper.exe'), '--apart']);
  };

  async #serving(): Promise<Serving | undefined> {
    this.#at = await servedOn(this.#home);
    return this.#at;
  }

  /** The one at this address has just answered. */
  answers(address: string): void {
    this.#origin = new URL(address).origin;
    this.#isThere = true;
  }

  /**
   * Whether an address is one of the Glopper that is running, for whoever has to know that at once. None is from when that one
   * has ended until the next one answers, since another program could have its port by then.
   */
  isAt(address: string): boolean {
    return this.#isThere && this.wasAt(address);
  }

  /** The same, also while it has ended. Only for what does no harm when it comes from another program. */
  wasAt(address: string): boolean {
    return this.#origin !== undefined && URL.parse(address)?.origin === this.#origin;
  }

  /** Tells it that the app is closed. That works for as long as the app knew once where it is. */
  async leave(): Promise<void> {
    try {
      await this.#serving();
    } catch {
      // Then it is where it was
    }
    if (this.#at) await tell(this.#at, 'leave');
  }

  /** Whether there is one, as far as anybody knows. */
  get isThere(): boolean {
    return this.#isThere;
  }

  /** Starts one unless there is one already, and keeps it running. Gives whether it answers. */
  async bring(): Promise<boolean> {
    try {
      const serving = await this.#serving();
      const isThere = serving !== undefined && (await tell(serving, 'find')) !== undefined;
      if (!isThere) await this.start();
      if (!isThere && !(await onceStarted(this.#home, 'find'))) return false;
      void this.watch();
      return true;
    } catch {
      return false; // such as when nobody can write into its folder
    }
  }

  /**
   * From when there is one. When it can't bring it back, the page says that Glopper isn't running, and somebody has to
   * load that again.
   */
  async watch(): Promise<void> {
    if (this.#isWatching) return;
    this.#isWatching = true;
    try {
      while ((await this.#next()) && (await this.bring()));
    } catch {
      // Nobody can read any more where it is
    } finally {
      this.#isWatching = false;
      this.#isThere = false;
    }
  }

  /** Waits until it has ended. Gives whether there should be another one. */
  async #next(): Promise<boolean> {
    const serving = await this.#serving();
    if (!serving) return true;
    this.answers(`http://127.0.0.1:${serving.port}`);
    const isMeant = (await tell(serving, 'wait', {}, Infinity)) !== undefined;
    this.#isThere = false;
    if (this.#isLeaving) return false;
    if (isMeant) {
      await onceStarted(this.#home, 'find'); // by whoever ended it
      return true;
    }
    const before = this.#last;
    this.#last = performance.now();
    return this.#last - before > SOON;
  }
}
