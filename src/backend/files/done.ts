/** Says how much of a first look at a project is done. */

/** What each of these takes, compared to reading one byte of a file. It only has to be about right, so that it grows evenly. */
const COSTS = {
  /** Asking the system for the size and date of a file. */
  asked: 16_000,
  /** Reading a text of Glopper. */
  read: 125_000,
  /** Taking in a record. */
  record: 190_000,
  /** What comes after all records, for each of them. Nobody hears of it before everything is over. */
  end: 45_000,
  byte: 1,
};
type What = keyof typeof COSTS;

/** While somebody goes through the folders, nobody knows how much there is. It comes close to this share, but never gets there. */
const SEARCHING = 0.15;
/** Half of that is done after so many. */
const MANY = 20_000;

/** The share only grows, whatever this hears, since what is left of it is divided among what is left to do. */
export class Done {
  readonly #tell: (share: number) => void;
  readonly #left = new Map<What, number>();
  #searched = 0;
  #share = 0;
  #told = -1;

  constructor(tell: (share: number) => void) {
    this.#tell = tell;
  }

  #is(share: number): void {
    this.#share = Math.max(share, this.#share);
    const percent = Math.floor(this.#share * 100);
    if (percent === this.#told) return; // nobody sees less than that
    this.#told = percent;
    this.#tell(this.#share);
  }

  /** So many more files were found. */
  searched = (count: number): void => {
    this.#searched += count;
    this.#is((SEARCHING * this.#searched) / (this.#searched + MANY));
  };

  /** Everything there is to do from here on, in place of what somebody expected before. */
  expect(all: Readonly<Partial<Record<What, number>>>): void {
    this.#left.clear();
    for (const what of ['asked', 'read', 'record', 'end', 'byte'] as const) this.#left.set(what, all[what] ?? 0);
  }

  /** What nobody expected doesn't count. */
  did(what: What, count = 1): void {
    const left = this.#left.get(what) ?? 0;
    const own = Math.min(count, left);
    if (own === 0) return;
    const all = Array.from(this.#left, ([one, many]) => COSTS[one] * many).reduce((sum, cost) => sum + cost, 0);
    this.#left.set(what, left - own);
    this.#is(this.#share + ((1 - this.#share) * COSTS[what] * own) / all);
  }
}
