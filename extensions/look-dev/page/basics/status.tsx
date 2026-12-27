import type { ComponentProps } from 'react';
import { Share, Stages, Status } from '#page/for-pieces.ts';
import { Example, Named, Topic } from '#extensions/look-dev/page/topic.tsx';

type One = ComponentProps<typeof Status> & { means: string };

const RECORD: One[] = [
  { name: 'To do', tone: 'plain', means: 'Not started.' },
  { name: 'In progress', tone: 'blue', means: 'Work is underway.' },
  { name: 'In review', tone: 'blue', hollow: true, means: 'Waiting for review.' },
  { name: 'Needs changes', tone: 'red', means: 'Changes requested in review or validation failed.' },
  { name: 'Done', tone: 'green', means: 'Completed.' },
  { name: 'Canceled', tone: 'green', hollow: true, means: 'Will not be done.' },
  { name: 'Invalid', tone: 'red', hollow: true, means: 'Files could not be read.' },
];

const STEP: One[] = [
  { name: 'Waiting', tone: 'plain', weak: true, means: 'Waiting on an earlier step.' },
  { name: 'To do', tone: 'plain', means: 'Can start.' },
  { name: 'In progress', tone: 'blue', means: 'Work is underway.' },
  { name: 'In review', tone: 'blue', weak: true, means: 'Waiting for review.' },
  { name: 'Changed', tone: 'blue', weak: true, means: 'This step or an earlier step changed after its last report.' },
  { name: 'Needs changes', tone: 'red', means: 'Changes requested in review or validation failed.' },
  { name: 'Done', tone: 'green', means: 'Completed.' },
];

const List = ({ all }: { all: readonly One[] }) => (
  <Named rows={all.map(({ means, ...status }) => [means, <Status key={status.name} {...status} />])} />
);

export default function Statuses() {
  return (
    <Topic
      name="Status and progress"
      about="Four colors say where work stands: gray for to do, blue for in progress, green for over, and red for what has to be fixed."
    >
      <Example name="Record status" about="Where a task or an asset stands. A hollow dot tells apart two of one color.">
        <List all={RECORD} />
      </Example>
      <Example
        name="Workflow progress"
        about="How far one step of an asset is. A lighter shade tells apart two of one color, and the dot is always full."
      >
        <List all={STEP} />
      </Example>
      <Example name="Progress bar" about="Blue until all of it is done. Point at it for the percentage.">
        {[0.25, 0.75, 1].map((value) => (
          <p key={value}>
            <Share value={value} name="Progress" />
          </p>
        ))}
      </Example>
      <Example name="Asset progress" about="One piece for each stage, in the color of its workflow progress.">
        <Stages
          stages={STEP.map(({ name, tone = 'plain', weak = false }, i) => ({
            name: `Stage ${i + 1}`,
            says: name,
            tone,
            weak,
          }))}
        />
      </Example>
    </Topic>
  );
}
