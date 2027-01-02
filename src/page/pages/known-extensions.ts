/** The extensions on this computer and those the open project needs, with what a library says about each. */
import { useEffect, useState } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { useInstalled, useListed, type Installed } from '#page/data/settings.ts';
import { hasWords, Moved } from './extension-rows.tsx';

/** Those that `isWanted` picks and that have these words, by their names. One that is moved to another place hands its focus on. */
export function useKnown(project: ProjectId | undefined, words: string, isWanted: (one: Installed) => boolean) {
  const [moved] = useState(() => new Moved());
  const { data, error } = useInstalled(project);
  const { listedAs, ...libraries } = useListed();
  const wanted = data?.extensions.filter(isWanted);
  useEffect(() => moved.are(wanted?.map(({ id }) => id) ?? []));
  const found = wanted
    ?.map((one) => {
      const listed = listedAs(one);
      return { one, listed, name: one.isHere ? one.name : (listed?.name ?? one.name) };
    })
    .filter(({ one, listed }) => hasWords(words, one.name, one.id, one.about, listed?.name, listed?.about, listed?.by))
    .toSorted((a, b) => a.name.localeCompare(b.name));
  return { found, failed: error?.message, moved, libraries };
}
