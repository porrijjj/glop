/** Which comments and replies are on the page right now. */
export class OnPage {
  /** How often each is there. */
  readonly #times = new Map<string, number>();
  readonly #waiting = new Map<string, () => void>();

  /** Gives back what takes it off the page again. */
  put(id: string): () => void {
    this.#times.set(id, (this.#times.get(id) ?? 0) + 1);
    this.#waiting.get(id)?.();
    return () => {
      const left = (this.#times.get(id) ?? 1) - 1;
      if (left > 0) this.#times.set(id, left);
      else this.#times.delete(id);
    };
  }

  /** Done once it is there, or with `atLatest` when nothing on the page shows it. */
  async shows(id: string, atLatest: Promise<void>): Promise<void> {
    if (this.#times.has(id)) return;
    const { promise, resolve } = Promise.withResolvers<void>();
    this.#waiting.set(id, resolve);
    await Promise.race([promise, atLatest]);
    this.#waiting.delete(id);
  }
}
