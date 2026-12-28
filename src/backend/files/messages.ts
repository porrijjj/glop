/** Hears from the system when something in a project changed, so that nobody has to look at all of its files again and again. */
import { statSync, watch } from 'node:fs';
import { isAbsolute } from 'node:path';
import { HOME } from './places.ts';
import { SKIP } from './look.ts';
import { Heap } from './heap.ts';

/** `name` is a path in the project, the way the system writes it. */
function isOthers(name: string): boolean {
  const [first = '', ...others] = name.split(/[\\/]/u);
  return first !== HOME && [first, ...others].some((one) => SKIP.has(one));
}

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
  #isOver = false;
  #isClosed = false;

  /** Fails where the system can't tell. */
  constructor(folder: string, { onNews, onOver }: Listener = {}) {
    const { heap } = this;
    this.#folder = folder;
    this.#identity = identityOf(folder);
    // Without a name, there were too many to say what each was about
    const all = watch(folder, { recursive: true, persistent: false, ignore: isOthers }, (what, name) => {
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

  close(): void {
    this.#isClosed = true;
    this.#close();
  }
}
