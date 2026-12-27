/** Files that others need to be shown, such as the pictures of a model. */
import { closeSync, fstatSync, openSync } from 'node:fs';
import { join, posix } from 'node:path';
import { contentOf } from './content.ts';
import { type FileType, typeOf, workingCode, wrongWith } from './file-type.ts';
import { stumbled } from './stumbled.ts';
import { measureWith } from './type-code.ts';

/** Such a path is written like an address, but one can have a percent sign that stands for itself. */
function plain(name: string): string {
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}

/** Where a file lies that another one names, from the folder of the project like that one. */
export const placeBeside = (file: string, name: string): string => posix.join(posix.dirname(file), plain(name));

function namedIn(types: readonly FileType[], root: string, place: string): readonly string[] {
  const type = typeOf(types, place);
  const code = type && workingCode(type);
  if (!code) {
    if (type) for (const why of wrongWith(type)) stumbled(type, place, why);
    return [];
  }
  const file = openSync(join(root, place), 'r');
  try {
    return measureWith(code, contentOf(file, fstatSync(file).size))?.names ?? [];
  } catch (error) {
    stumbled(type, place, error); // nobody is kept from handing in by that
    return [];
  } finally {
    closeSync(file);
  }
}

/** What has to be handed in with these files, so that a review covers all that it shows, in a sentence each. Places are from the folder of the project. */
export const lacking = (types: readonly FileType[], root: string, places: readonly string[]): string[] =>
  places.flatMap((place) =>
    namedIn(types, root, place)
      .map((name) => placeBeside(place, name))
      .filter((needed) => !places.includes(needed))
      .map((needed) => `${place} depends on ${needed}; hand it in together`),
  );
