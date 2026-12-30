/** Finds files by their place, those of a project and those that extensions bring. */
import { statSync } from 'node:fs';
import { join } from 'node:path';
import { PROJECT } from '#backend/rules/whole-ids.ts';
import { isInside } from './inside.ts';
import type { Mark } from './look.ts';
import { HOME } from './places.ts';
import { type Answer, asked } from './shut.ts';

const EXTENSIONS = '.glopper/extensions/';
/**
 * What the place of each file of an extension begins with. Nobody can list a file of Glopper, so no record can say that
 * one of a project comes from an extension.
 */
export const placeOfExtension = (id: string): string => EXTENSIONS + id;
/** The same for what a project brings itself, which has no such ID. */
export const placeOfRows = (id: string): string => (id === PROJECT ? HOME : placeOfExtension(id));
/** The ID of its extension and its path from there, as in `cakes/files/good.png`. None for a file of a project. */
export const inExtension = (place: string): string | undefined =>
  place.startsWith(EXTENSIONS) ? place.slice(EXTENSIONS.length) : undefined;

/** Where a file lies: a folder of this computer, and the path from there. */
type Lies = readonly [folder: string, path: string];

export class Folders {
  readonly #root: string;
  readonly #extensions: ReadonlyMap<string, string>;

  /** `root` is the folder of the project. */
  constructor(root: string, extensions: readonly { readonly id: string; readonly folder: string }[]) {
    this.#root = root;
    this.#extensions = new Map(extensions.map(({ id, folder }) => [id, folder]));
  }

  #find(place: string): Lies | undefined {
    const inside = inExtension(place);
    if (inside === undefined) return [this.#root, place];
    const [id = '', ...names] = inside.split('/');
    const folder = this.#extensions.get(id);
    return folder === undefined ? undefined : [folder, names.join('/')];
  }

  /** Its full path, also when it isn't there. None for one of an extension that isn't here. */
  file(place: string): string | undefined {
    const lies = this.#find(place);
    return lies && join(...lies);
  }

  /**
   * Its size and date. None when it isn't there, or when a link leads out of the folder. One that `isKnown` was looked at
   * before. While nobody can tell where it really is, it is the code that the system gave.
   */
  mark(place: string, isKnown: (mark: Mark) => boolean): Answer<Mark> {
    const lies = this.#find(place);
    if (!lies) return undefined;
    return asked(() => {
      const file = statSync(join(...lies));
      const mark = { size: file.size, changed: file.mtimeMs };
      return file.isFile() && (isKnown(mark) || isInside(...lies)) ? mark : undefined;
    });
  }
}
