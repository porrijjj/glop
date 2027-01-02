/** What somebody will ask for next because of an answer, so that is fetched along with it. */
export type Next<Of> = (place: string, answer: Of) => Iterable<string>;

/** What a change asked for, each only once. Whatever isn't known yet is missing until it is fetched. */
export class Answers<Of> {
  readonly #known = new Map<string, Of>();
  readonly #missing = new Map<string, Next<Of> | undefined>();
  readonly #ask: (all: readonly string[]) => Promise<ReadonlyMap<string, Of>>;
  readonly #nothing: Of;

  constructor(ask: (all: readonly string[]) => Promise<ReadonlyMap<string, Of>>, nothing: Of) {
    this.#ask = ask;
    this.#nothing = nothing;
  }

  get isMissing(): boolean {
    return this.#missing.size > 0;
  }

  of = (place: string, next?: Next<Of>): Of | undefined => {
    const known = this.#known.get(place);
    // Whoever asks once more without `next` leaves that of the one before
    if (known === undefined) this.#missing.set(place, next ?? this.#missing.get(place));
    return known;
  };

  async fetch(): Promise<void> {
    while (this.isMissing) {
      const asked = [...this.#missing];
      this.#missing.clear();
      const answers = await this.#ask(asked.map(([place]) => place));
      for (const [place] of asked) this.#known.set(place, answers.get(place) ?? this.#nothing);
      for (const [place, next] of asked)
        for (const one of next?.(place, answers.get(place) ?? this.#nothing) ?? [])
          if (!this.#known.has(one)) this.#missing.set(one, next);
    }
  }
}
