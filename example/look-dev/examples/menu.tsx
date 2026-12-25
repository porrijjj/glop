import { useState } from 'react';
import { saysOf, several, one, type MenuRows } from '#page/pieces/choices.ts';
import { Choose, Menu } from '#page/pieces/menu.tsx';
import { Named, type Topic } from '#example/look-dev/topic.tsx';

const CLIPS = [
  'Idle',
  'Walk',
  'Run',
  'Jump',
  'Climb a ladder',
  'Climb a rope',
  'Pick up',
  'Put down',
  'Light the lantern',
  'Hang the lantern',
  'Row the boat',
  'Wave',
];
const LIGHTS = ['Daylight', 'Dusk light', 'Night'];
const named = (names: readonly string[]) => names.map((name) => ({ id: name, name }));

function Long() {
  const [clip, setClip] = useState<string>();
  return <Choose name="Animation" options={named(CLIPS)} picked={clip ?? 'Idle'} onPick={setClip} />;
}

function Short() {
  const [light, setLight] = useState<string>();
  const none = { name: 'No light', onPick: () => setLight(undefined) };
  return <Choose name="Light" options={named(LIGHTS)} picked={light} onPick={setLight} none={none} />;
}

const IN_PROGRESS = { id: 'in-progress', name: 'In progress' };
const STATUSES = [
  { id: 'to do', name: 'To do', status: { tone: 'plain' } },
  { id: 'making', name: 'In progress', status: { tone: 'blue' }, heading: IN_PROGRESS },
  { id: 'in review', name: 'In review', status: { tone: 'blue', hollow: true }, heading: IN_PROGRESS },
  { id: 'done', name: 'Done', status: { tone: 'green' } },
] as const;
const TYPES = named(['Still prop', 'Moving prop']);

function Filter() {
  const [statuses, setStatuses] = useState<string[]>(['in review']);
  const [types, setTypes] = useState<string[]>([]);
  const status = { options: STATUSES, picked: statuses };
  const type = { options: TYPES, picked: types };
  const rows: MenuRows = {
    kind: 'plain',
    rows: [
      {
        id: 'status',
        name: 'Status',
        says: saysOf(status),
        opens: several({ ...status, every: 'All statuses', onPick: setStatuses }),
      },
      {
        id: 'type',
        name: 'Asset type',
        icon: 'type',
        says: saysOf(type),
        opens: several({ ...type, every: 'All asset types', onPick: setTypes }),
      },
    ],
  };
  return (
    <Menu name="Filter" icon="filter" rows={rows}>
      Filter
    </Menu>
  );
}

function Arrange() {
  const [by, setBy] = useState<string>();
  const [isDown, setDown] = useState(true);
  const group = one({
    options: [
      { id: 'Asset type', name: 'Asset type', icon: 'type' },
      { id: 'Status', name: 'Status' },
    ],
    picked: by,
    onPick: setBy,
    none: { name: 'None', onPick: () => setBy(undefined) },
  });
  const rows: MenuRows = {
    kind: 'plain',
    rows: [
      { id: 'group', name: 'Group by', says: by ?? 'None', opens: group },
      {
        id: 'order',
        name: 'Order',
        says: isDown ? 'Newest first' : 'Oldest first',
        sign: isDown ? 'descending' : 'ascending',
        onChoose: () => setDown(!isDown),
      },
    ],
  };
  return (
    <Menu name="Arrange" icon="arrange" rows={rows}>
      Arrange
    </Menu>
  );
}

export default [
  {
    name: 'Menus',
    about:
      'What opens from a button. The arrows go through it, and so do letters, Home and End. One with more than 10 choices starts with a search field, so you can type as soon as it opens.',
    shown: (
      <Named
        rows={[
          ['One of many', <Long key="long" />],
          ['One of a few, or none', <Short key="short" />],
          ['Any of some, under headings that tick all of theirs', <Filter key="filter" />],
          ['Rows with menus of their own, and one that turns around', <Arrange key="arrange" />],
        ]}
      />
    ),
  },
] satisfies Topic[];
