import { useState } from 'react';
import { Tick } from '#page/for-pieces.ts';
import type { Part } from '#extensions/look-dev/page/part.tsx';

function Unasked() {
  const [isOn, setOn] = useState(false);
  return (
    <Tick on={isOn} onChange={setOn}>
      Don’t ask again for Blender in this project
    </Tick>
  );
}

export default {
  name: 'Checkbox',
  about: 'Turns one choice on or off.',
  examples: [{ name: 'In a popup', shows: <Unasked /> }],
  rules: ['Its words say what happens when it is checked.', 'It changes nothing until the button below it is clicked.'],
} satisfies Part;
