/** What a reviewer saw, behind one arrow. Each result starts with its outcome and what it is about. */
import type { ComponentProps } from 'react';
import type { Result as Seen } from '#calls/shapes/activity.ts';
import { Findings, Result } from '#page/pieces/finding.tsx';
import { Markdown } from '#page/pieces/markdown.tsx';
import type { Tone } from '#page/pieces/tone.ts';
import { Files } from './files.tsx';

interface Props {
  results: readonly Seen[];
  fold: Pick<ComponentProps<typeof Findings>, 'open' | 'onFold'>;
}

export const outcomes: Record<Seen['outcome'], Tone & { name: string }> = {
  pass: { name: 'Pass', tone: 'green' },
  fail: { name: 'Fail', tone: 'red' },
  open: { name: 'Open', tone: 'amber' },
};

export const Results = ({ results, fold }: Props) => (
  <Findings name="Results" count={results.length} first {...fold}>
    {results.map((result) => {
      const { validation, name, outcome, finding, where, file } = result;
      const files = filesOf(result);
      return (
        <Result
          key={[validation, where, file].join('\n')}
          outcome={outcomes[outcome]}
          about={[name, where, file].filter(Boolean).join(', ')}
          says={<Markdown text={finding} wide />}
        >
          {files.length > 0 ? <Files files={files} /> : undefined}
        </Result>
      );
    })}
  </Findings>
);

/** Each once, first those that were compared. They stand side by side until the viewer can compare them. */
export function filesOf({ evidence, compared = [] }: Seen) {
  const all = [...compared.flatMap(({ reference, files }) => [reference, ...files]), ...evidence];
  return [...new Map(all.map((file) => [file.path, file])).values()];
}
