import { useState } from 'react';
import { TextBox } from '#page/for-pieces.ts';
import { Named, type Topic } from '#extensions/look-dev/page/topic.tsx';

function Try({ failed }: { failed?: string }) {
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

export default [
  {
    name: 'Text area',
    about: 'Press Enter to submit and Shift+Enter for a new line. Keeps your draft if sending fails.',
    shown: (
      <Named
        rows={[
          ['Empty', <Try key="empty" />],
          ['Send failed', <Try key="failed" failed="glopper isn’t running." />],
        ]}
      />
    ),
  },
] satisfies Topic[];
