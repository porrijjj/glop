import type { ComponentProps } from 'react';
import { Status } from '#page/for-pieces.ts';
import { Named, type Topic } from '#extensions/look-dev/page/topic.tsx';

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

export const STEP: One[] = [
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

export default [
  {
    name: 'Status',
    about:
      'Colored dot and bold label showing a record’s status. Gray is to do, blue is in progress, green is done or canceled, and red needs fixing. A hollow dot distinguishes two statuses of the same color.',
    shown: <List all={RECORD} />,
  },
  {
    name: 'Workflow progress',
    about:
      'Progress of an asset step using the same four colors. A lighter shade distinguishes two values of the same color; dots are always filled.',
    shown: <List all={STEP} />,
  },
  {
    name: 'Status sizes',
    about: 'Larger beside a section title, smaller in compact lists.',
    shown: (
      <Named
        rows={[
          ['Beside a title', <Status key="title" name="In review" tone="blue" hollow size="title" />],
          ['Default', <Status key="usual" name="In review" tone="blue" hollow />],
          ['Compact (on a user card)', <Status key="small" name="In review" tone="blue" hollow size="small" />],
        ]}
      />
    ),
  },
] satisfies Topic[];
