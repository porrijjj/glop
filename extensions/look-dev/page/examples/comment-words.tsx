import { useState } from 'react';
import { CommentWords, RecordName } from '#page/for-pieces.ts';
import { HERE, type Topic } from '#extensions/look-dev/page/topic.tsx';
import { signOfUser } from './record-name.tsx';

export const nameOf = (name: 'Iris' | 'Theo' | 'Prop maker') => (
  <RecordName name={name} record={{ id: name, href: HERE, sign: signOfUser(name) }} />
);

interface Props {
  first: string;
  did?: string | undefined;
}

/** A reply of your own, which you can change and delete. */
export function Own({ first, did }: Props) {
  const [says, setSays] = useState(first);
  const [text, setText] = useState<string>();
  const [deleted, setDeleted] = useState(false);
  const save = (words: string) => {
    setSays(words);
    setText(undefined);
  };
  return (
    <CommentWords
      kind="reply"
      who={nameOf('Iris')}
      {...(did !== undefined && { did })}
      {...(says !== '' && {
        text: says,
        own: { says, text, onChange: setText, onSave: save, onDelete: () => setDeleted(true) },
      })}
      line={{ at: '2026-03-12T09:00:00Z', edited: says !== first }}
      deleted={deleted}
    />
  );
}

export default [
  {
    name: 'Comment body',
    about:
      'Users can edit and delete their own comments and replies. Deleting a comment leaves a placeholder in its place while keeping its replies.',
    shown: (
      <div className="talk">
        <CommentWords kind="comment" line={{ at: '2026-03-11T21:00:00Z' }} deleted />
        <CommentWords
          kind="reply"
          who={nameOf('Theo')}
          text="The hook holds now."
          line={{ at: '2026-03-11T21:30:00Z', edited: true }}
        />
        <Own first="Then I will take the next one." />
      </div>
    ),
  },
] satisfies Topic[];
