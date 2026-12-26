import { useState } from 'react';
import { Button, Middle } from '#page/for-pieces.ts';
import type { Topic } from '#extensions/look-dev/page/topic.tsx';

function Try() {
  const [more, setMore] = useState(false);
  return (
    <div className="grid gap-4 text-center">
      <p className="text-soft">No projects yet.</p>
      <span>
        <Button onClick={() => setMore(!more)}>{more ? 'Show less' : 'Show more'}</Button>
      </span>
      {more && <p>What is above stays where it is when more comes under it.</p>}
    </div>
  );
}

export default [
  {
    name: 'Middle of the window',
    about: 'Displayed when nothing else is on the page, such as before a project is open.',
    shown: (
      <div className="framed tall">
        <Middle>
          <Try />
        </Middle>
      </div>
    ),
  },
] satisfies Topic[];
