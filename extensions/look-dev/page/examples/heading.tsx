import { useState } from 'react';
import { ColumnHeading, GroupHeading, Pill, Status } from '#page/for-pieces.ts';
import { HERE, type Topic } from '#extensions/look-dev/page/topic.tsx';
import { GROUPS } from './pill.tsx';
import { signOf } from './record-name.tsx';

const pier = { href: HERE, sign: signOf('epic') };

function Groups() {
  const [closed, setClosed] = useState<string[]>(['Done']);
  const fold = (name: string) => ({
    name,
    open: !closed.includes(name),
    onFold: (open: boolean) => setClosed(open ? closed.filter((one) => one !== name) : [...closed, name]),
  });
  const under = (name: string) => !closed.includes(name) && <p className="under-it">What is under it</p>;
  return (
    <div>
      <GroupHeading {...fold('In progress')} count={2} first>
        <Status name="In progress" tone="blue" size="around" />
      </GroupHeading>
      {under('In progress')}
      <GroupHeading {...fold('Done')} count={14} first={false}>
        <Status name="Done" tone="green" size="around" />
      </GroupHeading>
      {under('Done')}
      <GroupHeading {...fold('Metal')} count={3} first={false}>
        <Pill name="Metal" group={GROUPS.tags} />
      </GroupHeading>
      {under('Metal')}
      <GroupHeading {...fold('Light the whole pier')} record={pier} count={6} first={false} />
      {under('Light the whole pier')}
    </div>
  );
}

export default [
  {
    name: 'Group headings',
    about:
      'Above cards or tiles that have something in common. It looks like the value they share. When that is a record, the arrow stands beside it and the rest opens the record.',
    shown: <Groups />,
  },
  {
    name: 'Column headings',
    about: 'Above a column of a board. A column doesn’t fold, so there is no arrow.',
    shown: (
      <div className="three-across">
        <ColumnHeading name="To do" count={4}>
          <Status name="To do" size="around" />
        </ColumnHeading>
        <ColumnHeading name="Light the whole pier" record={pier} count={6} />
      </div>
    ),
  },
] satisfies Topic[];
