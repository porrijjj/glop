import type { ComponentProps } from 'react';
import { Status } from '#page/for-pieces.ts';
import type { Part } from '#extensions/look-dev/page/part.tsx';

type One = ComponentProps<typeof Status>;

const RECORD: One[] = [
  { name: 'To do', tone: 'plain' },
  { name: 'In progress', tone: 'blue' },
  { name: 'In review', tone: 'blue', hollow: true },
  { name: 'Needs changes', tone: 'red' },
  { name: 'Done', tone: 'green' },
  { name: 'Canceled', tone: 'green', hollow: true },
  { name: 'Invalid', tone: 'red', hollow: true },
];

const STEP: One[] = [
  { name: 'Waiting', tone: 'plain', weak: true },
  { name: 'To do', tone: 'plain' },
  { name: 'In progress', tone: 'blue' },
  { name: 'In review', tone: 'blue', weak: true },
  { name: 'Changed', tone: 'blue', weak: true },
  { name: 'Needs changes', tone: 'red' },
  { name: 'Done', tone: 'green' },
];

const All = ({ of }: { of: readonly One[] }) => (
  <div className="side-by-side wide-gaps">
    {of.map((one) => (
      <Status key={one.name} {...one} />
    ))}
  </div>
);

export default {
  name: 'Status',
  about: 'Shows where something stands using a colored dot and a label.',
  examples: [
    { name: 'Record status', size: 'wide', shows: <All of={RECORD} /> },
    { name: 'Workflow progress', size: 'wide', shows: <All of={STEP} /> },
    {
      name: 'Beside a title',
      shows: (
        <div className="title-line">
          <h4>Activity</h4>
          <Status name="In review" tone="blue" hollow size="title" />
        </div>
      ),
    },
  ],
  rules: [
    'Gray is To do, blue is In progress, green means nothing is left to do, and red means something needs fixing.',
    'Use a hollow dot only for a record’s status, and a lighter shade only for workflow progress.',
    'Never show a status as a pill.',
    'Where only the dot fits, pointing at it shows the label.',
  ],
} satisfies Part;
