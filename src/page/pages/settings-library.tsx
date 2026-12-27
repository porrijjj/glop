/** What can be installed: a section for each library. Adding one is trusting it. */
import { useState } from 'react';
import { useLibraries, whyAll } from '#page/data/settings.ts';
import { Entries } from '#page/pieces/entry.tsx';
import { Says } from '#page/pieces/says.tsx';
import { AddLibrary } from './add-library.tsx';
import { SearchOver } from './extension-list.tsx';
import { hasWords } from './extension-rows.tsx';
import { LibrarySection, type AroundRows } from './library-section.tsx';
import { Failed } from './updates.tsx';

export function Library({ project, notes, setNotes }: AroundRows) {
  const [words, setWords] = useState('');
  const [added, setAdded] = useState<string>();
  const { data, error } = useLibraries();
  const same = whyAll(data?.libraries ?? []);
  const isSearching = words.trim() !== '';
  const libraries = (same === undefined ? data?.libraries : [])
    ?.map((one) => ({
      one,
      found: one.extensions.filter(({ id, name, about, by }) => hasWords(words, name, id, about, by)),
    }))
    .filter(({ found }) => !isSearching || found.length > 0);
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
            onAdded={(library) => {
              setWords(''); // which could hide it
              setAdded(library);
            }}
          />
        }
      >
        <p className="text-soft">
          Extensions run with your full permissions on this computer. A library is a public GitHub repo listing
          extensions.
        </p>
        <Failed why={error?.message ?? data?.why} />
        <Failed why={same} />
        {!data && !error && <Entries loading icon="layers" />}
      </SearchOver>
      {libraries?.map(({ one, found }, i) => (
        <LibrarySection
          key={one.id}
          ref={one.id === added ? show : undefined}
          first={i === 0}
          {...{ one, found, project, notes, setNotes }}
        />
      ))}
      {isSearching && libraries?.length === 0 && same === undefined && <Says>No matching extensions.</Says>}
    </>
  );
}

const show = (section: HTMLElement | null) => section?.scrollIntoView();
