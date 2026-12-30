/** Has the files of a project looked at in a thread of its own, and notices when that ends or stands still. */
import type { Finds } from '#backend/cache/from.ts';
import type { Names } from '#backend/files/names.ts';
import { Heap } from '#backend/files/heap.ts';
import { startThread, Stopped, type Thread } from '#backend/files/thread.ts';
import { unpacked } from './carried.ts';
import type { Hears } from './hearing.ts';
import type { Looked, Looker, Wants } from './looking.ts';
import type { Asked, Given, Said, Wanted } from './looking-thread.ts';

/** How often somebody makes sure that the thread goes on. */
const OFTEN = 5000;
/** After so many times without a sign of life it stands still. A computer that slept only missed one. */
const STILL = 6;
/** For how long somebody waits until it has let go of the project by itself. */
const PATIENCE = 2000;

interface Answered {
  readonly looked?: Looked;
  readonly version?: string | undefined;
  readonly changes?: number | undefined;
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
  /** How often somebody made sure since the last sign of life. */
  #still = 0;
  #isOver = false;

  /** `file` is the program of the thread, which only has to call `lookApart`. */
  constructor(file: string, given: Given, finds: Finds) {
    this.#finds = finds;
    this.#thread = startThread<Asked, Said>(file, given, { onSaid: this.#hear, onEnd: this.#end });
    const often = setInterval(() => {
      if (this.#isOver) clearInterval(often);
      else if (this.#still === STILL) {
        this.#end(new Stopped('The thread that looks at the project stood still'));
        this.#thread.end();
      } else this.#still += 1;
    }, OFTEN).unref();
  }

  /** Whether it can't do anything any more. */
  get isOver(): boolean {
    return this.#isOver;
  }

  readonly #hear = (said: Said): void => {
    this.#still = 0;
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

  #ask(wanted: Omit<Wanted, 'n' | 'installed'> = {}, tell?: Wants['tell']): Promise<Answered> {
    const { promise, resolve: done, reject: fail } = Promise.withResolvers<Answered>();
    if (this.#isOver) fail(new Stopped('The thread that looks at the project ended'));
    else {
      this.#count += 1;
      this.#waiting.set(this.#count, { done, fail, tell });
      this.#thread.ask({ n: this.#count, installed: JSON.stringify(this.#finds()), ...wanted });
    }
    return promise;
  }

  async all({ names = new Map(), tell, isLocked = false, isLost = false }: Wants = {}): Promise<Looked> {
    const { looked } = await this.#ask({ names, all: { isFirst: tell !== undefined, isLocked, isLost } }, tell);
    if (!looked) throw new Error('The thread gave the answer to something else');
    return looked;
  }

  some = async (names: Names, isShown = false): Promise<string | undefined> =>
    (await this.#ask({ names, isShown })).version;

  /** Once this is over, everything that changed until now was heard. Gives what `Looked` says, or none when only `all` can tell. */
  untilNow = async (): Promise<number | undefined> => (await this.#ask()).changes;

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
