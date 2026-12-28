/** The one box for whatever somebody writes: a comment, a reply or an answer. */
import { useImperativeHandle, useRef, useState, type ReactNode, type Ref } from 'react';
import { Button } from './button.tsx';
import type { Now } from './editor/open.ts';
import { useInUse } from './in-use.ts';
import { TextTools } from './text-tools.tsx';
import { WordsField, type Writing } from './words-field.tsx';

/** What gives it the focus, behind its words or where the cursor was. */
export type TextBoxHandle = Pick<Writing, 'focus'>;

interface Props {
  /** What it is for, which stands in it while it is empty. */
  label: string;
  /** Markdown. */
  value: string;
  onChange: (value: string) => void;
  /** What the button says that sends it, as Enter does. */
  does: string;
  onSend: () => void;
  /** What Escape does in it. Left out where that belongs to what the box is in. */
  onEscape?: (() => void) | undefined;
  /** For one that opens only to write in it. Any other shows its buttons only while somebody does. */
  onCancel?: (() => void) | undefined;
  /** What else belongs to it, such as where in a file it is. */
  children?: ReactNode;
  /** It is on its way, so nothing in it can change. */
  sending?: boolean;
  /** Nothing in it can be sent any more. Its words can still be copied. */
  locked?: boolean;
  /** Why it could not be sent. */
  failed?: string;
  ref?: Ref<TextBoxHandle>;
}

const isSame = (one: Now | undefined, other: Now) => JSON.stringify(one) === JSON.stringify(other);

/** It grows with what you write. Shift with Enter starts a new line, or whatever comes next in a list. */
export function TextBox({ does, onSend, onCancel, onEscape, children, failed, ref, ...words }: Props) {
  const { sending = false, locked = false, label, value, onChange } = words;
  const { place, inUse } = useInUse<HTMLDivElement>();
  const writing = useRef<Writing>(null);
  const link = useRef<HTMLSpanElement>(null);
  const [now, setNow] = useState<Now>();
  useImperativeHandle(ref, () => ({ focus: () => writing.current?.focus() }), []);
  const isOpen = inUse || value !== '' || onCancel !== undefined;
  const send = () => {
    if (!sending && !locked) onSend();
  };
  return (
    <>
      <div ref={place} aria-busy={sending} className="writing-box w-full rounded-2 border border-line bg-raised">
        {isOpen && !locked && <TextTools now={now} writing={writing} link={link} />}
        <WordsField
          ref={writing}
          label={label}
          value={value}
          locked={sending || locked}
          onChange={onChange}
          onSend={send}
          onEscape={onEscape}
          onLink={() => link.current?.querySelector('button')?.click()}
          onNow={(next) => setNow((known) => (isSame(known, next) ? known : next))}
        />
        {(isOpen || children !== undefined) && (
          <Foot beside={children} onCancel={onCancel}>
            {isOpen && !locked && (
              <Button look="main" onClick={send}>
                {does}
              </Button>
            )}
          </Foot>
        )}
      </div>
      {failed !== undefined && (
        <p role="alert" className="text-2 text-red">
          {failed}
        </p>
      )}
    </>
  );
}

interface FootProps extends Pick<Props, 'onCancel' | 'children'> {
  beside: ReactNode;
}

const Foot = ({ beside, onCancel, children }: FootProps) => (
  <div className="flex items-center gap-2 px-2 pb-2">
    {beside}
    <span className="ml-auto flex flex-none gap-2">
      {onCancel && (
        <Button look="plain" onClick={onCancel}>
          Cancel
        </Button>
      )}
      {children}
    </span>
  </div>
);
