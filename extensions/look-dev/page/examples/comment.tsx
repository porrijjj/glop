import { useState } from 'react';
import { type Answer, Comment, CommentWords, Markdown, NewComment } from '#page/for-pieces.ts';
import type { Topic } from '#extensions/look-dev/page/topic.tsx';
import { nameOf, Own } from './comment-words.tsx';

interface Said {
  id: string;
  how: Answer;
  text: string;
}
const DID = { reply: undefined, resolve: 'resolved this', reopen: 'reopened this' };

function Try() {
  const [text, setText] = useState<string>();
  const [said, setSaid] = useState<Said[]>([{ id: 'mine', how: 'reply', text: 'Looks right from the pier now.' }]);
  const last = said.findLast(({ how }) => how !== 'reply');
  const send = (how: Answer, words: string) => {
    setSaid([...said, { id: `${said.length}`, how, text: words }]);
    setText(undefined);
  };
  return (
    <Comment answer={{ resolved: last?.how === 'resolve', text, onChange: setText, onSend: send }}>
      <CommentWords
        kind="comment"
        who={nameOf('Theo')}
        text={<Markdown text="The hook still reads **thin** from the pier. Compare `lantern-front.png`." />}
        line={{
          facts: [{ id: 'file', value: 'lantern-front.png' }],
          at: '2026-03-11T21:00:00Z',
          edited: true,
          info: [{ id: 'app', name: 'App', value: 'Workbench 4' }],
        }}
      />
      <CommentWords
        kind="reply"
        who={nameOf('Prop maker')}
        text="Made it 4 mm thicker."
        line={{ at: '2026-03-11T21:30:00Z', note: 'Sent by Workbench 4' }}
      />
      {said.map((one) => (
        <Own key={one.id} first={one.text} did={DID[one.how]} />
      ))}
    </Comment>
  );
}

function TryNew() {
  const [text, setText] = useState('');
  return <NewComment label="Write a comment" text={text} onChange={setText} onSend={() => setText('')} />;
}

export default [
  {
    name: 'Comments',
    about:
      'Whoever wrote it leads, and its replies stand under it. It is the same in Activity and beside its file, and is answered and resolved in both.',
    shown: (
      <div className="talk">
        <Try />
        <TryNew />
      </div>
    ),
  },
] satisfies Topic[];
