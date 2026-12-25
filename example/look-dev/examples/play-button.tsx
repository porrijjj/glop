import { PlayButton } from '#page/pieces/play-button.tsx';
import type { Topic } from '#example/look-dev/topic.tsx';

const nothing = () => {};

export default [
  {
    name: 'Play button',
    about: 'What plays goes on where it was. A small one on a card stops and starts over.',
    shown: (
      <div className="flex gap-3">
        <PlayButton does="play" press={nothing} />
        <PlayButton does="pause" press={nothing} />
        <PlayButton does="stop" press={nothing} />
      </div>
    ),
  },
] satisfies Topic[];
