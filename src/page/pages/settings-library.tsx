/** What can be installed: a section for each library. Adding one is trusting it, which only a command does. */
import { useState } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { useInstalled, useLibraries, whyAll, type Listed } from '#page/data/settings.ts';
import { Entries } from '#page/pieces/entry.tsx';
import { Says } from '#page/pieces/says.tsx';
import { WebLink } from '#page/pieces/web-link.tsx';
import { ExtensionSection, SearchOver } from './extension-list.tsx';
import { hasWords, ListedRow, type Notes, type SetNotes } from './extension-rows.tsx';
import { Failed } from './updates.tsx';

interface Props {
  project: ProjectId | undefined;
  notes: Notes;
  setNotes: SetNotes;
}

export function Library({ project, notes, setNotes }: Props) {
  const [words, setWords] = useState('');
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
      <SearchOver label="Search the library" words={words} setWords={setWords}>
        <p className="text-soft">
          Extensions run with your full permissions on this computer. A library is a public GitHub repo listing
          extensions. Only add libraries you trust, using glopper add-library.
        </p>
        <Failed why={error?.message ?? data?.why} />
        <Failed why={same} />
        {!data && !error && <Entries loading icon="layers" />}
      </SearchOver>
      {libraries?.map(({ one: { id, name = id, repo, why }, found }, i) => (
        <ExtensionSection
          key={id}
          title={name}
          under={<WebLink href={repo}>{repo.replace('https://', '')}</WebLink>}
          first={i === 0}
        >
          <Failed why={why} />
          {why === undefined && found.length === 0 && <p className="text-soft">This library has no extensions yet.</p>}
          {found.length > 0 && <Rows library={id} all={found} {...{ project, notes, setNotes }} />}
        </ExtensionSection>
      ))}
      {isSearching && libraries?.length === 0 && same === undefined && <Says>No matching extensions.</Says>}
    </>
  );
}

/** What one library lists. */
function Rows({ library, all, project, notes, setNotes }: Props & { library: string; all: readonly Listed[] }) {
  const { data } = useInstalled(project);
  /** One from a folder or a file doesn't say its repo, and still is the one with this ID. */
  const isInstalled = ({ id, repo }: Listed) =>
    data?.extensions.some((one) => one.isHere && one.id === id && (one.repo ?? repo) === repo) === true;
  return (
    <Entries>
      {all.map((one) => (
        <ListedRow
          key={one.id}
          one={one}
          isInstalled={isInstalled(one)}
          note={notes[one.id]}
          {...{ library, project, setNotes }}
        />
      ))}
    </Entries>
  );
}
