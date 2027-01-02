/** Says when somebody attaches a page alone although it loads other files, such as its scripts. Nothing is refused for it. */
import type { Now } from '#backend/cache/now.ts';
import type { Change } from '#backend/files/change.ts';
import { loadedAlone } from '#backend/files/beside.ts';
import { folderOf } from '#backend/files/places.ts';
import { OPENS } from '#backend/files/whole-folder.ts';

interface Alone {
  /** The files that somebody named, from the folder of the project, or full paths. */
  readonly places: readonly string[];
  /** The folder that the others have to be in. */
  readonly folder: string;
  /** All that are attached with them or already were. */
  readonly along: ReadonlySet<string>;
}

/** The folder to name in place of a page. None for one that isn't found in there, or when it has far more than the page. */
function folderFor(place: string, folder: string): string | undefined {
  const own = folderOf(place);
  const isIt = place.toLowerCase().endsWith(`/${OPENS}`);
  return isIt && own !== folder ? own : undefined;
}

export const loadsMore = ({ types }: Pick<Now, 'types'>, { places, folder, along }: Alone, all: Change): string[] =>
  places.flatMap((place) => {
    const [first, ...others] = loadedAlone(types, all, { place, folder, along });
    if (first === undefined) return [];
    const isOne = others.length === 0;
    const more = `${others.length} more ${others.length === 1 ? 'file' : 'files'}`;
    const lacks = isOne ? `${first}, which is not attached` : `${first} and ${more} that are not attached`;
    const whole = folderFor(place, folder);
    const does =
      whole === undefined ? `name ${isOne ? 'that file' : 'each file'} as well` : `name its folder: ${whole}`;
    return `${place} uses ${lacks}. To attach ${isOne ? 'it' : 'them'} too, ${does}`;
  });
