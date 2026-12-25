import { Says } from '#page/pieces/says.tsx';
import type { Topic } from '#example/look-dev/topic.tsx';

export default [
  { name: 'One sentence', about: 'Stands in place of what isn’t there.', shown: <Says>No matching tasks.</Says> },
  {
    name: 'Where a file will be',
    about: 'Further down, in the room the file would fill.',
    shown: (
      <div className="flex h-list flex-col rounded-3 border border-line">
        <Says alone>Nothing handed in yet.</Says>
      </div>
    ),
  },
] satisfies Topic[];
