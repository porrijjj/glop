/** The files of a folder that somebody names, once they are known. */
import { posix } from 'node:path';
import { isInstalled } from './below.ts';
import type { Change } from './change.ts';
import { MARKER } from './places.ts';
import { isGone } from './shut.ts';
import { NotSaved, refusedIn } from './write.ts';

/** By their paths from there. None when it isn't a folder, and while nobody knows that yet. Refuses one that somebody still builds from. */
export function filesIn(
  { known }: Pick<Change, 'known'>,
  called: string,
  place: string,
): readonly string[] | undefined {
  const below = known.below(place);
  if (below === undefined) return undefined;
  if ('code' in below) {
    if (isGone(below)) return undefined;
    throw refusedIn(called, below.code);
  }
  if (below.some(isInstalled))
    throw new NotSaved(
      `${called} is the source of a page, not a finished build. Build it, then name the folder that has the result`,
    );
  return below.filter((file) => posix.basename(file) !== MARKER);
}
