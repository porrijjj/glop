/** What somebody wrote, with the replies under it, the same in Activity and beside its file. */
import { useEffect, useRef, type ReactNode, type Ref } from 'react';
import type { Attached } from './attached.tsx';
import { CommentBar, hasBar, type BarProps } from './comment-bar.tsx';
import { isEmpty, withoutEnds } from './ends.ts';
import { CommentWords, COPY, Under, WordsBox, type CommentWordsProps, type Settling } from './comment-words.tsx';
import type { Does } from './press.tsx';
import { useEntered } from './refocus.ts';
import { TextBox, type TextBoxHandle } from './text-box.tsx';

interface Writes {
  /** Then nobody can reply until somebody reopens it. */
  resolved: boolean;
  /** What is written so far. None while nobody replies. It stays when the comment is resolved or deleted, and can't be sent then. */
  text: string | undefined;
  /** They answer a question with Other, so the box stands under its options, as long as those are there, and not at the end. */
  answers?: boolean;
  onChange: (text?: string) => void;
  /** Opens the box at the end. */
  onStart: () => void;
  onSend: Does<[string]>;
  /** The files that go along with it. */
  attached?: Attached;
  /** The last one is on its way, so nothing else can be sent. */
  sending?: boolean;
  /** Why the last one could not be sent. */
  failed?: string;
  /** Resolves the comment, or reopens it. Left out where only a reply to it stands. */
  settle?: Omit<Settling, 'resolved'>;
}

/** For what stands under the comment: its question, and its replies. */
export interface Answering {
  /** Says so right before the box opens under the options of a question, or it wouldn't have the focus. */
  opening: () => void;
  /** None while nobody answers with Other. */
  box: ReactNode;
  /** Opens the box at the end. Left out while nobody can reply. */
  onReply: (() => void) | undefined;
}
type Opens = ReactNode | ((answering: Answering) => ReactNode);
const drawn = (one: Opens, answering: Answering) => (typeof one === 'function' ? one(answering) : one);

interface Props extends Omit<CommentWordsProps, 'kind' | 'onReply' | 'replying' | 'settle' | 'question'> {
  question?: Opens;
  /** The words of each reply. */
  children?: Opens;
  /** Left out where nobody can reply. */
  writes?: Writes;
}

export function Comment({ children, question, writes, ...words }: Props) {
  const { settle, answering, atEnd } = useBox(writes, words.deleted);
  return (
    <div className="wrap-anywhere">
      <CommentWords
        {...words}
        kind="comment"
        question={drawn(question, answering)}
        onReply={answering.onReply}
        replying={writes?.text !== undefined}
        {...(settle && { settle })}
      />
      {drawn(children, answering)}
      {atEnd}
    </div>
  );
}

/** The one box, which stands at the end or under the options of a question, and what opens it. */
function useBox(writes: Writes | undefined, deleted = false) {
  const { press, enter } = useEntered();
  const isOpen = writes?.text !== undefined;
  const opener = useRef<Element>(null);
  useEffect(() => {
    if (isOpen) return;
    // What opened it has the focus again
    if (document.activeElement === document.body && opener.current instanceof HTMLElement) opener.current.focus();
    opener.current = null;
  }, [isOpen]);
  const isAnswer = writes?.answers === true && !deleted;
  const box = writes && isOpen && <Replying ref={enter} {...writes} text={writes.text ?? ''} deleted={deleted} />;
  const opening = () => {
    opener.current = document.activeElement;
    press();
  };
  const onReply = () => {
    opening();
    writes?.onStart();
  };
  return {
    answering: {
      opening,
      box: isAnswer && box,
      onReply: writes && !writes.resolved && !deleted ? onReply : undefined,
    },
    atEnd: !isAnswer && box,
    settle: writes?.settle && { ...writes.settle, resolved: writes.resolved },
  };
}

interface UnderProps extends Pick<BarProps, 'kind' | 'reactions' | 'link'> {
  question?: Opens;
  writes: Writes;
  /** What it stands under was deleted, so only a box that is open is left. */
  gone?: boolean;
  /** The whole comment was, so nothing can be sent. */
  deleted?: boolean;
  /** Draws the words, with the bar over them and the rest under them. */
  children: (bar: ReactNode, under: ReactNode) => ReactNode;
}

/** All that answers it, where the words are drawn by something else, as in the activity of several records. */
export function Answered({
  kind,
  reactions,
  link,
  question,
  writes,
  gone = false,
  deleted = false,
  children,
}: UnderProps) {
  const { settle, answering, atEnd } = useBox(writes, deleted);
  const can = {
    kind,
    onReply: answering.onReply,
    ...(reactions && { reactions }),
    ...(link !== undefined && { link }),
    ...(settle && !deleted && { settle }),
  };
  return children(
    !gone && hasBar(can) && <CommentBar {...can} />,
    <>
      {!gone && <Under question={drawn(question, answering)} {...can} />}
      {atEnd}
    </>,
  );
}

interface ReplyingProps extends Writes {
  ref: Ref<TextBoxHandle>;
  text: string;
  deleted: boolean;
}

function Replying({ ref, resolved, answers, text, onChange, onSend, attached, deleted, ...going }: ReplyingProps) {
  const { sending = false, failed } = going;
  const send = () => (sending || isEmpty(text, attached) ? undefined : onSend(withoutEnds(text)));
  const what = answers === true ? 'answer' : 'reply';
  const settled = resolved ? `This comment was resolved. Reopen it to send your ${what}.` : undefined;
  return (
    <div className="mt-2">
      <WordsBox
        ref={ref}
        label={answers === true ? 'Write your answer' : 'Reply'}
        text={text}
        onChange={onChange}
        onSend={send}
        untouched={isEmpty(text, attached)}
        {...(attached && { attached })}
        sending={sending}
        lost={deleted ? `This comment was deleted, so your ${what} cannot be sent. ${COPY}` : settled}
        does={answers === true ? 'Answer' : 'Reply'}
        {...(failed !== undefined && { failed })}
      />
    </div>
  );
}

interface NewProps {
  /** What it is about, such as "Write a comment". */
  label: string;
  text: string;
  onChange: (text: string) => void;
  onSend: Does<[string]>;
  attached?: Attached;
  /** It is on its way, so nothing else can be sent. */
  sending?: boolean;
  failed?: string;
}

/** The box for a new comment. */
export function NewComment({ label, text, onChange, onSend, attached, sending = false, failed }: NewProps) {
  const send = () => (sending || isEmpty(text, attached) ? undefined : onSend(withoutEnds(text)));
  return (
    <div className="grid gap-2">
      <TextBox
        {...(attached && { attached })}
        label={label}
        value={text}
        onChange={onChange}
        onSend={send}
        does="Comment"
        sending={sending}
        {...(failed !== undefined && { failed })}
      />
    </div>
  );
}
