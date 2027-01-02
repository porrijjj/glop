/** What comes along with the files that somebody shows in a comment, by the same rule as in a stage, and what doesn't. */
import type { Now } from '#backend/cache/now.ts';
import type { Change } from '#backend/files/change.ts';
import { neededBy } from '#backend/files/needed.ts';
import type { SavedRecord } from '#backend/files/read.ts';
import { singleFrom, withOthers, type WithOthers } from '#backend/files/single.ts';
import { folderFrom } from '#backend/files/whole-folder.ts';
import { isAddress } from '#backend/rules/files.ts';
import { loadsMore } from './loads-more.ts';
import { whyNot } from './needed-too.ts';

interface Coming {
  /** Those that bring others, by what somebody called each. */
  readonly singles: ReadonlyMap<string, WithOthers>;
  /** What doesn't come along, one sentence each. */
  readonly lacking: readonly string[];
}

/** One whose others were all named beside it stays one of them, so they lie to each other as they did. */
export function comingAlong(
  { types }: Pick<Now, 'types'>,
  saved: SavedRecord,
  files: readonly string[],
  all: Change,
): Coming {
  const own = 'folder' in saved ? saved.folder : undefined;
  const alone = files.filter((file) => !isAddress(file) && !folderFrom(all, file, own));
  const named = new Map(alone.map((file) => [file, singleFrom(saved, file, all)]));
  const along = new Set(Array.from(named.values(), ({ place }) => place));
  const singles = new Map<string, WithOthers>();
  const lacking: string[] = [];
  for (const [called, { place, folder }] of named) {
    const needed = neededBy(types, all, { places: [place], folder });
    const there = needed.filter(({ state }) => state === 'there').map((one) => one.place);
    if (there.some((one) => !along.has(one))) singles.set(called, withOthers(place, there));
    lacking.push(
      ...needed.filter(({ state }) => state !== 'there').map((one) => whyNot(one, folder, all)),
      ...loadsMore({ types }, { places: [place], folder, along }, all),
    );
  }
  return { singles, lacking };
}
