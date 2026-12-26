import { useState } from 'react';
import { Button, Joined, Menu, one, Resettable } from '#page/for-pieces.ts';
import { Named, type Topic } from '#extensions/look-dev/page/topic.tsx';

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
    about: 'Groups related buttons or attaches a reset button to a menu once its value changes.',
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
          ['Menu with reset', <Try key="reset" />],
        ]}
      />
    ),
  },
] satisfies Topic[];
