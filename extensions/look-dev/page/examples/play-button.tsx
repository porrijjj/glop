import { PlayButton } from '#page/for-pieces.ts';
import type { Topic } from '#extensions/look-dev/page/topic.tsx';

const nothing = () => {};

export default [
  {
    name: 'Play button',
    about: 'Resumes from the current position in full view, or restarts from the beginning on a card.',
    shown: (
      <div className="side-by-side loose">
        <PlayButton does="play" press={nothing} />
        <PlayButton does="pause" press={nothing} />
        <PlayButton does="stop" press={nothing} />
      </div>
    ),
  },
] satisfies Topic[];
