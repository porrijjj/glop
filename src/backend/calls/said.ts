/** Remembers for a while what somebody said, such as a website. */

/** After this long it asks again when nobody could tell the last time. */
const AFTER_NONE = 30_000;

/** What was said last at each address, for as long as it counts. Whoever asks meanwhile waits for the same answer. */
export class Said<Of> {
  readonly #all = new Map<string, { readonly answer: Promise<Of>; until: number; hasFailed: boolean }>();
  readonly #counts: number;

  constructor(counts: number) {
    this.#counts = counts;
  }

  /** With `retries` it also asks when nobody could tell the last time, however short ago that was. */
  get(address: string, ask: () => Promise<Of>, { retries = false } = {}): Promise<Of> {
    const known = this.#all.get(address);
    if (known && performance.now() < known.until && !(retries && known.hasFailed)) return known.answer;
    const said = { answer: ask(), until: performance.now() + this.#counts, hasFailed: false };
    this.#all.set(address, said);
    said.answer.catch(() => {
      said.until = performance.now() + AFTER_NONE;
      said.hasFailed = true;
    });
    return said.answer;
  }

  /** Asks now, whatever is remembered. */
  again(address: string, ask: () => Promise<Of>): Promise<Of> {
    this.#all.delete(address);
    return this.get(address, ask);
  }
}
