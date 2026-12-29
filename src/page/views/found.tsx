/** What was found about a record and its parts at one stage, in a group for each outcome. What needs somebody comes first. */
import type { ReactNode } from 'react';
import { Findings } from '#page/pieces/finding.tsx';
import { Status } from '#page/pieces/status.tsx';
import { Ahead, Before } from './ahead.tsx';
import type { Shown } from './facts.tsx';
import { useOpened } from './folds.ts';
import { groups, notYet, ran } from './found-rows.tsx';
import type { Workflow, Stage, stepsAt } from './steps.ts';
import { Unchosen } from './unchosen.tsx';

interface Props extends ReturnType<typeof stepsAt> {
  shown: Shown;
  workflow: Workflow;
  stage: Stage;
  place: string;
}

export function Found({ shown, workflow, stage, whole, parts, place }: Props) {
  const opened = useOpened(place);
  const all = [...(whole ? [{ step: whole }] : []), ...parts];
  const steps = all.map((one) => {
    const { step } = one;
    return all.length > 1 ? { step, of: 'name' in one ? one.name : 'Whole' } : { step };
  });
  const rows: { group: string; row: ReactNode }[] = [
    ...ran(shown, steps, opened, place),
    ...notYet(shown, stage, steps, opened, place),
  ];
  const some = groups.flatMap(({ id, isOpen, look }) => {
    const own = rows.filter(({ group }) => group === id);
    return own.length > 0 ? [{ id, isOpen, look, own }] : [];
  });
  return (
    <>
      {whole?.note !== undefined && <Ahead note={whole.note} />}
      <Unchosen shown={shown} stage={stage} />
      <Before shown={shown} workflow={workflow} steps={steps} />
      {some.map(({ id, isOpen, look, own }, i) => (
        <Findings
          key={id}
          name={look.name}
          look={<Status size="around" {...look} />}
          count={own.length}
          first={i === 0}
          {...opened(id, isOpen)}
        >
          {own.map(({ row }) => row)}
        </Findings>
      ))}
    </>
  );
}
