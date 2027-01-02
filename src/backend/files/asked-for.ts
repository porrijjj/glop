/**
 * What a change knows of the files of its project. Nobody can wait in the middle of one, so it goes on without what it doesn't
 * know yet. That is fetched then, and the change is worked out again from the start.
 */
import { isAbsolute } from 'node:path';
import { byCharacter } from '#backend/rules/lists.ts';
import { Answers, type Next } from './answers.ts';
import type { Fingerprints } from './fingerprints.ts';
import { newId } from './ids.ts';
import { Gathering, type Portion, type Whole } from './look.ts';
import type { Print, Reads } from './prints.ts';
import { belowOnComputer } from './read-on-computer.ts';
import type { NotRead } from './shut.ts';
import type { ReadyCopy } from './write.ts';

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
export interface Asks extends Reads {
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
   * Every file in each of these folders and the folders in it, by its path from there. It goes behind no link. What isn't
   * there, isn't a folder or lies outside of the project has none.
   */
  readonly below: (folders: readonly string[]) => Promise<ReadonlyMap<string, readonly string[] | NotRead>>;
  /**
   * Where in the project each of these files really is, however somebody wrote its place: a link can lead there, and Windows
   * also finds a name in other letters. What isn't there, isn't a file or lies outside of the project has none.
   */
  readonly places: (places: readonly string[]) => Promise<ReadonlyMap<string, string | NotRead>>;
  /**
   * The full path of each of these files on this computer, for what can only open one there, such as a tool. It can be a copy,
   * so nobody writes into it, but they lie to each other as in the project. What isn't there, isn't a file or lies outside of
   * the project has none.
   */
  readonly real: (places: readonly string[]) => Promise<ReadonlyMap<string, string | NotRead>>;
  /**
   * Copies a file before anybody has the project, so that nobody waits for that. Its `source` is said as in `Copy`.
   * Refuses when it can't, and then nothing is left of it.
   */
  readonly copyFirst: (source: string) => Promise<ReadyCopy>;
}

/** Each gives nothing while that isn't known yet. */
export interface Known {
  readonly content: (place: string) => Buffer | NotRead | undefined;
  /** None are in a folder that isn't there. */
  readonly names: (folder: string) => readonly string[] | NotRead | undefined;
  /** Every file in a folder, in order of their names. The folder is one of the project, or a full path when it lies elsewhere on this computer. */
  readonly below: (folder: string) => readonly string[] | NotRead | undefined;
  /** Every file of Glopper in a folder. */
  readonly found: (folder: string) => Whole | undefined;
  readonly spot: (folder: string) => Spot | undefined;
  /** Where a file of the project really is. */
  readonly place: (place: string) => string | NotRead | undefined;
  /** What is in a file, by its place in the project or by its full path when it lies elsewhere on this computer. */
  readonly print: (file: string) => Print | NotRead | undefined;
  /** The full path of a file on this computer. `next` says which others that leads to, so a long chain of them is fetched at once. */
  readonly real: (place: string, next?: Next<string | NotRead>) => string | NotRead | undefined;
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

async function belowAny({ below }: Asks, folders: readonly string[]): ReturnType<Asks['below']> {
  const { here = [], there = [] } = Object.groupBy(folders, (folder) => (isAbsolute(folder) ? 'here' : 'there'));
  const [elsewhere, inside] = await Promise.all([belowOnComputer(here), below(there)]);
  return new Map(
    [...elsewhere, ...inside].map(([folder, files]) => [folder, 'code' in files ? files : files.toSorted(byCharacter)]),
  );
}

/** What a change asks for can depend on what is in other files, but only a few times. */
const MOST = 20;

export class AskedFor implements Known {
  readonly #contents: Answers<Buffer | NotRead>;
  readonly #names: Answers<readonly string[] | NotRead>;
  readonly #below: Answers<readonly string[] | NotRead>;
  readonly #found: Answers<Whole>;
  readonly #spots: Answers<Spot>;
  readonly #places: Answers<string | NotRead>;
  readonly #prints: Answers<Print | NotRead>;
  readonly #real: Answers<string | NotRead>;
  readonly #ids: string[] = [];
  #times = 0;

  constructor(asks: Asks, fingerprints: Fingerprints) {
    const { contents, inside, spots, places, real } = asks;
    this.#contents = new Answers(contents, { code: 'ENOENT' });
    this.#names = new Answers<readonly string[] | NotRead>(inside, []);
    this.#below = new Answers<readonly string[] | NotRead>((folders) => belowAny(asks, folders), { code: 'ENOENT' });
    this.#found = new Answers((folders) => foundIn(asks, folders), new Gathering().whole);
    this.#spots = new Answers(spots, { isThere: false, other: undefined, isLink: false, isListed: true });
    this.#places = new Answers<string | NotRead>(places, { code: 'ENOENT' });
    this.#prints = new Answers<Print | NotRead>((files) => fingerprints.of(asks, files), { code: 'ENOENT' });
    this.#real = new Answers<string | NotRead>(real, { code: 'ENOENT' });
  }

  content = (place: string): Buffer | NotRead | undefined => this.#contents.of(place);
  names = (folder: string): readonly string[] | NotRead | undefined => this.#names.of(folder);
  below = (folder: string): readonly string[] | NotRead | undefined => this.#below.of(folder);
  found = (folder: string): Whole | undefined => this.#found.of(folder);
  spot = (folder: string): Spot | undefined => this.#spots.of(folder);
  place = (place: string): string | NotRead | undefined => this.#places.of(place);
  print = (file: string): Print | NotRead | undefined => this.#prints.of(file);
  real: Known['real'] = (place, next) => this.#real.of(place, next);
  /** The same each time the change is worked out, or it would ask for the files of another one every time. */
  id = (count: number): string => (this.#ids[count] ??= newId());

  get #all() {
    return [this.#contents, this.#names, this.#below, this.#found, this.#spots, this.#places, this.#prints, this.#real];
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
