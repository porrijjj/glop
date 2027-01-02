/** Finds the files that aren't in the project by their place: those that extensions bring, and those in folders outside that a project has. */
import { statSync } from 'node:fs';
import { join } from 'node:path';
import { outsideFile } from '#backend/rules/files.ts';
import { PROJECT } from '#backend/rules/whole-ids.ts';
import { isInside } from './inside.ts';
import type { Mark } from './look.ts';
import { type KnownOutside, type OutsideFolder, outsideOf } from './outside-known.ts';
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

/** Where a file lies that isn't in the project. */
interface Lies {
  /** Its folder on this computer. None while that isn't here. */
  readonly folder: string | undefined;
  /** The path from there. */
  readonly path: string;
  readonly isOutside: boolean;
}

interface Here {
  readonly extensions: readonly { readonly id: string; readonly folder: string }[];
  readonly outside: readonly KnownOutside[];
}
/** What the project in this folder has on this computer. */
export const foldersFor = ({ extensions, outside }: Here, root: string): Folders =>
  new Folders(extensions, outsideOf(outside, root));

export class Folders {
  readonly #extensions: ReadonlyMap<string, string>;
  readonly #outside: ReadonlyMap<string, string>;

  constructor(extensions: Here['extensions'], outside: readonly OutsideFolder[] = []) {
    this.#extensions = new Map(extensions.map(({ id, folder }) => [id, folder]));
    this.#outside = new Map(outside.map(({ name, folder }) => [name, folder]));
  }

  /** None for a file in the project. */
  find(place: string): Lies | undefined {
    const outside = outsideFile(place);
    if (outside) return { folder: this.#outside.get(outside.folder), path: outside.path, isOutside: true };
    const inside = inExtension(place);
    if (inside === undefined) return undefined;
    const [id = '', ...names] = inside.split('/');
    return { folder: this.#extensions.get(id), path: names.join('/'), isOutside: false };
  }

  /** Its full path with `/`, also when it isn't there. None for one in the project, and while this computer doesn't have its folder or its extension. */
  file(place: string): string | undefined {
    const { folder, path = '' } = this.find(place) ?? {};
    return folder === undefined ? undefined : join(folder, path).replaceAll('\\', '/');
  }

  /**
   * The size and date of one that an extension brings. None when it isn't there, or when a link leads out of the folder. One that
   * `isKnown` was looked at before. While nobody can tell where it really is, it is the code that the system gave.
   */
  mark(place: string, isKnown: (mark: Mark) => boolean): Answer<Mark> {
    const { folder, path = '', isOutside = true } = this.find(place) ?? {};
    if (folder === undefined || isOutside) return undefined; // nobody waits for a drive that can sleep
    return asked(() => {
      const file = statSync(join(folder, path));
      const mark = { size: file.size, changed: file.mtimeMs };
      return file.isFile() && (isKnown(mark) || isInside(folder, path)) ? mark : undefined;
    });
  }
}
