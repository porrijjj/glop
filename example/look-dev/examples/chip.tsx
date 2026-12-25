import { useState } from 'react';
import { several } from '#page/pieces/choices.ts';
import { Chip } from '#page/pieces/chip.tsx';
import type { Topic } from '#example/look-dev/topic.tsx';

const STAGES = ['Sketch', 'Build', 'Paint', 'Handheld and carried through the whole market'].map((name) => ({
  id: name,
  name,
}));

function Try({ first }: { first: readonly string[] }) {
  const [picked, setPicked] = useState(first);
  if (picked.length === 0) return null;
  const rows = several({ options: STAGES, picked, onPick: setPicked, every: 'All stages' });
  return <Chip name="Stage" icon="stage" says={picked.join(', ')} rows={rows} onRemove={() => setPicked([])} />;
}

export default [
  {
    name: 'A filter that is on',
    about: 'Beside Filter in a toolbar. A click on it changes what is chosen, and the X takes it away.',
    shown: (
      <div className="flex flex-wrap gap-2">
        <Try first={['Build', 'Paint']} />
        <Try first={['Handheld and carried through the whole market']} />
      </div>
    ),
  },
] satisfies Topic[];
