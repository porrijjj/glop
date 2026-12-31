/** What was found about a stage, and about the files that it uses. */
import type { ComponentProps } from 'react';
import { Found } from '#page/views/found.tsx';
import { useShown } from '#page/views/record.tsx';
import { standIns, type Step } from '#page/views/steps.ts';
import { type Below, UsedGroup } from '#page/views/used-group.tsx';

export const StepFound = (props: ComponentProps<typeof Found>) => (
  <>
    <Found {...props} />
    <FoundUsed shown={props.shown} place={props.place} step={props.whole} isBelow={props.stage.reviewable} />
  </>
);

const judgedIn = ({ validations, review }: Step) => validations.length + (review ? 1 : 0);

/** What was found about those files where they are, which says nothing about the files of the step itself. */
function FoundUsed({ shown, place, step, isBelow }: Below) {
  const shownWith = useShown();
  return standIns(step).map((used, i) => (
    <UsedGroup key={used.step} {...{ shown, place, used }} first={i === 0 && !isBelow} count={judgedIn}>
      {({ workflow, names }, its) => {
        const stage = workflow?.stages.find(({ id }) => id === its.stage);
        return (
          workflow &&
          stage && (
            <Found
              {...{ workflow, stage }}
              shown={shownWith(names)}
              whole={its}
              parts={[]}
              place={`${place}/${used.step}`}
            />
          )
        );
      }}
    </UsedGroup>
  ));
}
