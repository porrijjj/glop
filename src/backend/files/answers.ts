/** What a change asked for, each only once. Whatever isn't known yet is missing until it is fetched. */
export class Answers<Of> {
  readonly #known = new Map<string, Of>();
  readonly #missing = new Set<string>();
  readonly #ask: (all: readonly string[]) => Promise<ReadonlyMap<string, Of>>;
  readonly #nothing: Of;

  constructor(ask: (all: readonly string[]) => Promise<ReadonlyMap<string, Of>>, nothing: Of) {
    this.#ask = ask;
    this.#nothing = nothing;
  }

  get isMissing(): boolean {
    return this.#missing.size > 0;
  }

  of = (place: string): Of | undefined => {
    const known = this.#known.get(place);
    if (known === undefined) this.#missing.add(place);
    return known;
  };

  async fetch(): Promise<void> {
    if (!this.isMissing) return;
    const places = [...this.#missing];
    const answers = await this.#ask(places);
    for (const place of places) this.#known.set(place, answers.get(place) ?? this.#nothing);
    this.#missing.clear();
  }
}
