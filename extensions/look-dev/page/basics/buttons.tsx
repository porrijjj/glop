import { useState, type ComponentProps } from 'react';
import { Button, CopyLink, Either, Joined, Menu, one, PlaceRow, Resettable } from '#page/for-pieces.ts';
import { Example, Named, Topic } from '#extensions/look-dev/page/topic.tsx';

function Toggle({ start }: { start: boolean }) {
  const [on, setOn] = useState(start);
  return (
    <Button look="plain" icon="comment" on={on} onClick={() => setOn(!on)}>
      2
    </Button>
  );
}

const LIGHTS = ['Daylight', 'Dusk'].map((name) => ({ id: name, name }));

function Light() {
  const [light, setLight] = useState('Dusk');
  return (
    <Resettable what="light" onReset={light === 'Daylight' ? undefined : () => setLight('Daylight')}>
      <Menu icon="filter" name="Light" rows={one({ options: LIGHTS, picked: light, onPick: setLight })}>
        Light
      </Menu>
    </Resettable>
  );
}

const LOOKS = [
  { id: 'split', name: 'Split' },
  { id: 'overlay', name: 'Overlay' },
];
const VIEWS = (['list', 'grid', 'table', 'board'] as const).map((id) => ({
  id,
  name: id.replace(/^./u, (first) => first.toUpperCase()),
  icon: id,
}));

const WAYS = ['Is', 'Is not'].map((name) => ({ id: name, name }));

function Choice(props: Pick<ComponentProps<typeof Either>, 'label' | 'options' | 'wide'>) {
  const [picked, setPicked] = useState(props.options[0]?.id ?? '');
  return (
    <div>
      <Either {...props} picked={picked} onPick={setPicked} />
    </div>
  );
}

const ALONE = [
  [
    'Primary action',
    <Button key="main" look="main">
      Add comment
    </Button>,
  ],
  [
    'Destructive or risky action',
    <Button key="danger" look="danger">
      Delete
    </Button>,
  ],
  ['Secondary action', <Button key="usual">Reply</Button>],
  [
    'Dismiss action',
    <Button key="plain" look="plain">
      Cancel
    </Button>,
  ],
  [
    'Inline link action',
    <Button key="link" look="link">
      Reply
    </Button>,
  ],
  [
    'Toggle button, off and on',
    <span key="toggle" className="side-by-side">
      <Toggle start={false} />
      <Toggle start />
    </span>,
  ],
  ['Icon button', <Button key="icon" icon="gear" label="Settings" />],
  [
    'Small button',
    <Button key="small" look="small" icon="react">
      2
    </Button>,
  ],
  ['Small icon button', <Button key="small-icon" look="bare" icon="react" label="Add reaction" />],
  ['Borderless icon button', <Button key="bare" look="plain" icon="close" label="Close" />],
  ['Copy link button', <CopyLink key="copy" link="glopper://saltport/harbor-banner-b2ftttcx97" place="title" />],
  [
    'Compact and icon-only sizes',
    <span key="room" className="side-by-side">
      <Button icon="filter" label="Filter (2 active)" room="tight">
        2
      </Button>
      <Button icon="filter" label="Filter (2 active)" room="tightest">
        2
      </Button>
      <Button icon="reset" label="Reset filters" room="tightest" />
    </span>,
  ],
  [
    'Disabled button',
    <Button key="off" off>
      Reply
    </Button>,
  ],
  [
    'Loading button',
    <Button key="loads" look="main" going>
      Save
    </Button>,
  ],
  [
    'Loading button with cancel',
    <Button key="cancels" look="main" turning>
      Cancel update
    </Button>,
  ],
  ['Loading icon button', <Button key="loads-icon" look="plain" icon="more" label="More actions" going />],
  [
    'Loading menu row',
    <div key="loads-row" className="w-menu">
      <PlaceRow name="Lighthouse" href={location.hash} going />
    </div>,
  ],
] as const;

export default function Buttons() {
  return (
    <Topic
      name="Buttons"
      about="Use blue for the single primary action in a form and for active toggle buttons, and red only for a destructive or risky action in a prompt. Keep all other buttons neutral."
    >
      <Example name="Button styles">
        <Named rows={ALONE} />
      </Example>
      <Example
        name="Joined"
        about="Connected button group for related actions, such as a filter or Arrange button paired with its reset button."
      >
        <Named
          rows={[
            [
              'Two buttons',
              <Joined key="two">
                <Button icon="sliders">Dusk</Button>
                <Button icon="close" label="Clear value" />
              </Joined>,
            ],
            ['Menu with reset', <Light key="reset" />],
          ]}
        />
      </Example>
      <Example
        name="Segmented control"
        about="Mutually exclusive options shown side by side. Use a menu instead when there are more than four or five options."
      >
        <Choice label="Comparison" options={LOOKS} />
        <Choice label="View" options={VIEWS} />
        <Choice wide label="Filter" options={WAYS} />
      </Example>
    </Topic>
  );
}
