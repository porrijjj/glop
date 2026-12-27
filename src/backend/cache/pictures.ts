/** Pictures that Glopper keeps for this computer, each under a fingerprint. */
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { folderFor } from '#backend/files/lock.ts';

/**
 * The folders there are, and what a picture in each ends with. `previews` are the small ones of files, which the page draws
 * once, under the fingerprint of the file. After it comes one of how its type draws, and of the other files that it needs, such
 * as the pictures of a model. `websites` are those that a website has for a link, just as they came.
 */
const ENDINGS = { previews: '.webp', websites: '' };

/** The fingerprint of its file. */
export const markIn = (drawn: string): string => drawn.split('-', 1).join('');

export class Pictures {
  readonly #folder: string;
  readonly #ending: string;

  constructor(root: string, folder: keyof typeof ENDINGS) {
    this.#folder = join(folderFor(root), folder);
    this.#ending = ENDINGS[folder];
  }

  placeOf = (drawn: string): string => join(this.#folder, drawn + this.#ending);
  has = (drawn: string): boolean => existsSync(this.placeOf(drawn));

  /** Written beside its place first, so nobody ever sees half of one. */
  keep(drawn: string, content: Uint8Array): void {
    mkdirSync(this.#folder, { recursive: true });
    const draft = join(this.#folder, `${drawn}.${process.pid}`);
    writeFileSync(draft, content);
    renameSync(draft, this.placeOf(drawn));
  }

  /** Deletes those that `isWanted` doesn't want. */
  only(isWanted: (drawn: string) => boolean): void {
    if (!existsSync(this.#folder)) return;
    for (const name of readdirSync(this.#folder))
      if (!isWanted(basename(name, this.#ending))) rmSync(join(this.#folder, name), { force: true });
  }
}
