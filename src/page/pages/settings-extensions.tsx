/** The extensions of the open project, first those it is missing, and then the others on this computer. */
import { useEffect, useState } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { useInstalled, useListed } from '#page/data/settings.ts';
import { Entries } from '#page/pieces/entry.tsx';
import { Says } from '#page/pieces/says.tsx';
import { ExtensionSection, SearchOver, SectionComing } from './extension-list.tsx';
import { hasWords, InstalledRow, Moved, type Notes, type SetNotes } from './extension-rows.tsx';
import { MissingRow } from './missing-row.tsx';
import { LibraryFailed } from './with-retry.tsx';

interface Props {
  project: ProjectId | undefined;
  notes: Notes;
  setNotes: SetNotes;
  /** Goes to where somebody adds a library. */
  addLibrary: () => void;
}

export function Extensions({ project, notes, setNotes, addLibrary }: Props) {
  const [words, setWords] = useState('');
  const [moved] = useState(() => new Moved());
  const { data, error } = useInstalled(project);
  const { listedAs, why, canRetry, isSure, isReading } = useListed();
  useEffect(() => moved.are(data?.extensions.map(({ id }) => id) ?? []), [data, moved]);
  const found = data?.extensions
    .map((one) => {
      const its = listedAs(one);
      return { one, listed: its, name: one.isHere ? one.name : (its?.name ?? one.name) };
    })
    .filter(({ one, listed: its }) => hasWords(words, one.name, one.id, one.about, its?.name, its?.about, its?.by))
    .toSorted((a, b) => a.name.localeCompare(b.name));
  /** Whether what a library lists could still change what a row says. */
  const isUnsure = found?.some(({ one, listed }) => one.isMissing && !one.isHere && !listed) === true;
  const rowsOf = (all: typeof found = []) => (
    <Entries>
      {all.map(({ one, listed }) =>
        one.isMissing && !one.isHere ? (
          <MissingRow key={one.id} {...{ one, listed, isSure, isReading, project, moved, setNotes, addLibrary }} />
        ) : (
          <InstalledRow key={one.id} note={notes[one.id]} {...{ one, listed, project, moved }} />
        ),
      )}
    </Entries>
  );
  const sections = [
    { title: 'Missing', all: found?.filter(({ one }) => one.isMissing) },
    { title: 'In this project', all: found?.filter(({ one }) => one.isUsed && !one.isMissing) },
    { title: 'Also on this computer', all: found?.filter(({ one }) => !one.isUsed && !one.isMissing) },
  ].filter(({ all = [] }) => all.length > 0);
  return (
    <>
      <SearchOver label="Search extensions" words={words} setWords={setWords}>
        <LibraryFailed failed={error?.message} why={isUnsure ? why : undefined} canRetry={canRetry} />
      </SearchOver>
      {!found && !error && <SectionComing />}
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
