/** What somebody wrote, with the replies under it, the same in Activity and beside its file. */
import { useRef, type ReactNode } from 'react';
import { Button } from './button.tsx';
import { EventLine, type EventLineProps } from './event-line.tsx';
import { useRefocus } from './refocus.ts';
import { TextBox } from './text-box.tsx';

interface Said {
  /** The name of who wrote it. Left out when nobody knows. */
  who?: ReactNode;
  /** The words. */
  text?: ReactNode;
  files?: ReactNode;
  line: EventLineProps;
}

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

interface Props extends Said {
  replies: readonly (Said & { id: string; resolved?: boolean })[];
  /** Left out where nobody can answer. */
  answer?: AnswerProps;
}

export const Comment = ({ replies, answer, ...said }: Props) => (
  <div className="wrap-anywhere">
    <Words {...said} />
    {replies.map(({ id, resolved, ...reply }) => (
      <div key={id} className="beside-line mt-2">
        <Words {...reply} {...(resolved !== undefined && { does: resolved ? 'resolved this' : 'reopened this' })} />
      </div>
    ))}
    {answer && <Answering {...answer} />}
  </div>
);

const Words = ({ who = 'Comment', does, text, files, line }: Said & { does?: string }) => (
  <>
    <strong className="block font-3">
      {who}
      {does !== undefined && ` ${does}`}
    </strong>
    {text !== undefined && <div className="mt-1">{text}</div>}
    {files !== undefined && <div className="mt-2">{files}</div>}
    <div className="mt-1 text-2">
      <EventLine {...line} />
    </div>
  </>
);

/** Its button has the focus again once nobody answers any more. */
function Answering(answer: AnswerProps) {
  const { text } = answer;
  const around = useRefocus<HTMLDivElement>(text !== undefined);
  return (
    <div ref={around}>
      <Answered {...answer} />
    </div>
  );
}

function Answered({ resolved, text, onChange, onSend, sending = false, failed }: AnswerProps) {
  const pressed = useRef(false);
  if (text === undefined) {
    const start = () => {
      pressed.current = true;
      onChange('');
    };
    return (
      <Button look="link" onClick={start}>
        Reply
      </Button>
    );
  }
  const send = (how: Answer) => {
    if (!sending && (how !== 'reply' || text.trim() !== '')) onSend(how, text.trim());
  };
  const settle = resolved ? 'reopen' : 'resolve';
  // Only when you opened it here, and not when the page comes back with what you had written
  const focus = (box: HTMLTextAreaElement | null) => {
    if (box && pressed.current) box.focus();
    pressed.current = false;
  };
  return (
    <div className="mt-2 grid gap-2">
      <TextBox
        ref={focus}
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
