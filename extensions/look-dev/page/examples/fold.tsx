import { useState } from 'react';
import { Fold } from '#page/for-pieces.ts';
import { Named, type Topic } from '#extensions/look-dev/page/topic.tsx';

function Try({ words }: { words?: string }) {
  const [open, setOpen] = useState(true);
  return (
    <span className="fold-try">
      <Fold name="Lanterns" open={open} onFold={setOpen}>
        {words}
      </Fold>
    </span>
  );
}

export default [
  {
    name: 'Expand arrow',
    about:
      'Expands and collapses nested content and remembers whether it is open. Alt+click toggles all nested levels; Shift+Alt+click toggles the whole view.',
    shown: (
      <Named
        rows={[
          ['Beside a clickable record', <Try key="alone" />],
          ['Combined with a plain heading', <Try key="words" words="Lanterns" />],
        ]}
      />
    ),
  },
] satisfies Topic[];
