/** Says when to look at the files of a project again: once the system says that something changed there, or else now and then. */
import { Messages } from '#backend/files/messages.ts';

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
}

/** Another busy program makes a look take longer, but not keep a processor busy for longer. */
function restAfter({ at, busy }: Began): number {
  const { user, system } = process.cpuUsage(busy);
  return Math.max(SOON, performance.now() - at, ((user + system) / 1000) * CALM);
}

export class Due {
  /** None where the system can't tell, or while no page is open. */
  #messages: Messages | undefined;
  /** When somebody last tried to hear from the system. */
  #tried = -LOST;
  #looked = -LOST;
  #rest = REST;
  /** When somebody last looked at what isn't in the folder of the project. */
  #asked = -LOST;

  /** Hears from the system from now on, if it can. Only for whoever stays, since a command looks once. */
  hear(folder: string): void {
    if (this.#messages?.isOver === true) this.quiet();
    if (this.#messages || performance.now() < this.#tried + LOST) return;
    this.#tried = performance.now();
    try {
      this.#messages = new Messages(folder);
    } catch {
      // It looks now and then instead
    }
  }

  /** `isOther` says whether something changed that isn't in the folder of the project. */
  isNow(isOther: () => boolean): boolean {
    const now = performance.now();
    const messages = this.#messages?.isOver === true ? undefined : this.#messages;
    if (!messages) return now >= this.#looked + Math.max(REST, this.#rest);
    if (messages.since !== undefined) return now >= Math.max(this.#looked + this.#rest, messages.since + SOON);
    if (now >= this.#looked + LOST) return true;
    if (now < this.#asked + REST) return false;
    this.#asked = now;
    return isOther();
  }

  begin(): Began {
    this.#messages?.taken();
    return { at: performance.now(), busy: process.cpuUsage() };
  }

  /** What is new is taken in only once, and that can take many times as long as any other look. */
  end(began: Began, isNew: boolean): void {
    if (!isNew) this.#rest = restAfter(began);
    this.#looked = performance.now();
  }

  /** Nobody could look, because another program is at the project. */
  put(): void {
    this.#messages?.missed();
    this.#looked = performance.now();
  }

  /** Stops hearing from the system. The next one who stays tries at once. */
  quiet(): void {
    this.#messages?.close();
    this.#messages = undefined;
    this.#tried = -LOST;
  }
}
