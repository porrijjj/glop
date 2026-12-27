import { useState } from 'react';
import { Search, TextBox } from '#page/for-pieces.ts';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

function Find() {
  const [words, setWords] = useState('');
  return <Search label="Search tasks" value={words} onChange={setWords} />;
}

function Write({ failed }: { failed?: string }) {
  const [words, setWords] = useState(failed === undefined ? '' : 'The hook still reads thin from the pier.');
  return (
    <div className="stack tight">
      <TextBox
        label="Write a comment"
        value={words}
        onChange={setWords}
        onSend={() => setWords('')}
        {...(failed !== undefined && { failed })}
      />
    </div>
  );
}

export default function Fields() {
  return (
    <Topic name="Fields" about="Where people write. What is written stays until it is sent or taken away.">
      <Example name="Search" about="Says what it looks through while it is empty.">
        <div className="as-list">
          <Find />
        </div>
      </Example>
      <Example name="Text" about="Enter sends it, and Shift+Enter starts a new line.">
        <Write />
      </Example>
      <Example name="When it can’t be sent" about="The text stays, with the reason under it.">
        <Write failed="Glopper isn’t running." />
      </Example>
    </Topic>
  );
}
