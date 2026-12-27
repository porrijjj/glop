/** What can be installed: a section for each library. Adding one is trusting it. */
import { useRef, useState } from 'react';
import { useInstalled, useLibraries, whyAll, type OneLibrary } from '#page/data/settings.ts';
import { Problems } from '#page/pieces/notice.tsx';
import { Says } from '#page/pieces/says.tsx';
import { AddLibrary } from './add-library.tsx';
import { SearchOver, SectionComing } from './extension-list.tsx';
import { hasWords } from './extension-rows.tsx';
import { LibrarySection, type AroundRows } from './library-section.tsx';

export function Library({ project, notes, setNotes }: AroundRows) {
  const [words, setWords] = useState('');
  const [added, setAdded] = useState<string>();
  const adder = useRef<HTMLSpanElement>(null);
  const { libraries, here, isComing, wrong, same } = useFoundIn(project, words);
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
            onAdded={(library) => {
              setWords(''); // which could hide it
              setAdded(library);
            }}
          />
        }
      >
        <p className="text-soft">Extensions run with full access on this computer.</p>
        {wrong.length > 0 && <Problems problems={wrong} />}
      </SearchOver>
      {isComing && <SectionComing under />}
      {libraries.map(({ one, found }, i) => (
        <LibrarySection
          key={one.id}
          ref={one.id === added ? show : undefined}
          first={i === 0}
          isSaid={same !== undefined}
          onRemoved={() => adder.current?.querySelector('button')?.focus()}
          all={here}
          {...{ one, found, project, notes, setNotes }}
        />
      ))}
      {words.trim() !== '' && !isComing && libraries.length === 0 && wrong.length === 0 && (
        <Says>No matching extensions.</Says>
      )}
    </>
  );
}

/** The libraries with what somebody looks for in them, and what is wrong with all of them. */
function useFoundIn(project: AroundRows['project'], words: string) {
  const { data, error } = useLibraries();
  // Without these a row would say for a moment that what is here can be installed
  const { data: here, error: noneHere } = useInstalled(project);
  const isHere = data !== undefined && (here !== undefined || noneHere !== null);
  const same = whyAll(data?.libraries ?? []);
  const all = isHere ? data.libraries.map(search(words)) : [];
  return {
    libraries: words.trim() === '' ? all : all.filter(({ found }) => found.length > 0),
    here: here?.extensions ?? [],
    isComing: !isHere && !error,
    wrong: [...new Set([error?.message ?? data?.why, same].filter((one) => one !== undefined))],
    /** Why none of them can be read, when that is the same for all. */
    same,
  };
}

/** What of a library somebody looks for. */
const search = (words: string) => (one: OneLibrary) => ({
  one,
  found: one.extensions.filter(({ id, name, about, by }) => hasWords(words, name, id, about, by)),
});

const show = (section: HTMLElement | null) => section?.scrollIntoView();
