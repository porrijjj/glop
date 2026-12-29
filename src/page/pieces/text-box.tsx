/** The one box for whatever somebody writes: a comment, a reply or an answer. */
import { useImperativeHandle, useRef, useState, type ReactNode, type Ref } from 'react';
import { AttachedFiles, useDropping, type Attached } from './attached.tsx';
import { isEmpty } from './ends.ts';
import { Button } from './button.tsx';
import type { Now } from './editor/open.ts';
import { useInUse } from './in-use.ts';
import { useMoment } from './skeleton.tsx';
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
  /** The files that go along. Left out where none can. */
  attached?: Attached;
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

const NONE: Attached['files'] = [];
const isSame = (one: Now | undefined, other: Now) => JSON.stringify(one) === JSON.stringify(other);

/** The files of a box, which stay as they are while it is on its way or locked. */
function useFiles(attached: Attached | undefined, { isOff, focus }: { isOff: boolean; focus: () => void }) {
  const add = (files: readonly File[]) => {
    if (isOff) return;
    attached?.onAdd(files);
    focus();
  };
  const remove = (id: string) => {
    if (isOff) return;
    attached?.onRemove(id);
    focus(); // since the button goes
  };
  const dropping = useDropping(attached && add);
  return { ...dropping, onAdd: attached && add, onRemove: remove };
}

/** It grows with what you write. Shift with Enter starts a new line, or whatever comes next in a list. */
export function TextBox({ does, onSend, onCancel, onEscape, attached, children, failed, ref, ...words }: Props) {
  const { sending = false, locked = false, label, value, onChange } = words;
  const { place, inUse } = useInUse<HTMLDivElement>();
  const writing = useRef<Writing>(null);
  const link = useRef<HTMLSpanElement>(null);
  const [now, setNow] = useState<Now>();
  const isOff = sending || locked;
  const isSlow = useMoment(sending);
  const focus = () => writing.current?.focus();
  useImperativeHandle(ref, () => ({ focus }), []);
  const { takes, isOver, onAdd, onRemove } = useFiles(attached, { isOff, focus });
  const isOpen = inUse || !isEmpty(value, attached) || value !== '' || onCancel !== undefined;
  const send = () => {
    if (!isOff) onSend();
  };
  return (
    <>
      <div
        {...takes}
        ref={place}
        data-over={isOver || undefined}
        aria-busy={sending}
        className={`writing-box w-full rounded-2 border border-line bg-raised ${isSlow ? 'pale' : ''}`}
      >
        {isOpen && !locked && <TextTools {...{ now, writing, link, onAdd }} />}
        <WordsField
          {...{ label, value, onChange, onEscape }}
          ref={writing}
          locked={isOff}
          onSend={send}
          onLink={() => link.current?.querySelector('button')?.click()}
          onNow={(next) => setNow((known) => (isSame(known, next) ? known : next))}
        />
        {(isOpen || children !== undefined) && (
          <Foot files={attached?.files ?? NONE} {...{ onRemove, locked, onCancel }} beside={children}>
            {isOpen && !locked && <Send {...{ does, isSlow }} onSend={send} />}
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

/** While what is in the box is on its way for long, this is as quiet as its words. */
const Send = ({ does, isSlow, onSend }: Pick<Props, 'does' | 'onSend'> & { isSlow: boolean }) => (
  <span className={isSlow ? 'opacity-off' : ''}>
    <Button look="main" onClick={onSend}>
      {does}
    </Button>
  </span>
);

interface FootProps extends Pick<Props, 'onCancel' | 'children'> {
  files: Attached['files'];
  onRemove: Attached['onRemove'];
  locked: boolean;
  beside: ReactNode;
}

/** What stands beside Comment leaves too little room for files, so they are above it then. */
const Foot = ({ files, onRemove, locked, beside, onCancel, children }: FootProps) => (
  <div className="flex flex-wrap items-end gap-2 px-2 pb-2">
    {files.length > 0 && (
      <span className={beside === undefined ? 'min-w-0 flex-1' : 'w-full'}>
        <AttachedFiles {...{ files, onRemove, locked }} />
      </span>
    )}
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
