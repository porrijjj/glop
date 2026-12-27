/** The extensions that are installed on this computer, in one list. Those of the open project come first. */
import { useState } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { useInstalled, useLibraries, type Installed } from '#page/data/settings.ts';
import { Entries } from '#page/pieces/entry.tsx';
import { Says } from '#page/pieces/says.tsx';
import { Search } from '#page/pieces/search.tsx';
import { hasWords, InstalledRow, type Notes } from './extension-rows.tsx';
import { Failed } from './updates.tsx';

interface Props {
  project: ProjectId | undefined;
  notes: Notes;
}

export function Extensions({ project, notes }: Props) {
  const [words, setWords] = useState('');
  const { data, error } = useInstalled(project);
  const { data: said } = useLibraries();
  const listed = said?.libraries.flatMap(({ extensions }) => extensions);
  /** Another one can have the same ID, so one that is here also has to be from the same repo. */
  const listedAs = ({ id, repo, isHere }: Installed) =>
    listed?.find((one) => one.id === id && (!isHere || one.repo === repo));
  const rows = data?.extensions
    .map((one) => ({ one, listed: listedAs(one) }))
    .filter(({ one, listed: its }) => hasWords(words, one.name, one.id, one.about, its?.about, its?.by))
    .toSorted(({ one: a }, { one: b }) => Number(b.isUsed) - Number(a.isUsed) || a.name.localeCompare(b.name));
  return (
    <div className="grid gap-4 px-side pt-4 pb-5 text-2">
      <Search label="Search extensions" value={words} onChange={setWords} />
      <Failed why={error?.message} />
      {rows?.length === 0 ? (
        <Says>{words.trim() === '' ? 'No extensions.' : 'No matching extensions.'}</Says>
      ) : (
        <Entries loading={!rows && !error} icon="shapes">
          {rows?.map(({ one, listed: its }) => (
            <InstalledRow key={one.id} one={one} listed={its} note={notes[one.id]} project={project} />
          ))}
        </Entries>
      )}
    </div>
  );
}
