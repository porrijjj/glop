import { useId, useState } from 'react';
import {
  Button,
  Choose,
  Edge,
  Emoji,
  EmojiButton,
  Fold,
  Menu,
  type MenuRows,
  one,
  Pairs,
  Panel,
  saysOf,
  several,
  useOpen,
} from '#page/for-pieces.ts';
import { drawPicker } from '#extensions/look-dev/page/sample/reactions.tsx';
import { Captioned, Example, Named, Open, Topic } from '#extensions/look-dev/page/topic.tsx';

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

const FACTS = (
  <div className="panel-says">
    <Pairs
      facts={[
        { id: 'harness', name: 'Agent harness', value: 'Workbench 4' },
        { id: 'model', name: 'Agent model', value: 'Heron 2' },
      ]}
    />
  </div>
);

function Facts() {
  const id = useId();
  const panel = useOpen();
  return (
    <span>
      <Button look="plain" icon="info" label="Event info" opens={{ id, kind: 'dialog', open: panel.open }} />
      <Panel id={id} label="Event info" kind="dialog" {...panel}>
        {FACTS}
      </Panel>
    </span>
  );
}

const nothing = () => {};
const OpenFacts = () => (
  <Open>
    <Panel id={useId()} label="Event info" kind="dialog" open onToggle={nothing} onBeforeToggle={nothing}>
      {FACTS}
    </Panel>
  </Open>
);

/** What is under it opens and closes with it. */
function Folds({ name, under, link }: { name: string; under: string; link?: string }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="fold-try">
      <Fold {...{ name, open }} onFold={setOpen}>
        {link === undefined ? name : undefined}
      </Fold>
      {link !== undefined && <a href={link}>{name}</a>}
      {open && <p>{under}</p>}
    </div>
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

/** Anything that scrolls this far has the real one. */
const Far = () => (
  <Example
    name="Scroll to top"
    about="Appears at the bottom of any scrollable container once you scroll past two screens, and hides shortly after you stop. Press Home to do the same."
  >
    <div className="framed low-room scrolls">
      {Array.from({ length: 8 }, () => CLIPS).map((clips, turn) =>
        clips.map((clip) => <p key={`${turn} ${clip}`}>{clip}</p>),
      )}
    </div>
  </Example>
);

const Opened = () => (
  <>
    <Example
      name="Open menus"
      about="The first marks the selected option and includes search because it has more than 10 choices. In the second, In progress is a group that selects all statuses inside it."
    >
      <Captioned
        of={[
          [
            'Single select',
            <Open key="one">
              <Long />
            </Open>,
          ],
          [
            'Multi-select with groups',
            <Open key="several">
              <Statuses />
            </Open>,
          ],
        ]}
      />
    </Example>
    <Example name="Popover" about="Compact details or a small form anchored to the button that opens it.">
      <Captioned
        of={[
          ['Trigger button', <Facts key="button" />],
          ['Open', <OpenFacts key="open" />],
        ]}
      />
    </Example>
  </>
);

function PickEmoji() {
  const [emoji, setEmoji] = useState('👀');
  return (
    <Example
      name="Emoji"
      about="Search or pick from the groups; Used often appears first, and the hand button sets skin tone. This example includes a small sample."
    >
      <EmojiButton look="usual" label={`Change ${emoji}`} picker={drawPicker} onPick={setEmoji}>
        <Emoji>{emoji}</Emoji>
      </EmojiButton>
    </Example>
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
        about="Open with a click or the arrow keys. Navigate with arrows or by typing, and press Escape to close."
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
      <Opened />
      <PickEmoji />
      <Example
        name="Arrow"
        about="Disclosure button to expand or collapse nested content. Hold Alt to toggle all descendants, or Shift+Alt for the entire view."
      >
        <Named
          grows
          rows={[
            [
              'Beside a clickable row',
              <Folds key="alone" name="Harbor lantern" under="Iron hook" link="#/props/assets/lantern" />,
            ],
            ['With a plain heading', <Folds key="words" name="Lanterns" under="Harbor lantern" />],
          ]}
        />
      </Example>
      <Example
        name="Edge"
        about="Draggable resize handle with arrow-key support. Double-click to restore the default width."
      >
        <Drag />
      </Example>
      <Far />
    </Topic>
  );
}
