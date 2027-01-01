/** Cuts what would be too long, and says what to type for all of it. */

/** A few letters are enough to tell files from any others. */
const SHORT = 8;
export const shortOf = (revision: string): string => revision.slice(0, SHORT);
/** Files in a line. */
const FEW = 6;

interface Step {
  readonly stage: unknown;
  readonly part?: string | undefined;
}

/** What to type for all about a step, or about one revision of it. `id` is that of its record. */
export const commandFor = ({ id }: { readonly id: string }, { stage, part }: Step, revision?: string): string =>
  [
    'glopper show',
    id,
    '--stage',
    stage,
    ...(part === undefined ? [] : ['--part', part]),
    ...(revision === undefined ? [] : ['--revision', revision]),
  ].join(' ');

/** The first ones, and how many more there are. `all` is what to type for those. */
export function few(names: readonly string[], all: string): string {
  const more = names.length - FEW;
  return [...names.slice(0, FEW), ...(more > 0 ? [`and ${more} more (${all})`] : [])].join(', ');
}

/** Letters of a longer text that say whether to read on, and of one that somebody has to do something about. */
export const BRIEF = 160;
export const LONGER = 400;
/** To leave out so few would save nothing, since that has to be said too. */
const SPARE = 40;

/** Cuts the longer texts about one thing to their beginning, and says once what to type for all of it. */
export class Cut {
  readonly #all: string;
  #isCut = false;

  constructor(all: string) {
    this.#all = all;
  }

  start(text: string, most: number): string {
    const letters = Array.from(text);
    if (letters.length <= most + SPARE) return text;
    this.#isCut = true;
    const begins = letters.slice(0, most).join('');
    const words = begins.replace(/\s+\S*$/u, '');
    return `${words}… (${(letters.length - Array.from(words).length).toLocaleString('en')} more characters)`;
  }

  /** `more` is what isn't there at all, such as "2 results". */
  rest(more: readonly string[] = []): string[] {
    if (more.length > 0) return [`In full, with ${more.join(' and ')}: ${this.#all}`];
    return this.#isCut ? [`In full: ${this.#all}`] : [];
  }
}
