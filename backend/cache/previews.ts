/** The small pictures of files, which the page draws once for this computer. Each has the fingerprint of its file as its name. */
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { folderFor } from '#backend/files/lock.ts';

const ENDING = '.webp';

export class Previews {
  readonly #folder: string;

  constructor(root: string) {
    this.#folder = join(folderFor(root), 'previews');
  }

  placeOf = (mark: string): string => join(this.#folder, mark + ENDING);
  has = (mark: string): boolean => existsSync(this.placeOf(mark));

  /** Written beside its place first, so nobody ever sees half of one. */
  keep(mark: string, content: Buffer): void {
    mkdirSync(this.#folder, { recursive: true });
    const draft = join(this.#folder, `${mark}.${process.pid}`);
    writeFileSync(draft, content);
    renameSync(draft, this.placeOf(mark));
  }

  /** Deletes those that `isWanted` doesn't want. */
  only(isWanted: (mark: string) => boolean): void {
    if (!existsSync(this.#folder)) return;
    for (const name of readdirSync(this.#folder))
      if (!isWanted(basename(name, ENDING))) rmSync(join(this.#folder, name), { force: true });
  }
}
