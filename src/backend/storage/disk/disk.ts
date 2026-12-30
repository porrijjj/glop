/** The storage that is a folder on this computer. */
import { promises } from 'node:fs';
import { join } from 'node:path';
import { fewAtATime } from '#backend/files/few.ts';
import type { Mark, Portion } from '#backend/files/look.ts';
import { HOME, isIn } from '#backend/files/places.ts';
import type { Names } from '#backend/files/names.ts';
import type { Listener, Listening, Storage } from '#backend/storage/storage.ts';
import { Messages } from './messages.ts';
import { markOf, walking } from './walk.ts';

export class Disk implements Storage {
  readonly #root: string;

  constructor(root: string) {
    this.#root = root;
  }

  list = (folders: readonly string[] = ['']): AsyncIterable<Portion> => walking(this.#root, folders);

  async marks(places: readonly string[]): Promise<ReadonlyMap<string, Mark>> {
    const marks = new Map<string, Mark>();
    await fewAtATime(places, async (place) => {
      const file = await promises.stat(join(this.#root, place)).catch(() => null);
      if (file) marks.set(place, markOf(file));
    });
    return marks;
  }

  async left(names: Names): Promise<readonly string[]> {
    const left: string[] = [];
    const folders: string[] = [];
    const came = Array.from(names).filter(([place, isMoved]) => isMoved && !isIn(place, HOME));
    await fewAtATime(came, async ([place]) => {
      const file = await promises.lstat(join(this.#root, place)).catch(() => null);
      if (file?.isSymbolicLink() === true) left.push(place);
      if (file?.isDirectory() === true) folders.push(place);
    });
    for await (const some of this.list(folders)) left.push(...some.left);
    return left;
  }

  // Where the system can't tell, this fails as a promise too
  listen = (listener: Listener): Promise<Listening> =>
    new Promise((resolve) => {
      resolve(new Messages(this.#root, listener));
    });
}
