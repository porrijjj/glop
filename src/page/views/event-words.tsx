/** What an event says, in a log about many records and in that of one. */
import type { ComponentProps } from 'react';
import type { Event } from '#calls/shapes/activity.ts';
import { Markdown } from '#page/pieces/markdown.tsx';
import { Value } from '#page/pieces/value.tsx';
import { statusOf, type Shown, valueOf } from './facts.tsx';
import { Files } from './files.tsx';
import { Results } from './results.tsx';

/** What happened. The value that a property got ends it, in words like the rest of the line. */
export function What({ shown, event: { says, set } }: { shown: Shown; event: Event }) {
  const property = set && shown.byId.properties.get(set.property);
  if (!property) return says;
  const { color: _, ...plain } = property;
  const value = valueOf(shown, { properties: { [property.id]: set.value } }, plain);
  return value ? (
    <>
      {says} <Value oneLine value={value} />
    </>
  ) : (
    says
  );
}

/** Where the step it is about stood then, or else the record. */
export function dotOf(shown: Shown, { status, workflowProgress }: Event) {
  const step = workflowProgress === undefined ? undefined : shown.byId.workflowProgress.get(workflowProgress);
  return step ?? statusOf(shown, { ...(status !== undefined && { status }) }).status ?? {};
}

export const isWritten = ({ text, files, results }: Event) => (text ?? files ?? results) !== undefined;

interface WrittenProps {
  shown: Shown;
  event: Pick<Event, 'id' | 'text' | 'files' | 'results' | 'overridden'>;
  /** Whether its results are open. */
  fold: ComponentProps<typeof Results>['fold'];
}

/** The words that were written, with their files and results. */
export const Written = ({ shown, event: { id, text, files, results, overridden }, fold }: WrittenProps) => (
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
    {(results?.[0] ?? overridden) && (
      <Results
        shown={shown}
        results={results ?? []}
        {...(overridden && { overridden })}
        fold={fold}
        place={`results/${id}`}
      />
    )}
  </>
);
