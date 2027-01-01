import { useState } from 'react';
import { Choose, Menu, type MenuRows, More, one, PlaceRow, saysOf, several } from '#page/for-pieces.ts';
import { HERE, Open, type Part } from '#extensions/look-dev/page/part.tsx';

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
const named = (names: readonly string[]) => names.map((name) => ({ id: name, name }));
const LIGHTS = named(['Daylight', 'Dusk light', 'Night']);

function Long() {
  const [clip, setClip] = useState('Idle');
  return <Choose name="Animation" options={named(CLIPS)} picked={clip} onPick={setClip} />;
}

function Optional() {
  const [light, setLight] = useState<string>();
  const none = { name: 'No light', onPick: () => setLight(undefined) };
  return <Choose name="Light" options={LIGHTS} picked={light} onPick={setLight} none={none} />;
}

const IN_PROGRESS = { id: 'in-progress', name: 'In progress' };
const STATUSES = [
  { id: 'to do', name: 'To do', status: { tone: 'plain' } },
  { id: 'making', name: 'In progress', status: { tone: 'blue' }, heading: IN_PROGRESS },
  { id: 'in review', name: 'In review', status: { tone: 'blue', hollow: true }, heading: IN_PROGRESS },
  { id: 'done', name: 'Done', status: { tone: 'green' } },
] as const;
const TYPES = named(['Still prop', 'Moving prop']);

function Statuses() {
  const [picked, setPicked] = useState<string[]>(['in review']);
  const rows = several({ options: STATUSES, picked, onPick: setPicked, every: 'All statuses' });
  return (
    <Menu name="All statuses" rows={rows}>
      All statuses
    </Menu>
  );
}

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

const nothing = () => {};
const Actions = () => (
  <More
    name="Flags"
    deeds={[{ name: 'Open repo', href: 'https://example.com/flags' }]}
    last={[{ name: 'Remove from project', onChoose: nothing }]}
  />
);

export default {
  name: 'Menu',
  about: 'A list of options or actions that opens from a button.',
  examples: [
    { name: 'Single select', shows: <Long /> },
    { name: 'Single select (optional)', shows: <Optional /> },
    {
      name: 'Nested menus',
      shows: (
        <span className="side-by-side">
          <Filter />
          <Arrange />
        </span>
      ),
    },
    { name: 'More actions', shows: <Actions /> },
    {
      name: 'Loading row',
      shows: (
        <div className="as-menu">
          <PlaceRow name="Lighthouse" href={HERE} going />
        </div>
      ),
    },
    {
      name: 'With search',
      size: 'card',
      shows: (
        <Open>
          <Long />
        </Open>
      ),
    },
    {
      name: 'Multi-select with groups',
      size: 'card',
      shows: (
        <Open>
          <Statuses />
        </Open>
      ),
    },
    {
      name: 'More actions, open',
      size: 'card',
      shows: (
        <Open>
          <Actions />
        </Open>
      ),
    },
  ],
  rules: [
    'The option for none or all comes first.',
    'With more than 10 options, a search field appears automatically at the top.',
    'Its width never changes when the selection changes.',
    'Options are plain text; only a status keeps its dot.',
    'Actions that remove or delete something come last, below a divider.',
  ],
} satisfies Part;
