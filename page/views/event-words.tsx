/** What an event says, in a log about many records and in that of one. */
import type { ComponentProps } from 'react';
import type { Event } from '#calls/shapes/activity.ts';
import { Markdown } from '#page/pieces/markdown.tsx';
import { RecordName } from '#page/pieces/record-name.tsx';
import { nameOf, statusOf, type Shown } from './facts.tsx';
import { Files } from './files.tsx';
import { Results } from './results.tsx';

/** What happened. Whoever something was given to is named at its end. */
export function What({ shown, event: { says, whom } }: { shown: Shown; event: Event }) {
  const { name, record } = nameOf(shown, whom ?? '');
  if (!record || !says.endsWith(name)) return says;
  return (
    <>
      {says.slice(0, -name.length)}
      <RecordName name={name} record={record} />
    </>
  );
}

/** Where the step it is about stood then, or else the record. */
export function dotOf(shown: Shown, { status, workflow }: Event) {
  const step = workflow === undefined ? undefined : shown.byId.workflow.get(workflow);
  return step ?? statusOf(shown, { ...(status !== undefined && { status }) }).status ?? {};
}

export const isWritten = ({ text, files, results }: Event) => (text ?? files ?? results) !== undefined;

interface WrittenProps {
  shown: Shown;
  event: Pick<Event, 'id' | 'text' | 'files' | 'results'>;
  /** Whether its results are open. */
  fold: ComponentProps<typeof Results>['fold'];
}

/** The words that were written, with their files and results. */
export const Written = ({ shown, event: { id, text, files, results }, fold }: WrittenProps) => (
  <>
    {text !== undefined && (
      <div className="mt-1">
        <Markdown text={text} wide />
      </div>
    )}
    {files && (
      <div className="mt-2">
        <Files files={files} />
      </div>
    )}
    {results?.[0] && <Results shown={shown} results={results} fold={fold} place={`results/${id}`} />}
  </>
);
