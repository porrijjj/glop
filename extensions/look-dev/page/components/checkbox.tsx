import { useState } from 'react';
import { Checkbox } from '#page/for-pieces.ts';
import type { Part } from '#extensions/look-dev/page/part.tsx';

function Unasked() {
  const [isOn, setOn] = useState(false);
  return (
    <Checkbox on={isOn} onChange={setOn}>
      Don’t ask again for Blender in this project
    </Checkbox>
  );
}

export default {
  name: 'Checkbox',
  about: 'Turns one choice on or off.',
  examples: [{ name: 'In a popup', shows: <Unasked /> }],
  rules: ['Its label says what happens when it is on.', 'It changes nothing until the button below it is clicked.'],
} satisfies Part;
