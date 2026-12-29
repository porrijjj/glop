/** Hears from the system when something in a project changed, so that nobody has to look at all of its files again and again. */
import { statSync, watch } from 'node:fs';
import { isAbsolute } from 'node:path';
import { HOME } from './places.ts';
import { SKIP } from './look.ts';
import { Heap } from './heap.ts';
import { canSign, isSign, leaveSign, newSign } from './sign.ts';

/** The system names something within a few milliseconds. After this long it doesn't, or too much else comes first. */
const PATIENCE = 500;

/** `name` is a path in the project, the way the system writes it. */
function isOthers(name: string): boolean {
  const [first = '', ...others] = name.split(/[\\/]/u);
  return first !== HOME && [first, ...others].some((one) => SKIP.has(one));
}

const isIgnored = (name: string): boolean => isOthers(name) && !isSign(name.replaceAll('\\', '/'));

/** The same as long as nobody puts another folder in its place. */
function identityOf(folder: string): string {
  const { dev, ino } = statSync(folder, { bigint: true, throwIfNoEntry: false }) ?? {};
  return `${dev} ${ino}`;
}

interface Listener {
  readonly onNews?: (heap: Heap) => void;
  readonly onOver?: () => void;
}

export class Messages {
  readonly #close: () => void;
  readonly heap = new Heap();
  readonly #folder: string;
  readonly #identity: string;
  /** The signs that somebody waits for. */
  readonly #signs = new Map<string, (isNamed: boolean) => void>();
  /** Whether a sign tells anything here. One that failed can work the next time, such as after a full disk. */
  #canSign = false;
  #isOver = false;
  #isClosed = false;

  /** Fails where the system can't tell. */
  constructor(folder: string, { onNews, onOver }: Listener = {}) {
    const { heap } = this;
    this.#folder = folder;
    this.#identity = identityOf(folder);
    // Without a name, there were too many to say what each was about
    const all = watch(folder, { recursive: true, persistent: false, ignore: isIgnored }, (what, name) => {
      const sign = name?.replaceAll('\\', '/') ?? '';
      if (isSign(sign)) {
        this.#signs.get(sign)?.(true);
        return;
      }
      if (name === null || name === '') heap.lose();
      // Only a folder that is gone goes by its full path. Windows would then say so without end
      else if (isAbsolute(name)) {
        heap.lose();
        all.close();
      } else heap.add(name.replaceAll('\\', '/'), what === 'rename');
      onNews?.(heap);
    });
    const over = () => {
      if (this.#isClosed) return;
      this.#isOver = true;
      onOver?.();
    };
    all.on('error', over).on('close', over);
    this.#close = () => {
      all.close();
    };
  }

  /** Whether they ended by themselves, such as when a drive is gone. */
  get isOver(): boolean {
    return this.#isOver;
  }

  /** Whether the folder is another one by now, since what the system says still goes on about the one there was. */
  isElsewhere = (): boolean => identityOf(this.#folder) !== this.#identity;

  /**
   * Whether everything that changed until now is in the heap once this is over. Nobody knows when it says no. A sign can only
   * be late, such as when this thread was busy, so it leaves another one before that.
   */
  async isUpToDate(): Promise<boolean> {
    this.#canSign ||= canSign(this.#folder);
    if (!this.#canSign) return false;
    try {
      return (await this.#isNamed()) || (await this.#isNamed());
    } catch {
      return false; // such as on a full disk
    }
  }

  /** Whether the system names a new sign in time. */
  async #isNamed(): Promise<boolean> {
    if (this.#isOver || this.#isClosed) return false;
    const { promise, resolve } = Promise.withResolvers<boolean>();
    const sign = newSign();
    const end = setTimeout(resolve, PATIENCE, false);
    this.#signs.set(sign, resolve);
    try {
      leaveSign(this.#folder, sign);
      return await promise;
    } finally {
      clearTimeout(end);
      this.#signs.delete(sign);
    }
  }

  close(): void {
    this.#isClosed = true;
    this.#close();
  }
}
