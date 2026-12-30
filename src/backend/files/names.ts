/** Where somebody said that something changed, and what is there now. */
import type { Look, Mark } from './look.ts';

/**
 * The places that somebody named, and whether each came, went or got another name. Otherwise only what is in it changed,
 * and of a folder that says nothing, since whatever is new in there has a name of its own.
 */
export type Names = ReadonlyMap<string, boolean>;

/** The files that are there now, and nothing for each that is gone. */
export type Differences = ReadonlyMap<string, Mark | undefined>;

/** Those of these files that are at one of the places, or in it. */
export function* knownAt(files: Iterable<string>, folders: ReadonlySet<string>): Iterable<string> {
  for (const place of files)
    for (let end = place.length; end > 0; end = place.lastIndexOf('/', end - 1))
      if (folders.has(place.slice(0, end))) {
        yield place;
        break;
      }
}

/** What somebody saw, with these files as they are now. */
export function withThese({ files, shut }: Look, these: Differences): Look {
  const now = new Map(files);
  for (const [place, mark] of these)
    if (mark) now.set(place, mark);
    else now.delete(place);
  return { files: now, shut };
}
