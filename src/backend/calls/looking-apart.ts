/** Has the files of a project looked at in a thread of its own, and notices when that ends or stands still. */
import type { Finds } from '#backend/cache/from.ts';
import type { Names } from '#backend/files/look-some.ts';
import { Heap } from '#backend/files/heap.ts';
import { startThread, Stopped, type Thread } from '#backend/files/thread.ts';
import { unpacked } from './carried.ts';
import type { Hears } from './due.ts';
import type { Looked, Looker, Wants } from './looking.ts';
import type { Asked, Given, Said, Wanted } from './looking-thread.ts';

/** The thread hasn't said for this long that it goes on, so it stands still. It never works on one thing for as long. */
const STILL = 60_000;
/** How often somebody makes sure. */
const OFTEN = 5000;
/** For how long somebody waits until it has let go of the project by itself. */
const PATIENCE = 2000;

interface Answered {
  readonly looked?: Looked;
  readonly version?: string | undefined;
}

interface Waiting {
  readonly done: (said: Answered) => void;
  readonly fail: (error: Error) => void;
  readonly tell: Wants['tell'];
}

export class LookingApart implements Looker {
  readonly #thread: Thread<Asked>;
  readonly #finds: Finds;
  readonly #waiting = new Map<number, Waiting>();
  readonly #over = Promise.withResolvers<void>();
  #count = 0;
  #heard: { heap: Heap; isOver: boolean } | undefined;
  #alive = performance.now();
  #isOver = false;

  /** `file` is the program of the thread, which only has to call `lookApart`. */
  constructor(file: string, given: Given, finds: Finds) {
    this.#finds = finds;
    this.#thread = startThread<Asked, Said>(file, given, { onSaid: this.#hear, onEnd: this.#end });
    const often = setInterval(() => {
      if (this.#isOver) clearInterval(often);
      else if (this.#waiting.size > 0 && performance.now() - this.#alive > STILL) {
        this.#end(new Stopped('The thread that looks at the project stood still'));
        this.#thread.end();
      }
    }, OFTEN).unref();
  }

  /** Whether it can't do anything any more. */
  get isOver(): boolean {
    return this.#isOver;
  }

  readonly #hear = (said: Said): void => {
    this.#alive = performance.now();
    if ('isAlive' in said) return;
    if ('isOver' in said) {
      if (this.#heard) this.#heard.isOver = true;
    } else if ('heard' in said) {
      for (const [name, isMoved] of said.heard) this.#heard?.heap.add(name, isMoved);
      if (said.isLost) this.#heard?.heap.lose();
    } else {
      const waiting = this.#waiting.get(said.n);
      if ('share' in said) {
        waiting?.tell?.(said.share);
        return;
      }
      this.#waiting.delete(said.n);
      if ('failed' in said) waiting?.fail(unpacked(said.failed));
      else waiting?.done(said);
    }
  };

  /** Nobody hears anything more from it, so that says it to all who wait. */
  readonly #end = (why: Stopped): void => {
    if (this.#isOver) return;
    this.#isOver = true;
    if (this.#heard) this.#heard.isOver = true;
    for (const { fail } of this.#waiting.values()) fail(why);
    this.#waiting.clear();
    this.#over.resolve();
  };

  #ask(wanted: Pick<Wanted, 'names' | 'all'>, tell?: Wants['tell']): Promise<Answered> {
    const { promise, resolve: done, reject: fail } = Promise.withResolvers<Answered>();
    if (this.#isOver) fail(new Stopped('The thread that looks at the project ended'));
    else {
      this.#count += 1;
      if (this.#waiting.size === 0) this.#alive = performance.now();
      this.#waiting.set(this.#count, { done, fail, tell });
      this.#thread.ask({ n: this.#count, installed: JSON.stringify(this.#finds()), ...wanted });
    }
    return promise;
  }

  async all({ names = new Map(), tell, isLocked = false }: Wants = {}): Promise<Looked> {
    const { looked } = await this.#ask({ names, all: { isFirst: tell !== undefined, isLocked } }, tell);
    if (!looked) throw new Error('The thread gave the answer to something else');
    return looked;
  }

  some = async (names: Names): Promise<string | undefined> => (await this.#ask({ names })).version;

  /** Hears what the system says about the project, which the thread takes from it at once. */
  hear(): Hears {
    const heard = { heap: new Heap(), isOver: this.#isOver };
    this.#heard = heard;
    if (!this.#isOver) this.#thread.ask('hear');
    const close = () => {
      if (this.#heard === heard) this.#heard = undefined;
    };
    return Object.assign(heard, { close });
  }

  /** The thread lets go of the project by itself, and is stopped when that takes too long. */
  async close(): Promise<void> {
    if (this.#isOver) return;
    this.#thread.ask('close');
    const end = setTimeout(this.#thread.end, PATIENCE);
    await this.#over.promise;
    clearTimeout(end);
  }
}
