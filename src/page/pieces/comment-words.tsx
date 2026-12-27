/** What somebody wrote, in a comment or in a reply. Whoever did can change it there, or delete it. */
import { useId, type ComponentProps, type ReactNode, type Ref } from 'react';
import { Button } from './button.tsx';
import { EventLine, type EventLineProps } from './event-line.tsx';
import { Panel, useOpen } from './panel.tsx';
import { useEntered, useRefocus } from './refocus.ts';
import { TextBox } from './text-box.tsx';

type Kind = 'comment' | 'reply';

interface Own {
  /** What it says now. */
  says: string;
  /** What it is being changed to. None while nobody does. */
  text: string | undefined;
  onChange: (text?: string) => void;
  onSave: (text: string) => void;
  onDelete: () => void;
  /** It is on its way, so nothing else can be sent. */
  sending?: boolean;
  /** Why it could not be sent. */
  failed?: string;
}

export interface CommentWordsProps {
  kind: Kind;
  /** The name of who wrote it. Left out when nobody knows. */
  who?: ReactNode;
  /** What else it did, such as resolve the comment. */
  did?: string;
  text?: ReactNode;
  files?: ReactNode;
  line: EventLineProps;
  /** One sentence stands in its place, unless it did something, which stays. */
  deleted?: boolean;
  /** Left out for what somebody else wrote. */
  own?: Own;
  /** The replies it offers, while it waits for one. */
  buttons?: ReactNode;
  /** Whether somebody answers it now, and what starts that, which is left out once it is resolved. Left out where nobody can. */
  reply?: { isOpen: boolean; onStart?: () => void };
  /** Resolves a comment, or reopens it, and why the last try failed. */
  settle?: { resolved: boolean; onPress: () => void; failed: string | undefined };
}

export function CommentWords({
  kind,
  who = 'Comment',
  did,
  text,
  files,
  line,
  deleted = false,
  ...does
}: CommentWordsProps) {
  const { own, buttons, reply } = does;
  const isOpen = own?.text !== undefined;
  // What had the focus goes once it is deleted, or later with the box that was still open, and once somebody has answered
  const isOver = deleted && !isOpen && reply?.isOpen !== true;
  const around = useRefocus<HTMLDivElement>(isOver ? 'deleted' : `offers ${buttons !== undefined}`);
  const isGone = deleted && did === undefined;
  const { press, enter } = useEntered();
  const edit = () => {
    press();
    own?.onChange(own.says);
  };
  return (
    <div ref={around} tabIndex={-1} className={kind === 'reply' ? 'beside-line mt-2' : ''}>
      {isGone ? (
        <p className="text-soft">This {kind} was deleted</p>
      ) : (
        <strong className="block font-3">
          {who}
          {did !== undefined && ` ${did}`}
        </strong>
      )}
      {own && isOpen ? (
        <Editing ref={enter} kind={kind} {...own} text={own.text ?? ''} deleted={deleted} />
      ) : (
        text !== undefined && <div className="mt-1">{text}</div>
      )}
      {files !== undefined && <div className="mt-2">{files}</div>}
      {!isGone && !isOpen && (
        <div className="mt-1 text-2">
          <EventLine {...line} />
        </div>
      )}
      {!deleted && <Does kind={kind} onEdit={edit} {...does} />}
    </div>
  );
}

interface DoesProps extends Pick<CommentWordsProps, 'kind' | 'own' | 'buttons' | 'reply' | 'settle'> {
  onEdit?: () => void;
}

/** All that can be done with it, in one row. While somebody writes, only what ends that can be pressed, and Resolve beside a reply. */
export function Does({ kind, own, buttons, reply, settle, onEdit }: DoesProps) {
  // Whichever was pressed is gone then
  const around = useRefocus<HTMLDivElement>(buttons !== undefined);
  const isEditing = own?.text !== undefined;
  const isThere = !isEditing && reply?.isOpen !== true;
  if (!own && !reply?.onStart && !settle && buttons === undefined) return null;
  const room = buttons === undefined ? '' : 'mt-2';
  const isShown = isThere || (settle !== undefined && !isEditing);
  return (
    <div ref={around} className={isShown ? `flex flex-wrap items-center gap-x-3 gap-y-2 ${room}` : 'hidden'}>
      {buttons !== undefined && <div className={isThere ? 'contents' : 'hidden'}>{buttons}</div>}
      {reply?.onStart && <Opener name="Reply" isOpen={reply.isOpen} isThere={isThere} onClick={reply.onStart} />}
      {settle && <Settle {...settle} isKept={!reply?.onStart && reply?.isOpen === true} />}
      {own && onEdit && <Opener name="Edit" isOpen={isEditing} isThere={isThere} onClick={onEdit} />}
      {own && isThere && <Delete kind={kind} own={own} />}
      {settle?.failed !== undefined && (
        <p role="alert" className="w-full text-red">
          {settle.failed}
        </p>
      )}
    </div>
  );
}

interface SettleProps extends NonNullable<CommentWordsProps['settle']> {
  /** A reply that can't be sent now is still there. */
  isKept: boolean;
}

/** One stands in the place of the other, and takes the focus from it. It also has it after the box of such a reply. */
function Settle({ resolved, onPress, isKept }: SettleProps) {
  const name = resolved ? 'Reopen' : 'Resolve';
  return (
    <span ref={useRefocus<HTMLSpanElement>(`${resolved} ${isKept}`)}>
      <Button key={name} look="link" onClick={onPress}>
        {name}
      </Button>
    </span>
  );
}

interface ReplyButtonsProps {
  /** What each says, and what it replies. */
  texts: readonly string[];
  onPress: (text: string) => void;
  /** Why the last one could not be sent. */
  failed?: string | undefined;
}

/** One click on any of them replies with its words. */
export const ReplyButtons = ({ texts, onPress, failed }: ReplyButtonsProps) => (
  <div className="flex max-w-full flex-wrap gap-2">
    {texts.map((text) => (
      <Button key={text} onClick={() => onPress(text)}>
        {text}
      </Button>
    ))}
    {failed !== undefined && (
      <p role="alert" className="w-full text-red">
        {failed}
      </p>
    )}
  </div>
);

interface OpenerProps {
  name: string;
  /** What it opened is still there. */
  isOpen: boolean;
  isThere: boolean;
  onClick: () => void;
}

/** Opens a box to write in, and has the focus again once that is closed. */
function Opener({ name, isOpen, isThere, onClick }: OpenerProps) {
  const around = useRefocus<HTMLSpanElement>(isOpen);
  return (
    <span ref={around} hidden={!isThere}>
      {isThere && (
        <Button look="link" onClick={onClick}>
          {name}
        </Button>
      )}
    </span>
  );
}

/** Nothing brings it back on the page, so it asks first. */
function Delete({ kind, own: { onDelete, sending = false, failed } }: { kind: Kind; own: Own }) {
  const id = useId();
  const panel = useOpen();
  return (
    <>
      <Button look="link" opens={{ id, kind: 'dialog', open: panel.open }}>
        Delete
      </Button>
      <Panel id={id} label={`Delete ${kind}`} kind="dialog" {...panel}>
        <div className="grid justify-items-start gap-2 p-2 whitespace-normal">
          <p>Delete this {kind}?</p>
          {failed !== undefined && (
            <p role="alert" className="text-red">
              {failed}
            </p>
          )}
          <Button onClick={() => !sending && onDelete()}>Delete</Button>
        </div>
      </Panel>
    </>
  );
}

interface BoxProps extends Pick<ComponentProps<typeof TextBox>, 'label' | 'sending' | 'failed'> {
  ref: Ref<HTMLTextAreaElement>;
  text: string;
  /** Without anything it closes the box. */
  onChange: (text?: string) => void;
  onSend: () => void;
  /** Why nothing can be sent from it any more. Only its words are left then. */
  lost: string | undefined;
  /** What sends it. */
  children: ReactNode;
}

/** What to do with the words when what they are about is deleted. */
export const COPY = 'Copy your text if you want to keep it.';

/** Where somebody answers what was said, or changes it. It keeps what they wrote also when that is deleted meanwhile. */
export function WordsBox({ ref, text, onChange, lost, failed, children, ...box }: BoxProps) {
  const why = lost ?? failed;
  return (
    <div className="grid gap-2">
      <TextBox
        ref={ref}
        value={text}
        onChange={onChange}
        {...box}
        locked={lost !== undefined}
        {...(why !== undefined && { failed: why })}
      />
      <div className="flex flex-wrap items-center gap-2">
        {lost === undefined && children}
        <Button look="plain" onClick={() => onChange()}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

interface EditingProps extends Own {
  ref: Ref<HTMLTextAreaElement>;
  kind: Kind;
  text: string;
  deleted: boolean;
}

/** In the place of the words. Saved as they were, nothing has changed. */
function Editing({ ref, kind, says, text, onChange, onSave, sending = false, failed, deleted }: EditingProps) {
  const words = text.trim();
  const save = () => {
    if (sending || words === '') return;
    if (words === says) onChange();
    else onSave(words);
  };
  return (
    <div className="mt-1">
      <WordsBox
        ref={ref}
        label={`Edit ${kind}`}
        text={text}
        onChange={onChange}
        onSend={save}
        sending={sending}
        lost={deleted ? `This ${kind} was deleted, so your changes cannot be saved. ${COPY}` : undefined}
        {...(failed !== undefined && { failed })}
      >
        <Button onClick={save}>Save</Button>
      </WordsBox>
    </div>
  );
}
