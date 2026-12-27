import { useId, useState } from 'react';
import {
  Button,
  Choose,
  Edge,
  Fold,
  Menu,
  type MenuRows,
  one,
  Panel,
  saysOf,
  several,
  useOpen,
} from '#page/for-pieces.ts';
import { Example, Named, Topic } from '#extensions/look-dev/page/topic.tsx';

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

function Facts() {
  const id = useId();
  const panel = useOpen();
  return (
    <span>
      <Button look="plain" icon="info" label="Event info" opens={{ id, kind: 'dialog', open: panel.open }} />
      <Panel id={id} label="Event info" kind="dialog" {...panel}>
        <p className="panel-says">Agent harness: Claude Code</p>
      </Panel>
    </span>
  );
}

function Folds({ words }: { words?: string }) {
  const [open, setOpen] = useState(true);
  return (
    <span className="fold-try">
      <Fold name="Lanterns" open={open} onFold={setOpen}>
        {words}
      </Fold>
    </span>
  );
}

/** Its width is only for this example, so it is set here. */
function Drag() {
  const [size, setSize] = useState<number>();
  return (
    <div className="framed low">
      <div className="edge-try" style={size === undefined ? {} : { width: size }}>
        Sidebar content
        <Edge label="Resize list" side="right" onSize={setSize} onKeep={setSize} />
      </div>
      <p className="edge-says">{size === undefined ? 'Default width' : `${Math.round(size)} px`}</p>
    </div>
  );
}

export default function Overlays() {
  return (
    <Topic
      name="Overlays and controls"
      about="Menus present selectable options, while popovers show compact details or forms. Both dismiss on Escape or an outside click."
    >
      <Example
        name="Menus"
        about="Supports full keyboard navigation and automatically adds a search input when there are more than 10 choices."
      >
        <Named
          rows={[
            ['Single select', <Long key="long" />],
            ['Single select (optional)', <Short key="short" />],
            ['Multi-select with groups', <Filter key="filter" />],
            ['Nested menus and toggle', <Arrange key="arrange" />],
          ]}
        />
      </Example>
      <Example name="Popover" about="Lightweight popover anchored to the button that triggers it.">
        <Facts />
      </Example>
      <Example
        name="Arrow"
        about="Disclosure button to expand or collapse nested content. Hold Alt to toggle all descendants, or Shift+Alt for the entire view."
      >
        <Named
          rows={[
            ['Beside a clickable row', <Folds key="alone" />],
            ['With a plain heading', <Folds key="words" words="Lanterns" />],
          ]}
        />
      </Example>
      <Example
        name="Edge"
        about="Draggable resize handle with arrow-key support. Double-click to restore the default width."
      >
        <Drag />
      </Example>
    </Topic>
  );
}
