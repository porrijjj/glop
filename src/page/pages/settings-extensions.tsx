/** The extensions of the open project, of this computer and of its libraries. */
import { useState } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { useInstalled, useLibraries, whyAll, type Installed } from '#page/data/settings.ts';
import { Entries } from '#page/pieces/entry.tsx';
import { Notice } from '#page/pieces/notice.tsx';
import { Says } from '#page/pieces/says.tsx';
import { Search } from '#page/pieces/search.tsx';
import { Section } from '#page/pieces/section.tsx';
import { AvailableRow, InstalledRow, type InLibrary, type Notes } from './extension-rows.tsx';
import { Failed } from './updates.tsx';

const hasWords = (words: string, ...texts: readonly (string | undefined)[]) =>
  texts.join('\n').toLowerCase().includes(words.trim().toLowerCase());

/** All that somebody can see here, each once, with what a library says about it. */
function useAll(project: ProjectId | undefined, words: string) {
  const { data, error } = useInstalled(project);
  const { data: said, error: unread } = useLibraries();
  const listed = said?.libraries.flatMap(({ id: library, extensions }) =>
    extensions.map((one): InLibrary => Object.assign({ library }, one)),
  );
  /** Another one can have the same ID, so one that is here also has to be from the same repo. */
  const listedAs = ({ id, repo, isHere }: Installed) =>
    listed?.find((one) => one.id === id && (!isHere || one.repo === repo));
  const installed = data?.extensions
    .map((one) => ({ one, listed: listedAs(one) }))
    .filter(({ one, listed: its }) => hasWords(words, one.name, one.id, one.about, its?.about, its?.by));
  const known = new Set(data?.extensions.map(({ id }) => id));
  const available = listed?.filter((one) => !known.has(one.id) && hasWords(words, one.name, one.id, one.about, one.by));
  const all = said?.libraries ?? [];
  const same = whyAll(all);
  const own = all.flatMap(({ id, why }) => (why === undefined ? [] : [`${id}: ${why}`]));
  const lost = [...(same === undefined ? own : [same]), ...(unread ? [unread.message] : [])];
  return { installed, available: data && available, lost, error };
}

export function Extensions({ project }: { project: ProjectId | undefined }) {
  const [words, setWords] = useState('');
  const [notes, setNotes] = useState<Notes>({});
  const { installed, available, lost, error } = useAll(project, words);
  const rowsOf = (isUsed: boolean) =>
    installed
      ?.filter(({ one }) => one.isUsed === isUsed)
      .map(({ one, listed }) => (
        <InstalledRow key={one.id} one={one} listed={listed} note={notes[one.id]} {...{ project, setNotes }} />
      )) ?? [];
  const sections = [
    { title: 'In this project', rows: rowsOf(true) },
    { title: project === undefined ? 'On this computer' : 'Also on this computer', rows: rowsOf(false) },
    {
      title: 'Available',
      rows: available?.map((one) => (
        <AvailableRow key={`${one.library}/${one.id}`} one={one} {...{ project, setNotes }} />
      )),
      lost,
    },
  ].filter(({ rows, lost: missing = [] }) => rows?.length !== 0 || missing.length > 0);
  return (
    <>
      <div className="grid gap-3 px-side pt-4 text-2">
        <Search label="Search extensions" value={words} onChange={setWords} />
        <p className="text-soft">Extensions run with your full permissions on this computer.</p>
        <Failed why={error?.message} />
      </div>
      {sections.map(({ title, rows, lost: missing = [] }, i) => (
        <Section key={title} title={title} first={i === 0}>
          <div className="grid gap-4 text-2">
            {missing.map((why) => (
              <Notice key={why} tone="amber">
                {why}
              </Notice>
            ))}
            {(rows ? rows.length > 0 : missing.length === 0) && (
              <Entries loading={!rows} icon="shapes">
                {rows}
              </Entries>
            )}
          </div>
        </Section>
      ))}
      {sections.length === 0 && <Says>{words.trim() === '' ? 'No extensions.' : 'No matching extensions.'}</Says>}
    </>
  );
}
