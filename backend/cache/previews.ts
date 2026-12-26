/**
 * The small pictures of files, which the page draws once for this computer. Each is called after the fingerprint of its
 * file. When that needs others, such as the texture of a model, one of those comes after it.
 */
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { folderFor } from '#backend/files/lock.ts';

const ENDING = '.webp';

/** The fingerprint of its file. */
export const markIn = (drawn: string): string => drawn.split('-', 1).join('');

export class Previews {
  readonly #folder: string;

  constructor(root: string) {
    this.#folder = join(folderFor(root), 'previews');
  }

  placeOf = (drawn: string): string => join(this.#folder, drawn + ENDING);
  has = (drawn: string): boolean => existsSync(this.placeOf(drawn));

  /** Written beside its place first, so nobody ever sees half of one. */
  keep(drawn: string, content: Buffer): void {
    mkdirSync(this.#folder, { recursive: true });
    const draft = join(this.#folder, `${drawn}.${process.pid}`);
    writeFileSync(draft, content);
    renameSync(draft, this.placeOf(drawn));
  }

  /** Deletes those that `isWanted` doesn't want. */
  only(isWanted: (drawn: string) => boolean): void {
    if (!existsSync(this.#folder)) return;
    for (const name of readdirSync(this.#folder))
      if (!isWanted(basename(name, ENDING))) rmSync(join(this.#folder, name), { force: true });
  }
}
