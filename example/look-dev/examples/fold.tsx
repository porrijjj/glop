import { useState } from 'react';
import { Fold } from '#page/pieces/fold.tsx';
import { Named, type Topic } from '#example/look-dev/topic.tsx';

function Try({ words }: { words?: string }) {
  const [open, setOpen] = useState(true);
  return (
    <span className="flex h-control-1">
      <Fold name="Lanterns" open={open} onFold={setOpen}>
        {words}
      </Fold>
    </span>
  );
}

export default [
  {
    name: 'Arrow',
    about:
      'Opens and closes what is under it, and it stays that way. Alt+click does it for everything under it, and Shift+Alt+click for everything in the view.',
    shown: (
      <Named
        rows={[
          ['Beside a record, which opens by itself', <Try key="alone" />],
          ['With a heading that is no record', <Try key="words" words="Lanterns" />],
        ]}
      />
    ),
  },
] satisfies Topic[];
