/** The lists somebody asked for lately, as long as nothing changes, so going on in one is fast. */
import type { Fold, Heading } from './arrange.ts';
import { type Asked, type Everything, MOST } from './everything.ts';
import { Lately } from './lately.ts';
import { type Chosen, List } from './list.ts';

export interface Shown {
  readonly list: List;
  readonly headings: readonly Heading[];
}

export class Lists {
  readonly #all: Everything;
  readonly #lists = new Lately<List>(MOST);
  readonly #headings = new Lately<readonly Heading[]>(MOST);

  constructor(all: Everything) {
    this.#all = all;
  }

  /** A list with its headings. */
  show(asked: Asked, chosen: Chosen, folds: readonly Fold[]): Shown {
    const { filters, not, ...others } = chosen;
    const key = JSON.stringify([asked, others, filters && [...filters], not && [...not]]);
    const list = this.#lists.get(key, () => new List(this.#all.gathered(asked), chosen));
    return { list, headings: this.#headings.get(`${key} ${JSON.stringify(folds)}`, () => list.headings(folds)) };
  }
}
