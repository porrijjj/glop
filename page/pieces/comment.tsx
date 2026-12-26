/** What somebody wrote, with the replies under it, the same in Activity and beside its file. */
import type { ReactNode, Ref } from 'react';
import { Button } from './button.tsx';
import { CommentWords, type CommentWordsProps } from './comment-words.tsx';
import { useEntered } from './refocus.ts';
import { TextBox } from './text-box.tsx';

/** What somebody answers with. */
export type Answer = 'reply' | 'resolve' | 'reopen';

interface AnswerProps {
  resolved: boolean;
  /** What is written so far. None while nobody answers. */
  text: string | undefined;
  onChange: (text?: string) => void;
  onSend: (how: Answer, text: string) => void;
  /** The last one is on its way, so nothing else can be sent. */
  sending?: boolean;
  /** Why the last one could not be sent. */
  failed?: string;
}

interface Props extends Omit<CommentWordsProps, 'kind' | 'reply'> {
  /** The words of each reply. */
  children?: ReactNode;
  /** Left out where nobody can answer. */
  answer?: AnswerProps;
}

export function Comment({ children, answer, ...words }: Props) {
  const { press, enter } = useEntered();
  const isOpen = answer?.text !== undefined;
  const start = () => {
    press();
    answer?.onChange('');
  };
  return (
    <div className="wrap-anywhere">
      <CommentWords {...words} kind="comment" {...(answer && { reply: { isOpen, onStart: start } })} />
      {children}
      {answer && isOpen && <Answering ref={enter} {...answer} text={answer.text ?? ''} />}
    </div>
  );
}

interface AnsweringProps extends AnswerProps {
  ref: Ref<HTMLTextAreaElement>;
  text: string;
}

/** Under the last reply, where the new one will stand. */
function Answering({ ref, resolved, text, onChange, onSend, sending = false, failed }: AnsweringProps) {
  const send = (how: Answer) => {
    if (!sending && (how !== 'reply' || text.trim() !== '')) onSend(how, text.trim());
  };
  const settle = resolved ? 'reopen' : 'resolve';
  return (
    <div className="mt-2 grid gap-2">
      <TextBox
        ref={ref}
        label="Reply"
        value={text}
        onChange={onChange}
        onSend={() => send('reply')}
        sending={sending}
        {...(failed !== undefined && { failed })}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => send('reply')}>Reply</Button>
        <Button onClick={() => send(settle)}>{resolved ? 'Reopen' : 'Resolve'}</Button>
        <Button look="plain" onClick={() => onChange()}>
          Cancel
        </Button>
      </div>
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
