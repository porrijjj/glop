/** What one of the steps has that another step uses, under the name of the record it belongs to. */
import type { ReactNode } from 'react';
import { useRecord, type Known } from '#page/data/record.ts';
import { GroupHeading } from '#page/pieces/heading.tsx';
import { Says } from '#page/pieces/says.tsx';
import { nameOf, type Shown } from './facts.tsx';
import { useOpened } from './folds.ts';
import { useShown } from './record.tsx';
import { standIns, type Step, type Used } from './steps.ts';

export interface Below {
  shown: Shown;
  place: string;
  /** The step that uses others. */
  step: Step | undefined;
  /** Whether something of its own stands above. */
  isBelow: boolean;
}

interface GroupProps extends Below {
  /** Until that is there. */
  coming: ReactNode;
  count: (step: Step) => number;
  /** Those with a group already, by their IDs. */
  others?: readonly string[];
  children: (known: Known, step: Step) => ReactNode;
}

/** A group for each work whose files stand for some of a step. */
export function UsedGroups({ step, isBelow, others, ...props }: GroupProps) {
  const all = standIns(step).filter((used) => others?.includes(used.step) !== true);
  const seen = [...(others ?? []), ...all.map((used) => used.step)];
  return all.map((used, i) => (
    <UsedGroup key={used.step} {...props} used={used} first={i === 0 && !isBelow} others={seen} />
  ));
}

type OneProps = Omit<GroupProps, 'step' | 'isBelow'> & { used: Used; first: boolean };

/** Whatever that work uses itself stands for some of the step too, so it follows as a group of its own. */
function UsedGroup({ used, first, ...props }: OneProps) {
  const { shown, place, coming, count, children } = props;
  const { data: known, isPending: isComing } = useRecord(used.record);
  const shownWith = useShown();
  const fold = useOpened(place)(`from/${used.step}`, true);
  const step = known?.workflow?.steps.find(({ id }) => id === used.at);
  const { name, record } = nameOf(shown, used.record);
  return (
    <>
      <section aria-label={`From ${name}`}>
        <GroupHeading
          name={name}
          before={used.at.includes('.') ? `From ${used.title} of` : 'From'}
          {...(record && { record })}
          count={step && count(step)}
          {...{ first, ...fold }}
        >
          {null}
        </GroupHeading>
        {fold.open && (
          <div className="pb-5">
            {known && step ? children(known, step) : isComing ? coming : <Says>{whyNone(name, known)}</Says>}
          </div>
        )}
      </section>
      {known && step && <UsedGroups {...props} shown={shownWith(known.names)} step={step} isBelow />}
    </>
  );
}

const whyNone = (name: string, known: Known | undefined) =>
  known ? `Nothing to show here while ${name} is Invalid.` : `${name} is missing.`;
