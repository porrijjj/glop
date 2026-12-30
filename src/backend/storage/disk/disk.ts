/** The storage that is a folder on this computer. */
import type { Mark, Portion } from '#backend/files/look.ts';
import type { Names } from '#backend/files/names.ts';
import type { Line } from '#backend/files/turn.ts';
import type { Listener, Listening, NotRead, Now, Storage } from '#backend/storage/storage.ts';
import { Messages } from './messages.ts';
import { contentsAt, marksAt, namesIn, textsAt } from './reading.ts';
import { leftAt, nowAt } from './some.ts';
import { InLine, settledChanges, settleFirst } from './turns.ts';
import { walking } from './walk.ts';

export class Disk implements Storage {
  readonly #root: string;

  constructor(root: string) {
    this.#root = root;
  }

  list = (folders: readonly string[] = ['']): AsyncIterable<Portion> => walking(this.#root, folders);

  marks = (places: readonly string[]): Promise<ReadonlyMap<string, Mark>> => marksAt(this.#root, places);
  inside = (folders: readonly string[]): Promise<ReadonlyMap<string, readonly string[] | NotRead>> =>
    namesIn(this.#root, folders);
  contents = (places: readonly string[]): Promise<ReadonlyMap<string, Buffer | NotRead>> =>
    contentsAt(this.#root, places);
  texts = (places: readonly string[]): Promise<ReadonlyMap<string, string | NotRead>> => textsAt(this.#root, places);

  now = (names: Names): Promise<Now | undefined> => nowAt(this.#root, names);

  left = (names: Names): Promise<readonly string[]> => leftAt(this.#root, names);

  line = (): Line => new InLine(this.#root);

  settle = (): Promise<void> => Promise.try(settleFirst, this.#root);

  changes = (): Promise<number> => Promise.try(settledChanges, this.#root);

  // Where the system can't tell, this fails as a promise too
  listen = (listener: Listener): Promise<Listening> => Promise.try(() => new Messages(this.#root, listener));
}
