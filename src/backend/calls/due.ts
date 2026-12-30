/** Says when to look at the files of a project again: once the system says that something changed there, or else now and then. */
import type { Heard } from '#backend/files/heap.ts';
import type { Names } from '#backend/files/look-some.ts';
import type { Messages } from '#backend/files/messages.ts';

/** Nobody waits longer than this for what an editor or Git changed where the system says nothing, unless looking takes long itself. */
const REST = 2000;
/** So that what belongs together, such as a file and the one it replaces, is looked at once. */
const SOON = 100;
/** For how long nobody notices when a message is lost. It is also how long until somebody tries again where the system can't tell. */
const LOST = 60_000;
/** How much longer it rests than a look kept a processor busy, so that a large project takes a quarter of one at most. */
const CALM = 3;

/** A look that is going on. */
interface Began {
  readonly at: number;
  readonly busy: NodeJS.CpuUsage;
  /** What the system said before it began. */
  readonly heard: Heard;
}

/** Whoever hears what the system says about a folder. */
export type Hears = Pick<Messages, 'heap' | 'isOver' | 'close'>;

const NOTHING: Heard = { names: new Map(), isLost: false };

/** Another busy program makes a look take longer, but not keep a processor busy for longer. */
function restAfter({ at, busy }: Began): number {
  const { user, system } = process.cpuUsage(busy);
  return Math.max(SOON, performance.now() - at, ((user + system) / 1000) * CALM);
}

export class Due {
  /** None where the system can't tell, or while no page is open. */
  #messages: Hears | undefined;
  /** When somebody last tried to hear from the system. */
  #tried = -LOST;
  #looked = -LOST;
  #rest = REST;
  /** Whether it last looked because something was lost, and as soon as it knew. */
  #isHurried = false;
  /** When somebody last looked at what isn't in the folder of the project. */
  #asked = -LOST;
  /** What somebody took and isn't done with yet, so that a change can't count on it. */
  readonly #taken = new Set<Heard>();

  /** Hears from the system from now on, if it can. Only for whoever stays, since a command looks once. */
  hear(begin: () => Hears): void {
    if (this.#messages?.isOver === true) this.quiet();
    if (this.#messages || performance.now() < this.#tried + LOST) return;
    this.#tried = performance.now();
    try {
      this.#messages = begin();
    } catch {
      // It looks now and then instead
    }
  }

  /** What to look at now, if anything. `isOther` says whether something changed that isn't in the folder of the project. */
  next(isOther: () => boolean): 'some' | 'all' | undefined {
    const now = performance.now();
    const heap = this.#messages?.isOver === true ? undefined : this.#messages?.heap;
    if (!heap) return now >= this.#looked + Math.max(REST, this.#rest) ? 'all' : undefined;
    if (heap.hasNames && now >= (heap.since ?? now) + SOON) return 'some';
    // Where something is lost again and again, it rests as long as it looked
    const rest = this.#isHurried ? this.#rest / CALM : 0;
    if (heap.isLost && now >= Math.max(this.#looked + rest, (heap.since ?? now) + SOON)) return 'all';
    if (now >= this.#looked + LOST) return 'all';
    if (now < this.#asked + REST) return undefined;
    this.#asked = now;
    return isOther() ? 'all' : undefined;
  }

  #take(all: boolean): Heard {
    const heard = this.#messages?.heap.take(all) ?? NOTHING;
    this.#taken.add(heard);
    return heard;
  }

  /** Whether the system says what changes. */
  get isHearing(): boolean {
    return this.#messages?.isOver === false;
  }

  /** Whether more can have changed than what the system named. Only a look at everything can tell then. */
  get isUnsure(): boolean {
    if (!this.#messages || this.#messages.isOver || this.#messages.heap.isLost) return true;
    return this.#taken.values().some(({ isLost }) => isLost);
  }

  /** Every place that isn't taken in by now, also those that somebody else is still taking in. None when more than that can be. */
  #open(): Names | undefined {
    if (this.isUnsure) return undefined;
    const open = new Map<string, boolean>();
    for (const { names } of this.#taken)
      for (const [name, isMoved] of names) open.set(name, isMoved || open.get(name) === true);
    return open;
  }

  /** Lets somebody take in where the system said that something changed. When that fails, or gives nothing, it wasn't enough. */
  async some<Of>(takeIn: (names: Names, open: Names | undefined) => Promise<Of | undefined>): Promise<Of | undefined> {
    const heard = this.#take(false);
    let taken: Of | undefined;
    try {
      taken = await takeIn(heard.names, this.#open());
    } finally {
      this.#taken.delete(heard);
      if (taken === undefined) this.missed();
    }
    return taken;
  }

  /** Somebody looks at everything now, so only what comes from here on is new. */
  begin(): Began {
    const heard = this.#take(true);
    this.#isHurried = heard.isLost;
    return { at: performance.now(), busy: process.cpuUsage(), heard };
  }

  /** What is new is taken in only once, and that can take many times as long as any other look. */
  end(began: Began, isNew: boolean): void {
    this.#taken.delete(began.heard);
    if (!isNew) this.#rest = restAfter(began);
    this.#looked = performance.now();
  }

  /** What the system said wasn't enough, or nobody could take it in. */
  missed(began?: Began): void {
    if (began) this.#taken.delete(began.heard);
    this.#messages?.heap.lose();
  }

  /** Nobody could look, because another program is at the project. */
  put(): void {
    this.missed();
    this.#looked = performance.now();
  }

  /** Stops hearing from the system. The next one who stays tries at once. */
  quiet(): void {
    this.#messages?.close();
    this.#messages = undefined;
    this.#tried = -LOST;
  }
}
