/** What people say in the examples. Somebody can answer it, and it is gone with the tab. */
import { useState } from 'react';
import {
  type Answer,
  ByWhom,
  Comment,
  comment,
  CommentWords,
  type File,
  Markdown,
  type Talk,
  useShown,
} from '#page/for-pieces.ts';
import { names } from './records.ts';

type Said = Talk['comments'][number];
type Spot = NonNullable<Talk['spot']>;

interface Words {
  who: 'iris' | 'theo' | 'maker';
  text: string;
  /** Where it points. Left out when it is about the whole file. */
  spot?: Record<string, unknown>;
  resolved?: boolean;
  reply?: { who: Words['who']; text: string; resolves?: true };
}

/** An ID has no zero, no one and no vowel. */
const idOf = (at: number) => `bcdfghjkm${at + 2}`;

export const saidOf = (file: File, all: readonly Words[]): Said[] =>
  all.map(({ who, text, spot, resolved = false, reply }, i) =>
    comment.parse({
      id: idOf(i),
      at: `2026-03-1${i + 1}T21:00:00Z`,
      who: { user: who, info: {} },
      text,
      resolved,
      file: { step: 'sketch', path: file.path, name: file.name, mark: file.mark, ...(spot && { spot }) },
      replies: reply
        ? [
            {
              id: `r${idOf(i).slice(1)}`,
              at: `2026-03-1${i + 1}T21:30:00Z`,
              who: { user: reply.who, info: {} },
              text: reply.text,
              ...(reply.resolves && { resolved: true }),
            },
          ]
        : [],
    }),
  );

const DID = { resolve: 'resolved this', reopen: 'reopened this' };

/** One of them with its replies. */
export function Remark({ said, about }: { said: Said; about: string | undefined }) {
  const shown = useShown()(names);
  const [text, setText] = useState<string>();
  const [answers, setAnswers] = useState<{ at: string; how: Answer; text: string }[]>([]);
  const last = answers.findLast(({ how }) => how !== 'reply')?.how;
  const send = (how: Answer, words: string) => {
    setAnswers([...answers, { at: new Date().toISOString(), how, text: words }]);
    setText(undefined);
  };
  return (
    <Comment
      who={said.who && <ByWhom shown={shown} who={said.who} />}
      text={<Markdown text={said.text ?? ''} />}
      line={{ at: said.at, ...(about !== undefined && { facts: [{ id: 'about', value: about }] }) }}
      answer={{
        resolved: last === undefined ? said.resolved : last === 'resolve',
        text,
        onChange: setText,
        onSend: send,
      }}
    >
      {said.replies.map((reply) => (
        <CommentWords
          key={reply.id}
          kind="reply"
          who={reply.who && <ByWhom shown={shown} who={reply.who} />}
          {...(reply.resolved === true && { did: DID.resolve })}
          text={reply.text}
          line={{ at: reply.at }}
        />
      ))}
      {answers.map((one) => (
        <CommentWords
          key={one.at}
          kind="reply"
          who="You"
          {...(one.how !== 'reply' && { did: DID[one.how] })}
          text={one.text}
          line={{ at: one.at }}
        />
      ))}
    </Comment>
  );
}

/** The comments on a file as the viewer needs them. */
export function useTalk(file: File, start: readonly Said[]): Talk {
  const [comments, setComments] = useState(start);
  const [text, write] = useState('');
  const [spot, setSpot] = useState<Spot>();
  const [chosen, choose] = useState<string>();
  return {
    comments,
    hasDraft: () => false,
    draw: (said, where) => <Remark said={said} about={where} />,
    add: (words, at) => {
      const [added] = saidOf(file, [{ who: 'iris', text: words, ...(at && { spot: at }) }]);
      if (added) setComments([...comments, { ...added, id: comment.shape.id.parse(idOf(comments.length)) }]);
      write('');
      setSpot(undefined);
      return Promise.resolve(true);
    },
    sending: false,
    text,
    write,
    spot,
    hold: setSpot,
    chosen,
    choose,
  };
}
