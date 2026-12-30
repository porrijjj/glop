/** The storage that is a folder on this computer. */
import { promises } from 'node:fs';
import { join } from 'node:path';
import { fewAtATime } from '#backend/files/few.ts';
import type { Mark, Portion } from '#backend/files/look.ts';
import type { Names } from '#backend/files/names.ts';
import { codeOf } from '#backend/files/shut.ts';
import type { Listener, Listening, NotRead, Now, Storage } from '#backend/storage/storage.ts';
import { Messages } from './messages.ts';
import { leftAt, nowAt } from './some.ts';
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

  async inside(folders: readonly string[]): Promise<ReadonlyMap<string, readonly string[]>> {
    const inside = new Map<string, readonly string[]>();
    await fewAtATime(folders, async (folder) => {
      const names = await promises.readdir(join(this.#root, folder)).catch(() => null);
      if (names) inside.set(folder, names);
    });
    return inside;
  }

  now = (names: Names): Promise<Now | undefined> => nowAt(this.#root, names);

  async texts(places: readonly string[]): Promise<ReadonlyMap<string, string | NotRead>> {
    const texts = new Map<string, string | NotRead>();
    await fewAtATime(places, async (place) => {
      texts.set(
        place,
        await promises.readFile(join(this.#root, place), 'utf8').catch((error) => ({ code: codeOf(error) })),
      );
    });
    return texts;
  }

  left = (names: Names): Promise<readonly string[]> => leftAt(this.#root, names);

  // Where the system can't tell, this fails as a promise too
  listen = (listener: Listener): Promise<Listening> =>
    new Promise((resolve) => {
      resolve(new Messages(this.#root, listener));
    });
}
