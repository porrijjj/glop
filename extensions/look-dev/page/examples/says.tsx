import { Says } from '#page/for-pieces.ts';
import type { Topic } from '#extensions/look-dev/page/topic.tsx';

export default [
  { name: 'One sentence', about: 'Stands in place of what isn’t there.', shown: <Says>No matching tasks.</Says> },
  {
    name: 'Where a file will be',
    about: 'Further down, in the room the file would fill.',
    shown: (
      <div className="framed tall">
        <Says alone>Nothing handed in yet.</Says>
      </div>
    ),
  },
] satisfies Topic[];
