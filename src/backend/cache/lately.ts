/** Keeps what was asked for lately, since the next question is mostly about the same. */
export class Lately<Of> {
  readonly #most: number;
  /** The one that nobody asked for the longest comes first. */
  readonly #all = new Map<string, Of>();

  constructor(most: number) {
    this.#most = most;
  }

  get(key: string, make: () => Of): Of {
    const known = this.#all.get(key) ?? make();
    this.#all.delete(key);
    this.#all.set(key, known);
    for (const old of this.#all.keys()) {
      if (this.#all.size <= this.#most) break;
      this.#all.delete(old);
    }
    return known;
  }
}
