/** Picks the same things again for the same seed. For tests only. */
export class Random {
  #state: number;

  constructor(seed: number) {
    this.#state = seed;
  }

  /** Mulberry32, a small generator whose numbers are the same everywhere. */
  below(limit: number): number {
    this.#state += 0x6d_2b_79_f5;
    let mixed = Math.imul(this.#state ^ (this.#state >>> 15), 1 | this.#state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return Math.floor((((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32) * limit);
  }

  one<Of>(all: readonly Of[]): Of {
    const found = all[this.below(all.length)];
    if (found === undefined) throw new Error('there is nothing to pick from');
    return found;
  }
}
