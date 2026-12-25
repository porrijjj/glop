import { useState } from 'react';
import { Comment, NewComment, type Answer } from '#page/pieces/comment.tsx';
import { Markdown } from '#page/pieces/markdown.tsx';
import { RecordName } from '#page/pieces/record-name.tsx';
import type { Topic } from '#example/look-dev/topic.tsx';
import { signOfUser } from './record-name.tsx';

const nameOf = (name: 'Iris' | 'Theo' | 'Prop maker') => (
  <RecordName name={name} record={{ id: name, href: '#records', sign: signOfUser(name) }} />
);

interface Said {
  how: Answer;
  text: string;
}
const RESOLVED = { reply: undefined, resolve: true, reopen: false };

const answerOf = ({ how, text }: Said, i: number) => ({
  id: String(i),
  who: nameOf('Iris'),
  ...(text !== '' && { text }),
  ...(RESOLVED[how] !== undefined && { resolved: RESOLVED[how] }),
  line: { at: '2026-03-12T09:00:00Z' },
});

function Try() {
  const [text, setText] = useState<string>();
  const [said, setSaid] = useState<Said[]>([]);
  const last = said.findLast(({ how }) => how !== 'reply');
  const send = (how: Answer, words: string) => {
    setSaid([...said, { how, text: words }]);
    setText(undefined);
  };
  return (
    <Comment
      who={nameOf('Theo')}
      text={<Markdown text="The hook still reads **thin** from the pier. Compare `lantern-front.png`." />}
      line={{
        facts: [{ id: 'file', value: 'lantern-front.png' }],
        at: '2026-03-11T21:00:00Z',
        info: [{ id: 'app', name: 'App', value: 'Workbench 4' }],
      }}
      replies={[
        {
          id: 'first',
          who: nameOf('Prop maker'),
          text: 'Made it 4 mm thicker.',
          line: { at: '2026-03-11T21:30:00Z', note: 'Sent by Workbench 4' },
        },
        ...said.map(answerOf),
      ]}
      answer={{ resolved: last?.how === 'resolve', text, onChange: setText, onSend: send }}
    />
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
      <div className="grid max-w-column gap-5">
        <Try />
        <TryNew />
      </div>
    ),
  },
] satisfies Topic[];
