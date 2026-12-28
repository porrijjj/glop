/** The box for a new comment on a file, and the button to point at a spot in it. */
import { Suspense, use, useEffect, useRef } from 'react';
import type { FileTypeId } from '#calls/shapes/ids.ts';
import { Button } from '#page/pieces/button.tsx';
import { isEmpty, withoutEnds } from '#page/pieces/ends.ts';
import { Joined } from '#page/pieces/joined.tsx';
import { TextBox, type TextBoxHandle } from '#page/pieces/text-box.tsx';
import type { Aim } from './aim.ts';
import { saySpot } from './spot-words.ts';
import { DRAFT, type Talk } from './talk.ts';
import { useLookOf } from './types.ts';

interface Props {
  type: FileTypeId | null;
  talk: Talk;
  aim: Aim;
  clips: readonly string[];
}

export function NewComment({ type, talk, aim, clips }: Props) {
  const { text, write, spot, hold, add, attached, sending, failed } = talk;
  const box = useRef<TextBoxHandle>(null);
  const isHeld = aim.chosen === DRAFT;
  useEffect(() => {
    if (isHeld) box.current?.focus();
  }, [isHeld]);
  const send = () => {
    const words = withoutEnds(text);
    if (!isEmpty(words, attached)) void add?.(words, spot);
  };
  const letGo = () => {
    hold();
    box.current?.focus(); // since the button goes
  };
  return (
    <div className="grid gap-2">
      <TextBox
        ref={box}
        label={spot ? 'Comment on this spot' : 'Add a comment'}
        value={text}
        onChange={write}
        does="Comment"
        onSend={send}
        {...(attached && { attached })}
        sending={sending}
        {...(failed !== undefined && { failed })}
      >
        {type !== null && (
          <Suspense>
            <PointAt type={type} held={saySpot(spot, clips)} letGo={letGo} aim={aim} />
          </Suspense>
        )}
      </TextBox>
    </div>
  );
}

interface PointProps extends Pick<Props, 'aim'> {
  type: FileTypeId;
  /** The spot it has, in words. */
  held: string | undefined;
  letGo: () => void;
}

/** Once there is a spot it says which, joined with an X that lets go of it. */
function PointAt({ type, held, letGo, aim: { pointing, turn } }: PointProps) {
  if (use(useLookOf()(type))?.hint === undefined) return null;
  const label = pointing ? 'Cancel (Esc)' : held === undefined ? 'Mark a spot' : 'Change spot';
  if (held === undefined) return <Button icon="target" label={label} on={pointing} onClick={turn} />;
  return (
    <Joined>
      <Button icon="target" label={label} on={pointing} onClick={turn}>
        <span className="cut-short">{held}</span>
      </Button>
      <Button icon="close" label="Clear spot" onClick={letGo} />
    </Joined>
  );
}
