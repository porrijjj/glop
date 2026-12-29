/** What a reviewer saw, behind one arrow. Each result starts with its outcome and what it is about. */
import type { ComponentProps } from 'react';
import type { Overridden, Result as Seen } from '#calls/shapes/activity.ts';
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
  /** What the reviewer set Done in spite of. */
  overridden?: Overridden;
  fold: Pick<ComponentProps<typeof Findings>, 'open' | 'onFold'>;
  /** Where the page remembers what somebody did with its files. */
  place: string;
}

export const outcomes: Record<Seen['outcome'], Tone & { name: string }> = {
  pass: { name: 'Pass', tone: 'green' },
  fail: { name: 'Fail', tone: 'red' },
  open: { name: 'Open', tone: 'amber' },
};
/** Nobody has to do anything about it any more, just as with a pass. */
export const OVERRIDDEN: Tone & { name: string } = { name: 'Overridden', tone: 'green' };

const NOTHING: Overridden = [];

/** Each with its reason. */
export const Overrides = ({ all }: { all: Overridden }) =>
  all.map(({ validation, name, reason }) => (
    <Result key={validation} outcome={OVERRIDDEN} about={name} says={<Said text={reason} />} />
  ));

const Said = ({ text }: { text: string }) => (
  <div className="mt-1 text-3">
    <Markdown text={text} />
  </div>
);

/** What a tool said stands right under the reason why the reviewer overrode it. */
export function Results({ shown, results, overridden = NOTHING, fold, place }: Props) {
  const rows = results.map((result, i) => {
    const { validation, name, outcome, finding, where, file } = result;
    const row = (
      <Result
        key={[validation, where, file?.path].join('\n')}
        outcome={outcomes[outcome]}
        about={[name, where, file?.name].filter(Boolean).join(', ')}
        says={<Said text={finding} />}
      >
        <Behind shown={shown} result={result} place={`${place}/${i}`} />
      </Result>
    );
    return { validation, row };
  });
  const rowsOf = (is: (validation: string) => boolean) =>
    rows.filter(({ validation }) => is(validation)).map(({ row }) => row);
  return (
    <Findings name="Results" count={overridden.length + results.length} first {...fold}>
      {overridden.map((one) => [
        <Overrides key={one.validation} all={[one]} />,
        ...rowsOf((validation) => validation === one.validation),
      ])}
      {rowsOf((id) => overridden.every(({ validation }) => validation !== id))}
    </Findings>
  );
}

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
