import { useState } from 'react';
import { Button } from '#page/pieces/button.tsx';
import { one } from '#page/pieces/choices.ts';
import { Joined, Resettable } from '#page/pieces/joined.tsx';
import { Menu } from '#page/pieces/menu.tsx';
import { Named, type Topic } from '#example/look-dev/topic.tsx';

const LIGHTS = ['Daylight', 'Dusk light'].map((name) => ({ id: name, name }));

function Try() {
  const [light, setLight] = useState('Dusk light');
  return (
    <Resettable what="light" onReset={light === 'Daylight' ? undefined : () => setLight('Daylight')}>
      <Menu icon="filter" name="Light" rows={one({ options: LIGHTS, picked: light, onPick: setLight })}>
        Light
      </Menu>
    </Resettable>
  );
}

export default [
  {
    name: 'Joined buttons',
    about: 'Buttons and menus that belong to one thing. A menu gets a reset once something of its own was changed.',
    shown: (
      <Named
        rows={[
          [
            'Two buttons',
            <Joined key="two">
              <Button icon="sliders">Dusk light</Button>
              <Button icon="close" label="Clear value" />
            </Joined>,
          ],
          ['A menu with its reset', <Try key="reset" />],
        ]}
      />
    ),
  },
] satisfies Topic[];
