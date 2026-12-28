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
        does="Comment"
        onSend={() => setWords('')}
        {...(failed !== undefined && { failed })}
      />
    </div>
  );
}

export default function Fields() {
  return (
    <Topic
      name="Inputs"
      about="Text input controls for search, comments, and forms. Draft text is preserved until submitted or cleared."
    >
      <Example name="Search" about="Placeholder text names the collection being searched.">
        <div className="as-list">
          <Find />
        </div>
      </Example>
      <Example name="Text" about="Multiline text box. Press Enter to submit and Shift+Enter for a new line.">
        <Write />
      </Example>
      <Example name="Send error" about="Keeps the user’s draft intact and displays the error message below the input.">
        <Write failed="Connection lost. Try again." />
      </Example>
    </Topic>
  );
}
