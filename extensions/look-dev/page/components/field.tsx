import { useState } from 'react';
import { Field, Search } from '#page/for-pieces.ts';
import type { Part } from '#extensions/look-dev/page/part.tsx';

function Find() {
  const [words, setWords] = useState('');
  return <Search label="Search tasks" value={words} onChange={setWords} />;
}

function Name() {
  const [name, setName] = useState('Harbor lamps');
  return <Field aria-label="Name" value={name} onChange={(event) => setName(event.target.value)} />;
}

export default {
  name: 'Field',
  about: 'Takes one line of text, such as a name or a URL.',
  examples: [
    { name: 'Search', size: 'card', shows: <Find /> },
    { name: 'Name', size: 'card', shows: <Name /> },
  ],
  rules: [
    'Placeholder text says what belongs in the field or what it searches.',
    'Enter triggers the main button beside it.',
    'For more than one line, use a text box.',
  ],
} satisfies Part;
