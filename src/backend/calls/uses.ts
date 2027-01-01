/** Says when nobody has used a project for a while. */

/** Between two questions of a page that shows it, or while that is loaded again, it takes less. */
const MOMENT = 5000;
/** Somebody who goes back to it within this time finds it open. On Windows, nobody can rename or delete its folder until then. */
const UNUSED = 10 * 60_000;
/** So many that nobody uses stay open at once. */
const MOST = 5;

export class Uses {
  /** How many are at each project right now. */
  readonly #now = new Map<string, number>();
  readonly #ends = new Map<string, NodeJS.Timeout>();
  /** Those that nobody has used for a moment, the longest unused first. */
  readonly #left = new Set<string>();
  /** Those that end as soon as nobody is at them. */
  readonly #leaving = new Set<string>();
  readonly #over: (id: string) => void;
  #isClosed = false;

  constructor(over: (id: string) => void) {
    this.#over = over;
  }

  async during<Of>(id: string, work: () => Promise<Of>): Promise<Of> {
    clearTimeout(this.#ends.get(id));
    this.#left.delete(id);
    this.#now.set(id, (this.#now.get(id) ?? 0) + 1);
    try {
      return await work();
    } finally {
      const others = (this.#now.get(id) ?? 1) - 1;
      this.#now.set(id, others);
      if (others === 0 && this.#leaving.has(id)) this.#end(id);
      else if (others === 0) this.#after(id, MOMENT, () => this.#leave(id));
    }
  }

  /** Nobody goes back to this one. */
  leave(id: string): void {
    if ((this.#now.get(id) ?? 0) > 0) this.#leaving.add(id);
    else this.#end(id);
  }

  #after(id: string, time: number, work: () => void): void {
    if (this.#isClosed) return;
    this.#ends.set(id, setTimeout(work, time).unref());
  }

  #leave(id: string): void {
    this.#left.add(id);
    this.#after(id, UNUSED, () => this.#end(id));
    const [longest = id] = this.#left;
    if (this.#left.size > MOST) this.#end(longest);
  }

  #end(id: string): void {
    clearTimeout(this.#ends.get(id));
    this.#left.delete(id);
    this.#leaving.delete(id);
    this.#over(id);
  }

  close(): void {
    this.#isClosed = true;
    for (const end of this.#ends.values()) clearTimeout(end);
  }
}
