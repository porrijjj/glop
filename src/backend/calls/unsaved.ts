/** What the page asked to change and is not saved yet. Glopper only ends once there is none of it. */
export class Unsaved {
  readonly #all = new Set<Promise<unknown>>();

  get isAny(): boolean {
    return this.#all.size > 0;
  }

  /** Counts it until it is saved, or can't be. */
  async during<Of>(work: () => Promise<Of>): Promise<Of> {
    const saving = work();
    this.#all.add(saving);
    try {
      return await saving;
    } finally {
      this.#all.delete(saving);
    }
  }

  /** Resolves once there is none, also of what came meanwhile. */
  async over(): Promise<void> {
    while (this.isAny) await Promise.allSettled(this.#all);
  }
}
