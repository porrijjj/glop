/** What can be installed, a section for each library, and what is on this computer. Adding a library is trusting it. */
import { useRef, useState } from 'react';
import { useRemovingLibrary } from '#page/data/adding-library.ts';
import { useInstalled, useLibraries, whyAll, type OneLibrary } from '#page/data/settings.ts';
import { Entries } from '#page/pieces/entry.tsx';
import { AddLibrary } from './add-library.tsx';
import { ExtensionSection, NoMatch, SearchOver, SectionComing } from './extension-list.tsx';
import { hasWords, InstalledRow, type AroundRows } from './extension-rows.tsx';
import { useKnown } from './known-extensions.ts';
import { LibrarySection } from './library-section.tsx';
import { LibraryFailed } from './with-retry.tsx';

interface Props extends AroundRows {
  /** Whether somebody came here to add one. */
  isAdding: boolean;
  /** Hears that the form for that is open. */
  onAdding: () => void;
}

export function Library({ project, notes, setNotes, isAdding, onAdding }: Props) {
  const [words, setWords] = useState('');
  const [added, setAdded] = useState<string>();
  const adder = useRef<HTMLSpanElement>(null);
  const { libraries, here, others, moved, isComing, wrong, same, canRetry, remove } = useFoundIn(project, words);
  const isEmpty = libraries.length + others.length === 0;
  return (
    <>
      <SearchOver
        label="Search the library"
        words={words}
        setWords={(now) => {
          setWords(now);
          setAdded(undefined);
        }}
        beside={
          <AddLibrary
            ref={adder}
            isAsked={isAdding}
            onOpened={onAdding}
            onAdded={(library) => {
              setWords(''); // which could hide it
              setAdded(library);
            }}
          />
        }
      >
        <p className="text-soft">Extensions run with full access on this computer.</p>
        <LibraryFailed failed={wrong} why={same} canRetry={canRetry} />
      </SearchOver>
      {isComing && <SectionComing under />}
      {libraries.map(({ one, found }, i) => (
        <LibrarySection
          key={one.id}
          ref={one.id === added ? show : undefined}
          first={i === 0}
          isSaid={same !== undefined && wrong === undefined}
          onRemove={() => {
            remove({ id: one.id, name: one.name ?? one.id });
            adder.current?.querySelector('button')?.focus(); // or it would be lost with that library
          }}
          all={here}
          {...{ one, found, project, notes, setNotes }}
        />
      ))}
      <OnThisComputer first={libraries.length === 0 && !isComing} {...{ others, notes, project, moved }} />
      {words.trim() !== '' && !isComing && isEmpty && wrong === undefined && same === undefined && <NoMatch />}
    </>
  );
}

interface OthersProps extends Pick<AroundRows, 'project' | 'notes'>, Pick<ReturnType<typeof useKnown>, 'moved'> {
  others: NonNullable<ReturnType<typeof useKnown>['found']>;
  first: boolean;
}

/** Those the open project doesn't use. They are there even when no library can be read. */
const OnThisComputer = ({ others, first, notes, ...around }: OthersProps) =>
  others.length > 0 && (
    <ExtensionSection title="On this computer" first={first}>
      <Entries>
        {others.map(({ one, listed }) => (
          <InstalledRow key={one.id} note={notes[one.id]} {...{ one, listed }} {...around} />
        ))}
      </Entries>
    </ExtensionSection>
  );

/** What somebody looks for in the libraries and on this computer, and what is wrong with all of them. */
function useFoundIn(project: AroundRows['project'], words: string) {
  const { data, error } = useLibraries();
  const { isRemoved, remove } = useRemovingLibrary();
  const { found: others = [], moved } = useKnown(project, words, (one) => !one.isUsed && !one.isMissing);
  // Without these a row would say for a moment that what is here can be installed
  const { data: here, error: noneHere } = useInstalled(project);
  const isHere = data !== undefined && (here !== undefined || noneHere !== null);
  const same = whyAll(data?.libraries ?? []);
  const all = isHere ? data.libraries.filter(({ id }) => !isRemoved(id)).map(search(words)) : [];
  return {
    remove,
    libraries: words.trim() === '' ? all : all.filter(({ found }) => found.length > 0),
    here: here?.extensions ?? [],
    others,
    moved,
    isComing: !isHere && !error,
    wrong: error?.message ?? data?.why ?? noneHere?.message,
    /** Why none of them can be read, when that is the same for all. */
    same,
    canRetry: data?.libraries.some((one) => one.isFinal !== true) === true,
  };
}

/** What of a library somebody looks for. */
const search = (words: string) => (one: OneLibrary) => ({
  one,
  found: one.extensions.filter(({ id, name, about, by }) => hasWords(words, name, id, about, by)),
});

const show = (section: HTMLElement | null) => section?.scrollIntoView();
