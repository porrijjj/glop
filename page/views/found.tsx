/** What was found about an asset and its parts at one stage, in a group for each outcome. What needs somebody comes first. */
import type { ReactNode } from 'react';
import { Findings } from '#page/pieces/finding.tsx';
import { Status } from '#page/pieces/status.tsx';
import { Ahead, Before } from './ahead.tsx';
import type { Shown } from './facts.tsx';
import { useOpened } from './folds.ts';
import { notYet, ran } from './found-rows.tsx';
import { outcomes } from './results.tsx';
import type { Asset, Stage, stepsAt } from './steps.ts';
import { Unchosen } from './unchosen.tsx';

interface Props extends ReturnType<typeof stepsAt> {
  shown: Shown;
  asset: Asset;
  stage: Stage;
  place: string;
}

const NOT_YET = { name: 'Not run yet', tone: 'plain' } as const;
const groups = [
  { id: 'fail', start: true, ...outcomes.fail },
  { id: 'open', start: true, ...outcomes.open },
  { id: 'not-yet', start: true, ...NOT_YET },
  { id: 'pass', start: false, ...outcomes.pass },
];

export function Found({ shown, asset, stage, whole, parts, place }: Props) {
  const opened = useOpened(place);
  const all = [...(whole ? [{ step: whole }] : []), ...parts];
  const steps = all.map((one) => {
    const { step } = one;
    return all.length > 1 ? { step, of: 'name' in one ? one.name : 'Whole asset' } : { step };
  });
  const rows: { group: string; row: ReactNode }[] = [
    ...ran(shown, steps, opened, place),
    ...notYet(shown, steps, opened, place),
  ];
  const some = groups.flatMap(({ id, start, name, ...tone }) => {
    const own = rows.filter(({ group }) => group === id);
    return own.length > 0 ? [{ id, start, name, tone, own }] : [];
  });
  return (
    <>
      {whole?.note !== undefined && <Ahead note={whole.note} />}
      <Unchosen shown={shown} stage={stage} />
      <Before shown={shown} asset={asset} steps={steps} />
      {some.map(({ id, start, name, tone, own }, i) => (
        <Findings
          key={id}
          name={name}
          look={<Status name={name} size="around" {...tone} />}
          count={own.length}
          first={i === 0}
          {...opened(id, start)}
        >
          {own.map(({ row }) => row)}
        </Findings>
      ))}
    </>
  );
}
