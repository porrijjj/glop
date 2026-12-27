/** What somebody wrote, with the replies under it, the same in Activity and beside its file. */
import type { ReactNode, Ref } from 'react';
import { Button } from './button.tsx';
import { CommentWords, COPY, Does, WordsBox, type CommentWordsProps } from './comment-words.tsx';
import { useEntered } from './refocus.ts';
import { TextBox } from './text-box.tsx';

interface Writes {
  /** Then nobody can reply until somebody reopens it. */
  resolved: boolean;
  /** What is written so far. None while nobody replies. It stays when the comment is resolved or deleted, and can't be sent then. */
  text: string | undefined;
  onChange: (text?: string) => void;
  /** Opens the box. */
  onStart: () => void;
  onSend: (text: string) => void;
  /** The last one is on its way, so nothing else can be sent. */
  sending?: boolean;
  /** Why the last one could not be sent. */
  failed?: string;
  /** Resolves the comment, or reopens it. Left out where only a reply to it stands. */
  settle?: Omit<NonNullable<CommentWordsProps['settle']>, 'resolved'>;
}

/** Something in which the box can be opened too. It gets what says so right before, or the box wouldn't have the focus. */
type Opens = ReactNode | ((opening: () => void) => ReactNode);
const drawn = (one: Opens, opening: () => void) => (typeof one === 'function' ? one(opening) : one);

interface Props extends Omit<CommentWordsProps, 'kind' | 'reply' | 'settle' | 'question'> {
  question?: Opens;
  /** The words of each reply. */
  children?: Opens;
  /** Left out where nobody can reply. */
  writes?: Writes;
}

export function Comment({ children, question, writes, ...words }: Props) {
  const { reply, settle, box, opening } = useBox(writes, words.deleted);
  return (
    <div className="wrap-anywhere">
      <CommentWords
        {...words}
        kind="comment"
        question={drawn(question, opening)}
        {...(reply && { reply })}
        {...(settle && { settle })}
      />
      {drawn(children, opening)}
      {box}
    </div>
  );
}

/** The usual Reply and Resolve, and the box that Reply opens. */
function useBox(writes: Writes | undefined, deleted = false) {
  const { press, enter } = useEntered();
  const isOpen = writes?.text !== undefined;
  const onStart = () => {
    press();
    writes?.onStart();
  };
  return {
    opening: press,
    reply: writes && { isOpen, ...(!writes.resolved && { onStart }) },
    settle: writes?.settle && { ...writes.settle, resolved: writes.resolved },
    box: writes && isOpen && <Replying ref={enter} {...writes} text={writes.text ?? ''} deleted={deleted} />,
  };
}

interface UnderProps {
  question?: Opens;
  writes: Writes;
  /** What it stands under was deleted, so only a box that is open is left. */
  gone?: boolean;
  /** The whole comment was, so nothing can be sent. */
  deleted?: boolean;
}

/** Only what answers it, where the words are drawn by something else, as in the activity of several records. */
export function ReplyUnder({ question, writes, gone = false, deleted = false }: UnderProps) {
  const { reply, settle, box, opening } = useBox(writes, deleted);
  return (
    <>
      {!gone && question !== undefined && <div className="mt-2">{drawn(question, opening)}</div>}
      {!gone && !deleted && reply && <Does kind="comment" reply={reply} {...(settle && { settle })} />}
      {box}
    </>
  );
}

interface ReplyingProps extends Writes {
  ref: Ref<HTMLTextAreaElement>;
  text: string;
  deleted: boolean;
}

/** Under the last reply, where the new one will stand. */
function Replying({ ref, resolved, text, onChange, onSend, sending = false, failed, deleted }: ReplyingProps) {
  const send = () => {
    if (!sending && text.trim() !== '') onSend(text.trim());
  };
  const settled = resolved ? 'This comment was resolved, so your reply cannot be sent. Reopen it to reply.' : undefined;
  return (
    <div className="mt-2">
      <WordsBox
        ref={ref}
        label="Reply"
        text={text}
        onChange={onChange}
        onSend={send}
        sending={sending}
        lost={deleted ? `This comment was deleted, so your reply cannot be sent. ${COPY}` : settled}
        {...(failed !== undefined && { failed })}
      >
        <Button onClick={send}>Reply</Button>
      </WordsBox>
    </div>
  );
}

interface NewProps {
  /** What it is about, such as "Write a comment". */
  label: string;
  text: string;
  onChange: (text: string) => void;
  onSend: (text: string) => void;
  /** It is on its way, so nothing else can be sent. */
  sending?: boolean;
  failed?: string;
}

/** The box for a new comment. */
export function NewComment({ label, text, onChange, onSend, sending = false, failed }: NewProps) {
  const send = () => {
    if (!sending && text.trim() !== '') onSend(text.trim());
  };
  return (
    <div className="grid justify-items-start gap-2">
      <TextBox
        label={label}
        value={text}
        onChange={onChange}
        onSend={send}
        sending={sending}
        {...(failed !== undefined && { failed })}
      />
      <Button onClick={send}>Add comment</Button>
    </div>
  );
}
