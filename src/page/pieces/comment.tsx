/** What somebody wrote, with the replies under it, the same in Activity and beside its file. */
import type { ReactNode, Ref } from 'react';
import { Button } from './button.tsx';
import { CommentWords, Does, WordsBox, type CommentWordsProps } from './comment-words.tsx';
import { useEntered } from './refocus.ts';
import { TextBox } from './text-box.tsx';

/** What somebody answers with. */
export type Answer = 'reply' | 'resolve' | 'reopen';

interface AnswerProps {
  resolved: boolean;
  /** What is written so far. None while nobody answers. It stays when the comment is deleted, and can't be sent then. */
  text: string | undefined;
  onChange: (text?: string) => void;
  onSend: (how: Answer, text: string) => void;
  /** The last one is on its way, so nothing else can be sent. */
  sending?: boolean;
  /** Why the last one could not be sent. */
  failed?: string;
}

interface Props extends Omit<CommentWordsProps, 'kind' | 'reply'> {
  /** The words of each reply. One with reply buttons has the usual Reply beside them, which it gets here. */
  children?: ReactNode | ((reply: CommentWordsProps['reply']) => ReactNode);
  /** Left out where nobody can answer. */
  answer?: AnswerProps;
}

export function Comment({ children, answer, ...words }: Props) {
  const { reply, box } = useBox(answer, words.deleted);
  return (
    <div className="wrap-anywhere">
      <CommentWords {...words} kind="comment" {...(reply && { reply })} />
      {typeof children === 'function' ? children(reply) : children}
      {box}
    </div>
  );
}

/** The usual Reply, and the box that it opens. */
function useBox(answer: AnswerProps | undefined, deleted = false) {
  const { press, enter } = useEntered();
  const isOpen = answer?.text !== undefined;
  const onStart = () => {
    press();
    answer?.onChange('');
  };
  return {
    reply: answer && { isOpen, onStart },
    box: answer && isOpen && <Answering ref={enter} {...answer} text={answer.text ?? ''} deleted={deleted} />,
  };
}

interface UnderProps extends Pick<CommentWordsProps, 'buttons'> {
  answer: AnswerProps;
  /** What it stands under was deleted, so only a box that is open is left. */
  gone?: boolean;
  /** The whole comment was, so nothing can be sent. */
  deleted?: boolean;
}

/** Only what answers it, where the words are drawn by something else, as in the activity of several records. */
export function AnswerUnder({ buttons, answer, gone = false, deleted = false }: UnderProps) {
  const { reply, box } = useBox(answer, deleted);
  return (
    <>
      {!gone && !deleted && reply && <Does kind="comment" buttons={buttons} reply={reply} />}
      {box}
    </>
  );
}

interface AnsweringProps extends AnswerProps {
  ref: Ref<HTMLTextAreaElement>;
  text: string;
  deleted: boolean;
}

/** Under the last reply, where the new one will stand. */
function Answering({ resolved, text, onSend, sending = false, deleted, ...box }: AnsweringProps) {
  const send = (how: Answer) => {
    if (!sending && (how !== 'reply' || text.trim() !== '')) onSend(how, text.trim());
  };
  const settle = resolved ? 'reopen' : 'resolve';
  return (
    <div className="mt-2">
      <WordsBox
        {...box}
        label="Reply"
        text={text}
        onSend={() => send('reply')}
        sending={sending}
        lost={deleted ? 'This comment was deleted, so your reply cannot be sent.' : undefined}
      >
        <Button onClick={() => send('reply')}>Reply</Button>
        <Button onClick={() => send(settle)}>{resolved ? 'Reopen' : 'Resolve'}</Button>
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
