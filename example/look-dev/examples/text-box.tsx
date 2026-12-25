import { useState } from 'react';
import { TextBox } from '#page/pieces/text-box.tsx';
import { Named, type Topic } from '#example/look-dev/topic.tsx';

function Try({ failed }: { failed?: string }) {
  const [words, setWords] = useState(failed === undefined ? '' : 'The hook still reads thin from the pier.');
  return (
    <div className="grid gap-2">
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
