/** Says when nobody has used a project for a while. */

/** Loading a page again, or the next of several commands, takes less. */
const UNUSED = 5000;

export class Uses {
  /** How many are at each project right now. */
  readonly #now = new Map<string, number>();
  readonly #ends = new Map<string, NodeJS.Timeout>();
  readonly #over: (id: string) => void;
  #isClosed = false;

  constructor(over: (id: string) => void) {
    this.#over = over;
  }

  async during<Of>(id: string, work: () => Promise<Of>): Promise<Of> {
    clearTimeout(this.#ends.get(id));
    this.#now.set(id, (this.#now.get(id) ?? 0) + 1);
    try {
      return await work();
    } finally {
      const others = (this.#now.get(id) ?? 1) - 1;
      this.#now.set(id, others);
      if (others === 0) this.#wait(id);
    }
  }

  #wait(id: string): void {
    if (this.#isClosed) return;
    const end = setTimeout(() => {
      this.#over(id);
    }, UNUSED);
    this.#ends.set(id, end.unref());
  }

  close(): void {
    this.#isClosed = true;
    for (const end of this.#ends.values()) clearTimeout(end);
  }
}
