/**
 * What Glopper remembers about this computer, whatever the project: where projects and extensions are on it, and how the
 * Glopper that runs here is reached. It means nothing anywhere else, so it always lies on this disk, and nobody has to wait for it.
 */
import { existsSync, readFileSync } from 'node:fs';
import { keepsOn } from '#backend/storage/disk/keeps.ts';
import type { Format } from './json.ts';
import { OwnText, type Tried, without } from './own-text.ts';

export class AtHome<Of> {
  readonly #own: OwnText<Of>;

  constructor(name: string, format: Format<Of>) {
    this.#own = new OwnText(name, format);
  }

  /** `home` is the folder of whoever uses this computer. */
  read(home: string): Of | undefined {
    const file = this.#own.called(keepsOn(home));
    if (!existsSync(file)) return undefined;
    let text = '';
    try {
      text = readFileSync(file, 'utf8');
    } catch (error) {
      throw this.#own.unreadable(file, error);
    }
    return this.#own.in(file, text);
  }

  /** The same while everything else goes on. */
  readAside = (home: string): Promise<Of | undefined> => this.#own.read(keepsOn(home));

  tried(home: string): Tried<Of> {
    try {
      return { saved: this.read(home) };
    } catch (error) {
      return without(error);
    }
  }

  change = <Now extends Of>(home: string, work: (before: Of | undefined) => Now | Promise<Now>): Promise<Now> =>
    this.#own.change(keepsOn(home), work);
}
