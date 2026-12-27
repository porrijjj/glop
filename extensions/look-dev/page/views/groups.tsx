import { useState } from 'react';
import { ColumnHeading, GroupHeading, Pill, Status } from '#page/for-pieces.ts';
import { GROUPS, signOf } from '#extensions/look-dev/page/sample/looks.ts';
import { listOf } from '#extensions/look-dev/page/sample/lists.ts';
import { Whole } from '#extensions/look-dev/page/sample/whole.tsx';
import { Example, HERE, Topic } from '#extensions/look-dev/page/topic.tsx';

const pier = { id: 'pier', href: HERE, sign: signOf('epic') };

function Headings() {
  const [closed, setClosed] = useState<readonly string[]>(['Done']);
  const fold = (name: string) => ({
    name,
    open: !closed.includes(name),
    onFold: (open: boolean) => setClosed(open ? closed.filter((one) => one !== name) : [...closed, name]),
  });
  const under = (name: string) => !closed.includes(name) && <p className="under-it">What is in this group</p>;
  return (
    <div>
      <GroupHeading {...fold('In progress')} count={2} first>
        <Status name="In progress" tone="blue" size="around" />
      </GroupHeading>
      {under('In progress')}
      <GroupHeading {...fold('Metal')} count={3} first={false}>
        <Pill name="Metal" group={GROUPS.tags} />
      </GroupHeading>
      {under('Metal')}
      <GroupHeading {...fold('No epic')} count={4} first={false} />
      {under('No epic')}
      <GroupHeading {...fold('Light the whole pier')} record={pier} count={6} first={false} />
      {under('Light the whole pier')}
    </div>
  );
}

const BY_EPIC = listOf({ view: 'list', types: ['epic', 'task'], group: 'epic' }, [
  { choice: 'pier', records: ['hook', 'cage'], isRecord: true },
  { choice: '', records: ['barrels', 'gulls'] },
]);

export default function Groups() {
  return (
    <Topic
      name="Groups"
      about="Every view can stand under headings, one for each value of a property. A heading looks like that value does everywhere else."
    >
      <Example
        name="Above cards"
        about="A status, a pill, plain words, and a record, which opens with a click on its name."
      >
        <Headings />
      </Example>
      <Example name="Above a column" about="A column doesn’t fold, so it has no arrow.">
        <div className="three-across">
          <ColumnHeading name="To do" count={4}>
            <Status name="To do" size="around" />
          </ColumnHeading>
          <ColumnHeading name="Light the whole pier" record={pier} count={6} />
        </div>
      </Example>
      <Example name="In a list" about="A record that others belong to is a row like any other.">
        <div className="as-list">
          <Whole name="By epic" size="low" list={BY_EPIC} />
        </div>
      </Example>
    </Topic>
  );
}
