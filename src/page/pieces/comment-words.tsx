/** What somebody wrote, in a comment or in a reply. Whoever did can change it there, or delete it. */
import type { ComponentProps, ReactNode, Ref } from 'react';
import { Button } from './button.tsx';
import { CommentBar, hasBar, type BarProps } from './comment-bar.tsx';
import { EventLine, type EventLineProps } from './event-line.tsx';
import { Reactions } from './reactions.tsx';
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

export interface CommentWordsProps extends Pick<BarProps, 'reactions' | 'link'> {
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
  /** What somebody can answer with one click, and who has. */
  question?: ReactNode;
  /** Opens a box for a reply. Left out where nobody can reply. */
  onReply?: (() => void) | undefined;
  /** Somebody writes a reply to it now. */
  replying?: boolean;
  /** Resolves a comment, or reopens it, and why the last try failed. */
  settle?: Settling;
}

/** Resolves a comment, or reopens it, and why the last try failed. */
export interface Settling {
  resolved: boolean;
  onPress: () => void;
  failed: string | undefined;
}

export function CommentWords({
  kind,
  who = 'Comment',
  did,
  text,
  files,
  line,
  deleted = false,
  question,
  own,
  replying = false,
  ...does
}: CommentWordsProps) {
  const isOpen = own?.text !== undefined;
  // What had the focus goes once it is deleted, or later with the box that was still open
  const around = useRefocus<HTMLDivElement>(deleted && !isOpen && !replying);
  const more = useRefocus<HTMLSpanElement>(isOpen);
  const isGone = deleted && did === undefined;
  const { press, enter } = useEntered();
  const onEdit = () => {
    press();
    own?.onChange(own.says);
  };
  const can = { ...does, kind, ...(own && { own: { onEdit, onDelete: own.onDelete } }) };
  const isReady = !deleted && !isOpen && hasBar(can);
  return (
    <div className={kind === 'reply' ? 'beside-line mt-2' : ''}>
      <div ref={around} tabIndex={-1} className={isReady ? 'has-bar' : ''}>
        {isReady && <CommentBar ref={more} {...can} />}
        {isGone ? <p className="text-soft">This {kind} was deleted</p> : <Title who={who} did={did} />}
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
        {!deleted && <Under question={question} {...does} failed={isOpen ? undefined : own?.failed} />}
      </div>
    </div>
  );
}

const Title = ({ who, did }: { who: ReactNode; did: string | undefined }) => (
  <strong className="block font-3">
    {who}
    {did !== undefined && ` ${did}`}
  </strong>
);

interface UnderProps extends Pick<CommentWordsProps, 'question' | 'reactions' | 'settle'> {
  /** Why it could not be deleted. */
  failed?: string | undefined;
}

/** What others chose for it, and what of all that could not be saved. */
export const Under = ({ question, reactions, settle, failed }: UnderProps) => (
  <>
    {question !== undefined && <div className="mt-2">{question}</div>}
    {reactions && <Reactions {...reactions} />}
    {[failed, settle?.failed, reactions?.failed].map(
      (why, i) =>
        why !== undefined && (
          // oxlint-disable-next-line react/no-array-index-key -- each has its own place
          <p key={i} role="alert" className="mt-1 text-2 text-red">
            {why}
          </p>
        ),
    )}
  </>
);

interface BoxProps extends Pick<ComponentProps<typeof TextBox>, 'label' | 'sending' | 'failed'> {
  ref: Ref<HTMLTextAreaElement>;
  text: string;
  /** Without anything it closes the box. */
  onChange: (text?: string) => void;
  onSend: () => void;
  /** Nothing would be lost without the box, so Escape closes it. */
  untouched: boolean;
  /** Why nothing can be sent from it any more. Only its words are left then. */
  lost: string | undefined;
  /** What sends it. */
  children: ReactNode;
}

/** What to do with the words when what they are about is deleted. */
export const COPY = 'Copy your text if you want to keep it.';

/** Where somebody answers what was said, or changes it. It keeps what they wrote also when that is deleted meanwhile. */
export function WordsBox({ ref, text, onChange, untouched, lost, failed, children, ...box }: BoxProps) {
  const why = lost ?? failed;
  return (
    <div className="grid gap-2">
      <TextBox
        ref={ref}
        value={text}
        onChange={onChange}
        onEscape={untouched ? () => onChange() : undefined}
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
        untouched={text === says}
        sending={sending}
        lost={deleted ? `This ${kind} was deleted, so your changes cannot be saved. ${COPY}` : undefined}
        {...(failed !== undefined && { failed })}
      >
        <Button onClick={save}>Save</Button>
      </WordsBox>
    </div>
  );
}
