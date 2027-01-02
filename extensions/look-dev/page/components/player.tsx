import type { ComponentProps } from 'react';
import { PinButton, PlayButton, TimeBar } from '#page/for-pieces.ts';
import type { Part } from '#extensions/look-dev/page/part.tsx';
import { FILES } from '#extensions/look-dev/page/sample/files.ts';
import { pinOf } from '#extensions/look-dev/page/sample/pins.ts';
import { InPlace } from '#extensions/look-dev/page/sample/viewing.tsx';

const nothing = () => {};
/** It stands at two of five seconds. */
const still = (tell: (at: number) => void) => {
  tell(2);
  return nothing;
};
const Bar = ({ marks }: Pick<ComponentProps<typeof TimeBar>, 'marks'>) => (
  <div className="side-by-side">
    <TimeBar seconds={5} follow={still} seek={nothing} letGo={nothing} {...(marks && { marks })} />
  </div>
);
const MARKS = [
  {
    id: 'creak',
    chosen: false,
    from: 3,
    until: 4,
    pin: <PinButton pin={pinOf('creak', '1', 'The board creaks too long.')} chosen={false} choose={nothing} />,
  },
];

export default {
  name: 'Player',
  about: 'Plays sounds, videos, and animations; starts programs; and opens links.',
  examples: [
    { name: 'Play', shows: <PlayButton does="play" press={nothing} /> },
    { name: 'Pause', shows: <PlayButton does="pause" press={nothing} /> },
    { name: 'Stop', shows: <PlayButton does="stop" press={nothing} /> },
    { name: 'Start', shows: <PlayButton does="start" press={nothing} /> },
    { name: 'Open link', shows: <PlayButton does="open" href="https://lamps.example/harbor" /> },
    { name: 'Position', size: 'card', shows: <Bar /> },
    { name: 'With comments', size: 'card', shows: <Bar marks={MARKS} /> },
    { name: 'Sound wave', shows: <InPlace file={FILES.footstep} place="card" /> },
  ],
  rules: [
    'The round button’s icon shows what a click does.',
    'Starting one player stops any other.',
    'On a card, on a file shelf, in a row, and in text, a sound always starts from the beginning. In full view, it resumes where it left off.',
    'Dragging the position moves through the file.',
  ],
} satisfies Part;
