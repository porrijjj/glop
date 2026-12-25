import { useState } from 'react';
import { Search } from '#page/pieces/search.tsx';
import type { Topic } from '#example/look-dev/topic.tsx';

function Try() {
  const [words, setWords] = useState('');
  return <Search label="Search tasks" value={words} onChange={setWords} />;
}

export default [
  {
    name: 'Search',
    about: 'Says what it looks for while it is empty.',
    shown: (
      <div className="max-w-list">
        <Try />
      </div>
    ),
  },
] satisfies Topic[];
