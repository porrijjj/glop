/** Says when to look at the files of a project again: once the system says that something changed there, or else now and then. */
import type { Heard } from '#backend/files/heap.ts';
import type { Messages } from '#backend/files/messages.ts';

/** Nobody waits longer than this for what an editor or Git changed where the system says nothing, unless looking takes long itself. */
const REST = 2000;
/** So that what belongs together, such as a file and the one it replaces, is looked at once. */
const SOON = 100;
/** For how long nobody notices when a message is lost. It is also how long until somebody tries again where the system can't tell. */
const LOST = 60_000;
/** How much longer it rests than a look kept a processor busy, so that a large project takes a quarter of one at most. */
const CALM = 3;
/** A clock that goes on by this much more than time does means that the computer slept, and nobody heard anything then. */
const SLEPT = 5000;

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
  /** How far the clock was ahead of the time this program has run. */
  #ahead = Date.now() - performance.now();

  /** Hears from the system from now on, if it can. Only for whoever stays, since a command looks once. */
  hear(begin: () => Hears): void {
    const ahead = Date.now() - performance.now();
    if (this.#messages?.isOver === true || ahead - this.#ahead > SLEPT) this.quiet();
    this.#ahead = ahead;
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

  /** Where the system said that something changed. */
  names = (): Heard['names'] => (this.#messages?.heap.take(false) ?? NOTHING).names;

  /** Somebody looks at everything now, so only what comes from here on is new. */
  begin(): Began {
    const heard = this.#messages?.heap.take(true) ?? NOTHING;
    this.#isHurried = heard.isLost;
    return { at: performance.now(), busy: process.cpuUsage(), heard };
  }

  /** What is new is taken in only once, and that can take many times as long as any other look. */
  end(began: Began, isNew: boolean): void {
    if (!isNew) this.#rest = restAfter(began);
    this.#looked = performance.now();
  }

  /** What the system said wasn't enough, or nobody could take it in. */
  missed(): void {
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
