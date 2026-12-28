/** Keeps what the system said until somebody looks there. */
import type { Names } from './look-some.ts';

/** How many places somebody hears of. With more, looking at each takes as long as looking at everything. */
const MOST = 2000;

/** What the system said since somebody took it the last time. It only says where to look first, never that nothing else changed. */
export interface Heard {
  readonly names: Names;
  /** Whether it said more than that, and nobody knows what. */
  readonly isLost: boolean;
}

/** Collects what the system says until somebody takes it. */
export class Heap {
  #names = new Map<string, boolean>();
  #isLost: boolean;
  #since: number | undefined;

  /** A new one can have missed something before it began. */
  constructor(isLost = true) {
    this.#isLost = isLost;
    if (isLost) this.#since = performance.now();
  }

  add(name: string, isMoved: boolean): void {
    this.#since ??= performance.now();
    if (this.#names.size < MOST || this.#names.has(name))
      this.#names.set(name, isMoved || this.#names.get(name) === true);
    else this.#isLost = true;
  }

  lose(): void {
    this.#since ??= performance.now();
    this.#isLost = true;
  }

  /** When the first of it came. None while there is nothing. */
  get since(): number | undefined {
    return this.#since;
  }

  get isLost(): boolean {
    return this.#isLost;
  }

  get hasNames(): boolean {
    return this.#names.size > 0;
  }

  /** From here on only what comes next is in it. What was lost stays so until somebody looks at `all`. */
  take(all: boolean): Heard {
    const heard = { names: this.#names, isLost: this.#isLost };
    this.#names = new Map();
    this.#isLost &&= !all;
    this.#since = this.#isLost ? this.#since : undefined;
    return heard;
  }
}
