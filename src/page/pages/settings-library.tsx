/** What can be installed: a section for each library. Adding one is trusting it. */
import { useRef, useState } from 'react';
import { useRemovingLibrary } from '#page/data/adding-library.ts';
import { useInstalled, useLibraries, whyAll, type OneLibrary } from '#page/data/settings.ts';
import { Says } from '#page/pieces/says.tsx';
import { AddLibrary } from './add-library.tsx';
import { SearchOver, SectionComing } from './extension-list.tsx';
import { hasWords, type AroundRows } from './extension-rows.tsx';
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
  const { libraries, here, isComing, wrong, same, canRetry, remove } = useFoundIn(project, words);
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
      {words.trim() !== '' && !isComing && libraries.length === 0 && wrong === undefined && same === undefined && (
        <Says>No matching extensions.</Says>
      )}
    </>
  );
}

/** The libraries with what somebody looks for in them, and what is wrong with all of them. */
function useFoundIn(project: AroundRows['project'], words: string) {
  const { data, error } = useLibraries();
  const { isRemoved, remove } = useRemovingLibrary();
  // Without these a row would say for a moment that what is here can be installed
  const { data: here, error: noneHere } = useInstalled(project);
  const isHere = data !== undefined && (here !== undefined || noneHere !== null);
  const same = whyAll(data?.libraries ?? []);
  const all = isHere ? data.libraries.filter(({ id }) => !isRemoved(id)).map(search(words)) : [];
  return {
    remove,
    libraries: words.trim() === '' ? all : all.filter(({ found }) => found.length > 0),
    here: here?.extensions ?? [],
    isComing: !isHere && !error,
    wrong: error?.message ?? data?.why,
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
