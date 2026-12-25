/** What an event says, in a log about many records and in that of one. */
import type { ComponentProps } from 'react';
import type { Event } from '#calls/shapes/activity.ts';
import { Markdown } from '#page/pieces/markdown.tsx';
import { RecordName } from '#page/pieces/record-name.tsx';
import { statusOf, type Shown } from './facts.tsx';
import { Files } from './files.tsx';
import { signOf } from './named.ts';
import { Results } from './results.tsx';

/** What happened. Whoever something was given to is named at its end. */
export function What({ shown: { byId, names, linkTo }, event: { says, whom } }: { shown: Shown; event: Event }) {
  const user = whom === undefined ? undefined : names[whom];
  if (whom === undefined || !user || !says.endsWith(user.name)) return says;
  return (
    <>
      {says.slice(0, -user.name.length)}
      <RecordName name={user.name} record={{ id: whom, href: linkTo(whom), sign: signOf(byId, user) }} />
    </>
  );
}

/** Where the step it is about stood then, or else the record. */
export function dotOf(shown: Shown, { status, workflow }: Event) {
  const step = workflow === undefined ? undefined : shown.byId.workflow.get(workflow);
  return step ?? statusOf(shown, status).status ?? {};
}

export const isWritten = ({ text, files, results }: Event) => (text ?? files ?? results) !== undefined;

interface WrittenProps {
  event: Pick<Event, 'text' | 'files' | 'results'>;
  /** Whether its results are open. */
  fold: ComponentProps<typeof Results>['fold'];
}

/** The words that were written, with their files and results. */
export const Written = ({ event: { text, files, results }, fold }: WrittenProps) => (
  <>
    {text !== undefined && (
      <div className="mt-1">
        <Markdown text={text} wide />
      </div>
    )}
    {files && <Files files={files} />}
    {results && <Results results={results} fold={fold} />}
  </>
);
