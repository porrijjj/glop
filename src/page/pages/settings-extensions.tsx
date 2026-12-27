/** The extensions that are installed on this computer: those of the open project, and then the others. */
import { useState } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { useInstalled, useLibraries, type Installed } from '#page/data/settings.ts';
import { Entries } from '#page/pieces/entry.tsx';
import { Says } from '#page/pieces/says.tsx';
import { ExtensionSection, SearchOver } from './extension-list.tsx';
import { hasWords, InstalledRow, Moved, type Notes } from './extension-rows.tsx';
import { Failed } from './updates.tsx';

interface Props {
  project: ProjectId | undefined;
  notes: Notes;
}

export function Extensions({ project, notes }: Props) {
  const [words, setWords] = useState('');
  const [moved] = useState(() => new Moved());
  const { data, error } = useInstalled(project);
  const { data: said } = useLibraries();
  const listed = said?.libraries.flatMap(({ extensions }) => extensions);
  /** Another one can have the same ID, so one that is here also has to be from the same repo. */
  const listedAs = ({ id, repo, isHere }: Installed) =>
    listed?.find((one) => one.id === id && (!isHere || one.repo === repo));
  const found = data?.extensions
    .map((one) => ({ one, listed: listedAs(one) }))
    .filter(({ one, listed: its }) => hasWords(words, one.name, one.id, one.about, its?.about, its?.by))
    .toSorted(({ one: a }, { one: b }) => a.name.localeCompare(b.name));
  const rowsOf = (all: typeof found = []) => (
    <Entries>
      {all.map(({ one, listed: its }) => (
        <InstalledRow key={one.id} one={one} listed={its} note={notes[one.id]} {...{ project, moved }} />
      ))}
    </Entries>
  );
  const sections = [
    { title: 'In this project', all: found?.filter(({ one }) => one.isUsed) },
    { title: 'Also on this computer', all: found?.filter(({ one }) => !one.isUsed) },
  ].filter(({ all = [] }) => all.length > 0);
  return (
    <>
      <SearchOver label="Search extensions" words={words} setWords={setWords}>
        <Failed why={error?.message} />
        {!found && !error && <Entries loading icon="shapes" />}
      </SearchOver>
      {found?.length === 0 && <Says>{words.trim() === '' ? 'No extensions.' : 'No matching extensions.'}</Says>}
      {project === undefined ? (
        <div className="px-side pt-4 pb-5 text-2">{rowsOf(found)}</div>
      ) : (
        sections.map(({ title, all }, i) => (
          <ExtensionSection key={title} title={title} first={i === 0}>
            {rowsOf(all)}
          </ExtensionSection>
        ))
      )}
    </>
  );
}
