import type { ComponentProps } from 'react';
import { Status } from '#page/for-pieces.ts';
import { Named, type Topic } from '#extensions/look-dev/page/topic.tsx';

type One = ComponentProps<typeof Status> & { means: string };

const RECORD: One[] = [
  { name: 'To do', tone: 'plain', means: 'Nobody has started.' },
  { name: 'In progress', tone: 'blue', means: 'Somebody is working on it.' },
  { name: 'In review', tone: 'blue', hollow: true, means: 'It waits for somebody to look at it.' },
  { name: 'Needs changes', tone: 'red', means: 'Somebody looked at it and something has to be fixed.' },
  { name: 'Done', tone: 'green', means: 'It is finished.' },
  { name: 'Canceled', tone: 'green', hollow: true, means: 'Nobody will do it.' },
  { name: 'Invalid', tone: 'red', hollow: true, means: 'Its files can’t be read, so nobody knows.' },
];

export const STEP: One[] = [
  { name: 'Waiting', tone: 'plain', weak: true, means: 'Something before it isn’t done.' },
  { name: 'To do', tone: 'plain', means: 'It can start.' },
  { name: 'In progress', tone: 'blue', means: 'Somebody is working on it.' },
  { name: 'In review', tone: 'blue', weak: true, means: 'It waits for somebody to look at it.' },
  { name: 'Changed', tone: 'blue', weak: true, means: 'Something changed after it was done.' },
  { name: 'Needs changes', tone: 'red', means: 'Somebody looked at it and something has to be fixed.' },
  { name: 'Done', tone: 'green', means: 'It is finished.' },
];

const List = ({ all }: { all: readonly One[] }) => (
  <Named rows={all.map(({ means, ...status }) => [means, <Status key={status.name} {...status} />])} />
);

export default [
  {
    name: 'Status',
    about:
      'A colored dot and a bold name say where a record stands. Gray is to do, blue is in progress, green is done or canceled and red needs fixing. A hollow dot tells apart two statuses of one color.',
    shown: <List all={RECORD} />,
  },
  {
    name: 'Workflow progress',
    about:
      'How far a step of an asset is, in the same four colors. A weaker shade tells apart two of one color, and nothing here is hollow.',
    shown: <List all={STEP} />,
  },
  {
    name: 'Sizes of a status',
    about: 'Larger beside a title, and quieter in a list of small things.',
    shown: (
      <Named
        rows={[
          ['Beside a title', <Status key="title" name="In review" tone="blue" hollow size="title" />],
          ['Everywhere else', <Status key="usual" name="In review" tone="blue" hollow />],
          [
            'Among the open work on a user’s card',
            <Status key="small" name="In review" tone="blue" hollow size="small" />,
          ],
        ]}
      />
    ),
  },
] satisfies Topic[];
