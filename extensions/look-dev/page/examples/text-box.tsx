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
    name: 'A box for a few lines',
    about: 'Enter sends it, and Shift with Enter starts a new line. When it can’t be sent, the words stay in it.',
    shown: (
      <Named
        rows={[
          ['Empty', <Try key="empty" />],
          ['Not sent', <Try key="failed" failed="glop isn’t running." />],
        ]}
      />
    ),
  },
] satisfies Topic[];
