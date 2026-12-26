import { Says } from '#page/for-pieces.ts';
import type { Topic } from '#extensions/look-dev/page/topic.tsx';

export default [
  {
    name: 'Empty message',
    about: 'Displayed when a view has no content to show.',
    shown: <Says>No matching tasks.</Says>,
  },
  {
    name: 'Empty viewer message',
    about: 'Centered in the area where a file would appear.',
    shown: (
      <div className="framed tall">
        <Says alone>Nothing handed in yet.</Says>
      </div>
    ),
  },
] satisfies Topic[];
