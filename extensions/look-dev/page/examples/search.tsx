import { useState } from 'react';
import { Search } from '#page/for-pieces.ts';
import type { Topic } from '#extensions/look-dev/page/topic.tsx';

function Try() {
  const [words, setWords] = useState('');
  return <Search label="Search tasks" value={words} onChange={setWords} />;
}

export default [
  {
    name: 'Search',
    about: 'Shows a context-specific placeholder when empty.',
    shown: (
      <div className="as-list">
        <Try />
      </div>
    ),
  },
] satisfies Topic[];
