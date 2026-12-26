/** What somebody wrote, in a comment or in a reply. Whoever did can change it there, or delete it. */
import { useId, type ReactNode, type Ref } from 'react';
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

interface Props {
  kind: Kind;
  /** The name of who wrote it. Left out when nobody knows. */
  who?: ReactNode;
  /** What else it did, such as resolve the comment. */
  did?: string;
  text?: ReactNode;
  files?: ReactNode;
  line: EventLineProps;
  /** One sentence stands in its place. */
  deleted?: boolean;
  /** Left out for what somebody else wrote. */
  own?: Own;
}

export function CommentWords({ kind, who = 'Comment', did, text, files, line, deleted = false, own }: Props) {
  const isOpen = own?.text !== undefined;
  const around = useRefocus<HTMLDivElement>(deleted || isOpen);
  const { press, enter } = useEntered();
  const edit = () => {
    press();
    own?.onChange(own.says);
  };
  const does = own && [
    { id: 'edit', value: <Edit onClick={edit} />, whole: true },
    { id: 'delete', value: <Delete kind={kind} own={own} />, whole: true },
  ];
  return (
    <div ref={around} tabIndex={-1} className={kind === 'reply' ? 'beside-line mt-2' : ''}>
      {deleted ? (
        <p className="text-soft">This {kind} was deleted</p>
      ) : (
        <>
          <strong className="block font-3">
            {who}
            {did !== undefined && ` ${did}`}
          </strong>
          {own && isOpen ? (
            <Editing ref={enter} kind={kind} {...own} text={own.text ?? ''} />
          ) : (
            text !== undefined && <div className="mt-1">{text}</div>
          )}
          {files !== undefined && <div className="mt-2">{files}</div>}
          {!isOpen && (
            <div className="mt-1 text-2">
              <EventLine {...line} {...(does && { does })} />
            </div>
          )}
        </>
      )}
    </div>
  );
}

const Edit = ({ onClick }: { onClick: () => void }) => (
  <Button look="link" onClick={onClick}>
    Edit
  </Button>
);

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

interface EditingProps extends Own {
  ref: Ref<HTMLTextAreaElement>;
  kind: Kind;
  text: string;
}

/** In the place of the words. Saved as they were, nothing has changed. */
function Editing({ ref, kind, says, text, onChange, onSave, sending = false, failed }: EditingProps) {
  const words = text.trim();
  const save = () => {
    if (sending || words === '') return;
    if (words === says) onChange();
    else onSave(words);
  };
  return (
    <div className="mt-1 grid gap-2">
      <TextBox
        ref={ref}
        label={`Edit ${kind}`}
        value={text}
        onChange={onChange}
        onSend={save}
        sending={sending}
        {...(failed !== undefined && { failed })}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={save}>Save</Button>
        <Button look="plain" onClick={() => onChange()}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
