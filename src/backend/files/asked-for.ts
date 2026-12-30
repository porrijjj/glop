/**
 * What a change knows of the files of its project. Nobody can wait in the middle of one, so it goes on without what it doesn't
 * know yet. That is fetched then, and the change is worked out again from the start.
 */
import { Answers } from './answers.ts';
import { newId } from './ids.ts';
import { Gathering, type Portion, type Whole } from './look.ts';
import type { NotRead } from './shut.ts';

/** What is at the place of a folder, for whoever wants to put something there. */
export interface Spot {
  readonly isThere: boolean;
  /** The first on the way there that isn't a folder. A link is none, since nothing is looked for behind one. */
  readonly other: string | undefined;
  /** Whether that is a link. */
  readonly isLink: boolean;
  /** Whether `list` looks into it, also when it isn't there yet. */
  readonly isListed: boolean;
}

/** What a change asks whatever keeps the files of its project. */
export interface Asks {
  /**
   * Every file of Glopper with its mark, or only those in these folders, some at a time and in no order. An event only says
   * that it never changes, as `NEVER_CHANGES` explains.
   */
  readonly list: (folders?: readonly string[]) => AsyncIterable<Portion>;
  readonly spots: (folders: readonly string[]) => Promise<ReadonlyMap<string, Spot>>;
  /** All that is in each of these files, exactly as it is there. */
  readonly contents: (places: readonly string[]) => Promise<ReadonlyMap<string, Buffer | NotRead>>;
  /** The names of all that is right in each of these folders. One that isn't there, or is none, has no answer. */
  readonly inside: (folders: readonly string[]) => Promise<ReadonlyMap<string, readonly string[] | NotRead>>;
  /**
   * The full path of each of these files on this computer, for what can only open one there, such as a tool. It can be a copy,
   * so nobody writes into it, but they lie to each other as in the project. What isn't there, isn't a file or lies outside of
   * the project has none.
   */
  readonly real: (places: readonly string[]) => Promise<ReadonlyMap<string, string | NotRead>>;
}

/** Each gives nothing while that isn't known yet. */
export interface Known {
  readonly content: (place: string) => Buffer | NotRead | undefined;
  /** None are in a folder that isn't there. */
  readonly names: (folder: string) => readonly string[] | NotRead | undefined;
  /** Every file of Glopper in a folder. */
  readonly found: (folder: string) => Whole | undefined;
  readonly spot: (folder: string) => Spot | undefined;
  /** The full path of a file on this computer. */
  readonly real: (place: string) => string | NotRead | undefined;
  /** The ID that the change makes as its first, its second and so on. */
  readonly id: (count: number) => string;
}

/** All that `list` says of each of these folders. */
async function foundIn({ list }: Asks, folders: readonly string[]): Promise<ReadonlyMap<string, Whole>> {
  const found = folders.map(async (folder): Promise<[string, Whole]> => {
    const all = new Gathering();
    for await (const some of list([folder])) all.add(some);
    return [folder, all.whole];
  });
  return new Map(await Promise.all(found));
}

/** What a change asks for can depend on what is in other files, but only a few times. */
const MOST = 20;

export class AskedFor implements Known {
  readonly #contents: Answers<Buffer | NotRead>;
  readonly #names: Answers<readonly string[] | NotRead>;
  readonly #found: Answers<Whole>;
  readonly #spots: Answers<Spot>;
  readonly #real: Answers<string | NotRead>;
  readonly #ids: string[] = [];
  #times = 0;

  constructor(asks: Asks) {
    const { contents, inside, spots, real } = asks;
    this.#contents = new Answers(contents, { code: 'ENOENT' });
    this.#names = new Answers<readonly string[] | NotRead>(inside, []);
    this.#found = new Answers((folders) => foundIn(asks, folders), new Gathering().whole);
    this.#spots = new Answers(spots, { isThere: false, other: undefined, isLink: false, isListed: true });
    this.#real = new Answers<string | NotRead>(real, { code: 'ENOENT' });
  }

  content = (place: string): Buffer | NotRead | undefined => this.#contents.of(place);
  names = (folder: string): readonly string[] | NotRead | undefined => this.#names.of(folder);
  found = (folder: string): Whole | undefined => this.#found.of(folder);
  spot = (folder: string): Spot | undefined => this.#spots.of(folder);
  real = (place: string): string | NotRead | undefined => this.#real.of(place);
  /** The same each time the change is worked out, or it would ask for the files of another one every time. */
  id = (count: number): string => (this.#ids[count] ??= newId());

  get #all() {
    return [this.#contents, this.#names, this.#found, this.#spots, this.#real];
  }

  /** Whether something was decided without all that it depends on. */
  get isMissing(): boolean {
    return this.#all.some((one) => one.isMissing);
  }

  async fetch(): Promise<void> {
    this.#times += 1;
    if (this.#times > MOST) throw new Error('A change asks for other files each time it is worked out');
    await Promise.all(this.#all.map((one) => one.fetch()));
  }
}
