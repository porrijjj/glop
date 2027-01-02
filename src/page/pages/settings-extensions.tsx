/** The extensions of the open project, first those it is missing. */
import { useState } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { Entries } from '#page/pieces/entry.tsx';
import { Says } from '#page/pieces/says.tsx';
import { ExtensionSection, NoMatch, SearchOver, SectionComing } from './extension-list.tsx';
import { InstalledRow, type Notes, type SetNotes } from './extension-rows.tsx';
import { useKnown } from './known-extensions.ts';
import { MissingRow } from './missing-row.tsx';
import { LibraryFailed } from './with-retry.tsx';

interface Props {
  project: ProjectId;
  notes: Notes;
  setNotes: SetNotes;
  /** Goes to where somebody adds a library. */
  addLibrary: () => void;
}

export function Extensions({ project, notes, setNotes, addLibrary }: Props) {
  const [words, setWords] = useState('');
  const { found, failed, moved, libraries } = useKnown(project, words, (one) => one.isUsed || one.isMissing);
  const { why, canRetry, isSure, isReading } = libraries;
  /** Whether what a library lists could still change what a row says. */
  const isUnsure = found?.some(({ one, listed }) => one.isMissing && !one.isHere && !listed) === true;
  const sections = [
    { title: 'Missing', all: found?.filter(({ one }) => one.isMissing) },
    { title: 'In this project', all: found?.filter(({ one }) => !one.isMissing) },
  ].filter(({ all = [] }) => all.length > 0);
  return (
    <>
      <SearchOver label="Search extensions" words={words} setWords={setWords}>
        <LibraryFailed failed={failed} why={isUnsure ? why : undefined} canRetry={canRetry} />
      </SearchOver>
      {!found && failed === undefined && <SectionComing />}
      {found?.length === 0 && (words.trim() === '' ? <Says>No extensions.</Says> : <NoMatch />)}
      {sections.map(({ title, all = [] }, i) => (
        <ExtensionSection key={title} title={title} first={i === 0}>
          <Entries>
            {all.map(({ one, listed }) =>
              one.isMissing && !one.isHere ? (
                <MissingRow
                  key={one.id}
                  {...{ one, listed, isSure, isReading, project, moved, setNotes, addLibrary }}
                />
              ) : (
                <InstalledRow key={one.id} note={notes[one.id]} {...{ one, listed, project, moved }} />
              ),
            )}
          </Entries>
        </ExtensionSection>
      ))}
    </>
  );
}
