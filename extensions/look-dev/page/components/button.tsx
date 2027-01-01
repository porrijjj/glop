import { useState } from 'react';
import { Button, CopyLink, Menu, one, Resettable } from '#page/for-pieces.ts';
import type { Part } from '#extensions/look-dev/page/part.tsx';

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

export default {
  name: 'Button',
  about: 'Does something right away.',
  examples: [
    { name: 'Main', shows: <Button look="main">Add comment</Button> },
    { name: 'Danger', shows: <Button look="danger">Delete</Button> },
    { name: 'Default', shows: <Button>Reply</Button> },
    { name: 'Plain', shows: <Button look="plain">Cancel</Button> },
    { name: 'Link', shows: <Button look="link">Reply</Button> },
    {
      name: 'On and off',
      shows: (
        <span className="side-by-side">
          <Toggle start />
          <Toggle start={false} />
        </span>
      ),
    },
    { name: 'Icon only', shows: <Button icon="gear" label="Settings" /> },
    {
      name: 'Small',
      shows: (
        <span className="side-by-side">
          <Button look="small" icon="react">
            2
          </Button>
          <Button look="bare" icon="react" label="Add reaction" />
        </span>
      ),
    },
    { name: 'With reset', shows: <Light /> },
    {
      name: 'Copy link',
      shows: <CopyLink link="glopper://saltport/harbor-banner-b2ftttcx97" place="title" />,
    },
    {
      name: 'Loading',
      shows: (
        <Button look="main" going>
          Save
        </Button>
      ),
    },
    {
      name: 'Loading with cancel',
      shows: (
        <Button look="main" turning>
          Cancel update
        </Button>
      ),
    },
    { name: 'Disabled', shows: <Button off>Reply</Button> },
  ],
  rules: [
    'At most one blue button in a form, a confirmation popup, or a row. Active toggle buttons are blue too.',
    'Red only in a popup that asks first, for actions that are risky or cannot be undone.',
    'In a popup, buttons sit at the bottom right with the main button last.',
    'A button that takes a moment shows a ring in place of its label, and its size stays the same.',
    'An icon-only button needs a label that appears when you point at it.',
  ],
} satisfies Part;
