/** Keeps a Glopper running for as long as the app is open. Without one, nothing keeps what somebody writes. */
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { app } from 'electron';
import { onceStarted, servedOn, type Serving, startServing, tell } from '#ways/for-app.ts';

/** One that is gone again within this long would only go on doing so. */
const SOON = 10_000;
/** How long the app waits before it looks again for one that somebody else starts. */
const PAUSE = 500;

export class Keeper {
  readonly #home: string;
  /** Where it was last, for when nobody can read that any more. */
  #at: Serving | undefined;
  #last = -SOON;
  #isWatching = false;
  #isLeaving = false;
  /** The one that is running, as far as anybody knows. */
  #there: URL | undefined;
  /** The last one that answered. */
  #known: URL | undefined;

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
    this.#there = new URL(address);
    this.#known = this.#there;
  }

  /**
   * Whether an address is one of the Glopper that is running, for whoever has to know that at once. None is from when that one
   * has ended until the next one answers, since another program could have its port by then.
   */
  isAt(address: string): boolean {
    return this.isThere && this.wasAt(address);
  }

  /** The same, also while it has ended. Only for what does no harm when it comes from another program. */
  wasAt(address: string): boolean {
    return this.#known !== undefined && URL.parse(address)?.origin === this.#known.origin;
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
    return this.#there !== undefined;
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
   * For as long as the app is open. When it can't bring one back, the page says that Glopper isn't running, and this goes on
   * looking, since it can still come or somebody starts another one.
   */
  async watch(): Promise<void> {
    if (this.#isWatching) return;
    this.#isWatching = true;
    while (!this.#isLeaving) {
      const serving = await this.#answering();
      if (serving) await this.#untilGone(serving);
      else await pause(PAUSE);
    }
  }

  /** The one that answers now. */
  async #answering(): Promise<Serving | undefined> {
    const before = this.#there;
    const serving = await this.#serving().catch(() => null); // nobody can read where it is
    if (serving && (await tell(serving, 'find'))) {
      this.answers(`http://127.0.0.1:${serving.port}`);
      return serving;
    }
    // Unless another one has answered somebody meanwhile
    if (this.#there === before) this.#there = undefined;
    return undefined;
  }

  /** Waits until it has ended, and brings it back unless that would only go on. */
  async #untilGone(serving: Serving): Promise<void> {
    const isMeant = (await tell(serving, 'wait', {}, Infinity)) !== undefined;
    this.#there = undefined;
    if (this.#isLeaving) return;
    if (isMeant) {
      await onceStarted(this.#home, 'find'); // by whoever ended it
    } else {
      const before = this.#last;
      this.#last = performance.now();
      if (this.#last - before <= SOON) return;
    }
    await this.bring();
  }
}
