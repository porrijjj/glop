/** The storage that is a folder on this computer. */
import { promises } from 'node:fs';
import { join } from 'node:path';
import { fewAtATime } from '#backend/files/few.ts';
import type { Mark, Portion } from '#backend/files/look.ts';
import type { Names } from '#backend/files/names.ts';
import { codeOf, isGone } from '#backend/files/shut.ts';
import type { Listener, Listening, NotRead, Now, Storage } from '#backend/storage/storage.ts';
import { Messages } from './messages.ts';
import { leftAt, nowAt } from './some.ts';
import { markOf, walking } from './walk.ts';

const notRead = (error: unknown): NotRead => ({ code: codeOf(error) });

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

  inside = async (folders: readonly string[]): Promise<ReadonlyMap<string, readonly string[] | NotRead>> => {
    const inside = new Map<string, readonly string[] | NotRead>();
    await fewAtATime(folders, async (folder) => {
      const names = await promises.readdir(join(this.#root, folder)).catch(notRead);
      if (!('code' in names && isGone(names))) inside.set(folder, names);
    });
    return inside;
  };

  contents = async (places: readonly string[]): Promise<ReadonlyMap<string, Buffer | NotRead>> => {
    const contents = new Map<string, Buffer | NotRead>();
    await fewAtATime(places, async (place) => {
      contents.set(place, await promises.readFile(join(this.#root, place)).catch(notRead));
    });
    return contents;
  };

  now = (names: Names): Promise<Now | undefined> => nowAt(this.#root, names);

  async texts(places: readonly string[]): Promise<ReadonlyMap<string, string | NotRead>> {
    const texts = new Map<string, string | NotRead>();
    await fewAtATime(places, async (place) => {
      texts.set(place, await promises.readFile(join(this.#root, place), 'utf8').catch(notRead));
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
