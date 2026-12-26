/** Hears from the system when something in a project changed, so that nobody has to look at all of its files again and again. */
import { watch } from 'node:fs';
import { isAbsolute } from 'node:path';
import { HOME } from './places.ts';
import { SKIP } from './look.ts';

/** `name` is a path in the project, the way the system writes it. */
function isOthers(name: string): boolean {
  const [first = '', ...others] = name.split(/[\\/]/u);
  return first !== HOME && [first, ...others].some((one) => SKIP.has(one));
}

export class Messages {
  readonly #close: () => void;
  /** When the first one came that nobody has looked for yet. A new one can have missed something before it began. */
  #since: number | undefined = performance.now();
  #isOver = false;

  /** Fails where the system can't tell. */
  constructor(folder: string) {
    // Without a name, there were too many to say what each was about
    const all = watch(folder, { recursive: true, persistent: false, ignore: isOthers }, (_, name) => {
      this.#since ??= performance.now();
      // Only a folder that is gone goes by its full path. Windows would then say so without end
      if (name !== null && isAbsolute(name)) all.close();
    });
    const over = () => {
      this.#isOver = true;
    };
    all.on('error', over).on('close', over);
    this.#close = () => {
      all.close();
    };
  }

  get since(): number | undefined {
    return this.#since;
  }

  /** Whether they ended by themselves, such as when a drive is gone. */
  get isOver(): boolean {
    return this.#isOver;
  }

  /** Somebody looks now, so only what comes from here on is new. */
  taken(): void {
    this.#since = undefined;
  }

  /** Somebody looked and couldn't take it in, so it is still new. */
  missed(): void {
    this.#since ??= performance.now();
  }

  close(): void {
    this.#close();
  }
}
