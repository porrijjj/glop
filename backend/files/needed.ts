/** Files that others need to be shown, such as the texture of a model. */
import { closeSync, fstatSync, openSync } from 'node:fs';
import { join, posix } from 'node:path';
import { contentOf } from './content.ts';
import { type FileType, measure, typeOf } from './file-type.ts';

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
  if (!type) return [];
  const file = openSync(join(root, place), 'r');
  try {
    return measure(type, contentOf(file, fstatSync(file).size))?.names ?? [];
  } catch (error) {
    console.error(place, error); // nobody is kept from handing in by a type that stumbles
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
      .map((needed) => `${place} needs ${needed}, so hand that in with it`),
  );
