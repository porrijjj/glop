/**
 * What a change knows of the files of its project. Nobody can wait in the middle of one, so it goes on without what it doesn't
 * know yet. That is fetched then, and the change is worked out again from the start.
 */
import { Answers } from './answers.ts';
import { newId } from './ids.ts';
import type { NotRead } from './shut.ts';

/** What a change asks whatever keeps the files of its project. */
export interface Asks {
  /** All that is in each of these files, exactly as it is there. */
  readonly contents: (places: readonly string[]) => Promise<ReadonlyMap<string, Buffer | NotRead>>;
  /** The names of all that is right in each of these folders. One that isn't there, or is none, has no answer. */
  readonly inside: (folders: readonly string[]) => Promise<ReadonlyMap<string, readonly string[] | NotRead>>;
}

/** Each gives nothing while that isn't known yet. */
export interface Known {
  readonly content: (place: string) => Buffer | NotRead | undefined;
  /** None are in a folder that isn't there. */
  readonly names: (folder: string) => readonly string[] | NotRead | undefined;
  /** The ID that the change makes as its first, its second and so on. */
  readonly id: (count: number) => string;
}

/** What a change asks for can depend on what is in other files, but only a few times. */
const MOST = 20;

export class AskedFor implements Known {
  readonly #contents: Answers<Buffer | NotRead>;
  readonly #names: Answers<readonly string[] | NotRead>;
  readonly #ids: string[] = [];
  #times = 0;

  constructor({ contents, inside }: Asks) {
    this.#contents = new Answers(contents, { code: 'ENOENT' });
    this.#names = new Answers<readonly string[] | NotRead>(inside, []);
  }

  content = (place: string): Buffer | NotRead | undefined => this.#contents.of(place);
  names = (folder: string): readonly string[] | NotRead | undefined => this.#names.of(folder);
  /** The same each time the change is worked out, or it would ask for the files of another one every time. */
  id = (count: number): string => (this.#ids[count] ??= newId());

  /** Whether something was decided without all that it depends on. */
  get isMissing(): boolean {
    return this.#contents.isMissing || this.#names.isMissing;
  }

  async fetch(): Promise<void> {
    this.#times += 1;
    if (this.#times > MOST) throw new Error('A change asks for other files each time it is worked out');
    await Promise.all([this.#contents.fetch(), this.#names.fetch()]);
  }
}
