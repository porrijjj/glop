/** What a reviewer saw, behind one arrow. Each result starts with its outcome and what it is about. */
import type { ComponentProps } from 'react';
import type { Result as Seen } from '#calls/shapes/activity.ts';
import { Findings, Result } from '#page/pieces/finding.tsx';
import { Markdown } from '#page/pieces/markdown.tsx';
import type { Tone } from '#page/pieces/tone.ts';
import { Against } from './against.tsx';
import type { Shown } from './facts.tsx';
import { Files } from './files.tsx';
import { ByRecorder } from './who.tsx';

interface Props {
  shown: Shown;
  results: readonly Seen[];
  fold: Pick<ComponentProps<typeof Findings>, 'open' | 'onFold'>;
  /** Where the page remembers what somebody did with its files. */
  place: string;
}

export const outcomes: Record<Seen['outcome'], Tone & { name: string }> = {
  pass: { name: 'Pass', tone: 'green' },
  fail: { name: 'Fail', tone: 'red' },
  open: { name: 'Open', tone: 'amber' },
};

export const Results = ({ shown, results, fold, place }: Props) => (
  <Findings name="Results" count={results.length} first {...fold}>
    {results.map((result, i) => {
      const { validation, name, outcome, finding, where, file } = result;
      return (
        <Result
          key={[validation, where, file?.path].join('\n')}
          outcome={outcomes[outcome]}
          about={[name, where, file?.name].filter(Boolean).join(', ')}
          says={
            <div className="mt-1 text-3">
              <Markdown text={finding} />
            </div>
          }
        >
          <Behind shown={shown} result={result} place={`${place}/${i}`} />
        </Result>
      );
    })}
  </Findings>
);

/** The files that show it: first what was compared, each beside its reference, and then the rest. Whoever recorded it comes last. */
export function Behind({ shown, result, place }: { shown: Shown; result: Seen; place: string }) {
  const { evidence, compared = [], who, tool, at } = result;
  const beside = new Set(compared.flatMap(({ reference, files }) => [reference, ...files]).map(({ path }) => path));
  const rest = evidence.filter(({ path }) => !beside.has(path));
  return (
    <>
      {compared.map((one) => (
        <Against key={one.reference.path} shown={shown} {...one} place={`${place}/${one.reference.path}`} />
      ))}
      {rest.length > 0 && <Files files={rest} />}
      <ByRecorder shown={shown} {...(who && { who })} {...(tool && { tool })} at={at} />
    </>
  );
}
