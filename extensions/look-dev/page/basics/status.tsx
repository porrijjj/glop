import type { ComponentProps } from 'react';
import { Share, Stages, Status } from '#page/for-pieces.ts';
import { recordOf } from '#extensions/look-dev/page/sample/records.ts';
import { propertyOf, WORKFLOW } from '#extensions/look-dev/page/sample/setup.ts';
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

/** How far an asset is, with the same in words. */
function rowOf(id: string) {
  const { name, stages = [] } = recordOf(id);
  const all = stages.map((stage) => {
    const { name: says = '', tone = 'plain', weak = false } = WORKFLOW.find((one) => one.id === stage.workflow) ?? {};
    const of = propertyOf('stage')?.choices?.find((one) => String(one.id) === String(stage.id))?.name ?? '';
    return { name: of, says, tone, weak };
  });
  const words = all.map((one) => `${one.name.toLowerCase()} ${one.says.toLowerCase()}`).join(', ');
  return [`${name}: ${words}`, <Stages key={id} stages={all} />] as const;
}

export default function Statuses() {
  return (
    <Topic
      name="Status and progress"
      about="Four colors communicate status everywhere: gray for To do, blue for In progress, green for Done or Canceled, and red for problems that need fixing."
    >
      <Example
        name="Record status"
        about="Status of a task, epic, or asset. A hollow dot distinguishes a second status sharing the same color."
      >
        <List all={RECORD} />
      </Example>
      <Example
        name="Workflow progress"
        about="Progress of an individual asset step. Always uses a filled dot, with a lighter shade distinguishing a second value of the same color."
      >
        <List all={STEP} />
      </Example>
      <Example
        name="Progress bar"
        about="Shows overall completion in blue, turning green once finished. Hover for the exact percentage."
      >
        <Named
          rows={[
            ['A quarter done', <Share key="some" value={0.25} name="Progress" />],
            ['Nearly done', <Share key="most" value={0.9} name="Progress" />],
            ['All done', <Share key="all" value={1} name="Progress" />],
          ]}
        />
      </Example>
      <Example
        name="Asset progress"
        about="One bar for each stage of an asset, in the color of its workflow progress. Hover for the name of the stage."
      >
        <Named rows={['boat', 'lantern', 'narrow'].map(rowOf)} />
      </Example>
    </Topic>
  );
}
