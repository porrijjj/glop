/** What one of the steps has that another step uses, under the name of the record it belongs to. */
import type { ReactNode } from 'react';
import { useRecord, type Known } from '#page/data/record.ts';
import { GroupHeading } from '#page/pieces/heading.tsx';
import { nameOf, type Shown } from './facts.tsx';
import { useOpened } from './folds.ts';
import type { Step, Used } from './steps.ts';

export interface Below {
  shown: Shown;
  place: string;
  /** The step that uses others. */
  step: Step | undefined;
  /** Whether something of its own stands above. */
  isBelow: boolean;
}

interface GroupProps extends Pick<Below, 'shown' | 'place'> {
  used: Used;
  first: boolean;
  count: (step: Step) => number;
  children: (known: Known, step: Step) => ReactNode;
}

export function UsedGroup({ shown, place, used, first, count, children }: GroupProps) {
  const { data: known } = useRecord(used.record);
  const fold = useOpened(place)(`from/${used.step}`, true);
  const step = known?.workflow?.steps.find(({ id }) => id === used.at);
  if (!known || !step) return null;
  const { name, record } = nameOf(shown, used.record);
  return (
    <section aria-label={`From ${name}`}>
      <GroupHeading
        name={name}
        before={step.part === undefined ? 'From' : `From ${used.title} of`}
        {...(record && { record })}
        count={count(step)}
        {...{ first, ...fold }}
      >
        {null}
      </GroupHeading>
      {fold.open && <div className="pb-5">{children(known, step)}</div>}
    </section>
  );
}
