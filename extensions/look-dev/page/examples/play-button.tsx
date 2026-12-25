import { PlayButton } from '#page/for-pieces.ts';
import type { Topic } from '#extensions/look-dev/page/topic.tsx';

const nothing = () => {};

export default [
  {
    name: 'Play button',
    about: 'What plays goes on where it was. A small one on a card stops and starts over.',
    shown: (
      <div className="side-by-side loose">
        <PlayButton does="play" press={nothing} />
        <PlayButton does="pause" press={nothing} />
        <PlayButton does="stop" press={nothing} />
      </div>
    ),
  },
] satisfies Topic[];
