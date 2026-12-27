/** What people say in the examples. Somebody can answer it, and it is gone with the tab. */
import { useState } from 'react';
import { ByWhom, Comment, comment, CommentWords, type File, Markdown, type Talk, useShown } from '#page/for-pieces.ts';
import { Asked, type Asks, OTHER } from './question.tsx';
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

/** What somebody does with one here. */
function useAnswers(isResolved: boolean) {
  const [text, setText] = useState<string>();
  const onChange = (words?: string) => setText(words);
  const [replies, setReplies] = useState<{ at: string; did?: keyof typeof DID; text?: string }[]>([]);
  const [chosen, setChosen] = useState<string>();
  const [answers, setAnswers] = useState(false);
  const last = replies.findLast(({ did }) => did)?.did;
  const resolved = last === undefined ? isResolved : last === 'resolve';
  const add = (one: Omit<(typeof replies)[number], 'at'>) =>
    setReplies([...replies, { at: new Date().toISOString(), ...one }]);
  /** Opens the box, or moves it with what is in it. */
  const write = (asAnswer: boolean) => {
    setAnswers(asAnswer);
    onChange(text ?? '');
  };
  const choose = (option?: string) => {
    setChosen(option);
    setAnswers(false);
    if (text === '') onChange();
  };
  const onSend = (words: string) => {
    if (answers) setChosen(OTHER);
    add({ text: words });
    onChange();
  };
  const settle = { onPress: () => add({ did: resolved ? 'reopen' : 'resolve' }), failed: undefined };
  return {
    replies,
    question: { chosen, choose, open: !resolved, onOther: () => write(true) },
    writes: { resolved, text, answers, onChange, onStart: () => write(false), onSend, settle },
  };
}

interface RemarkProps {
  said: Said;
  about: string | undefined;
  /** What it asks. Left out when that is nothing. */
  asks?: Asks;
}

/** One of them with its replies. */
export function Remark({ said, about, asks }: RemarkProps) {
  const shown = useShown()(names);
  const { replies, question, writes } = useAnswers(said.resolved);
  return (
    <Comment
      who={said.who && <ByWhom shown={shown} who={said.who} />}
      text={<Markdown text={said.text ?? ''} />}
      line={{ at: said.at, ...(about !== undefined && { facts: [{ id: 'about', value: about }] }) }}
      {...(asks && { question: (answering) => <Asked {...asks} {...answering} {...question} /> })}
      writes={writes}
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
      {replies.map((one) => (
        <CommentWords
          key={one.at}
          kind="reply"
          who="You"
          {...(one.did && { did: DID[one.did] })}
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
