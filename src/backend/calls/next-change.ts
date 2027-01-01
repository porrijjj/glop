/** Says when to look at a project again, for whoever stays for days and doesn't keep it open meanwhile. */
import { isProject } from '#backend/files/around.ts';
import { type InShort, inShort } from '#backend/files/in-short.ts';
import { eventNamed, isEvent, isIn, WORK } from '#backend/files/places.ts';
import type { Storage } from '#backend/storage/storage.ts';
import { storageOf } from '#backend/storage/storage-of.ts';
import { Hearing } from './hearing.ts';
import { Refused } from './refusal.ts';

/** So that what belongs together is looked at once. */
const SOON = 200;
/** How much longer it rests than the last look took, so that its looks take a quarter of a processor at most. */
const CALM = 3;
/** Between two looks where the system can't tell what changes. */
const REST = 10_000;
/** The same where it can, in case it forgot something. */
const LATE = 10 * 60_000;
/** How often it makes sure that the project is still there, which needs no look. */
const OFTEN = 5000;
/** For how long Git can take it away. */
const MOMENT = 1000;

/** With more files of events than this, such as from Git, a look takes no longer than reading all of them. */
const FEW = 50;

export class NextChange {
  readonly #folder: string;
  readonly #storage: Storage;
  readonly #stop: AbortSignal;
  readonly #isOf: (event: InShort) => boolean;
  #hearing: Hearing | undefined;
  /** Lets whoever waits see whether that is over. */
  #tell = () => {};

  /** `stop` ends every wait. Only an event that `isOf` somebody is worth a look. */
  constructor(folder: string, stop: AbortSignal, isOf: (event: InShort) => boolean) {
    this.#folder = folder;
    this.#storage = storageOf(folder);
    this.#stop = stop;
    this.#isOf = isOf;
    stop.addEventListener('abort', () => this.#tell(), { once: true });
  }

  /** Hears everything from here on, so whoever looks after this misses nothing. */
  async begin(): Promise<void> {
    if (this.#hearing?.isOver !== false || (await this.#hearing.isElsewhere())) {
      this.close();
      const tell = () => this.#tell();
      this.#hearing = new Hearing(this.#storage, { onNews: tell, onOver: tell });
      await this.#hearing.begun;
    }
    this.#hearing.heap.take(true);
  }

  /** Ends after this time, or as soon as somebody has to stop. Anything new also ends it, unless it `isResting`. */
  async #until(time: number, isResting: boolean): Promise<void> {
    const { heap } = this.#hearing ?? {};
    const isOver = () => this.#stop.aborted || (!isResting && (heap?.hasNames === true || heap?.isLost === true));
    if (isOver()) return;
    const { promise, resolve } = Promise.withResolvers<void>();
    const timer = setTimeout(resolve, time);
    this.#tell = () => {
      if (isOver()) resolve();
    };
    await promise;
    clearTimeout(timer);
  }

  /** Ends once it is worth looking again after a look that took this long, or when somebody has to stop. */
  async next(took: number): Promise<void> {
    await this.#until(took * CALM, true);
    const end = performance.now() + (this.#hearing?.isOver === false ? LATE : REST);
    while (!this.#stop.aborted && performance.now() < end) {
      await this.refuseGone();
      await this.#until(OFTEN, false);
      await this.#until(SOON, true);
      if (await this.#isWorthIt()) return;
    }
  }

  /** Whether what changed since the last time can be what somebody waits for. Everything else costs no look. */
  async #isWorthIt(): Promise<boolean> {
    if (!this.#hearing) return true;
    const { names, isLost } = this.#hearing.heap.take(true);
    const places = [...names.keys()].filter((place) => isIn(place, WORK));
    const events = places.filter((place) => isEvent(place) && eventNamed(place) !== undefined);
    // The system can name only the folder of everything that came
    if (isLost || events.length > FEW || places.some((place) => !place.includes('.'))) return true;
    const texts = await this.#storage.texts(events);
    return events.some((place) => {
      const text = texts.get(place);
      const event = typeof text === 'string' ? inShort(text) : undefined;
      return !event || this.#isOf(event);
    });
  }

  /** Refuses once there is no project any more. */
  async refuseGone(): Promise<void> {
    if (isProject(this.#folder)) return;
    await this.#until(MOMENT, true);
    if (!isProject(this.#folder)) throw new Refused(`${this.#folder} no longer contains a Glopper project`);
  }

  close(): void {
    this.#hearing?.close();
  }
}
