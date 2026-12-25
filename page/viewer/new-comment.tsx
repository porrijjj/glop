/** The box for a new comment on a file, and the button to point at a spot in it. */
import { Suspense, use, useEffect, useRef, type RefObject } from 'react';
import type { FileTypeId } from '#calls/shapes/ids.ts';
import { Button } from '#page/pieces/button.tsx';
import { Joined } from '#page/pieces/joined.tsx';
import { TextBox } from '#page/pieces/text-box.tsx';
import type { Aim } from './aim.ts';
import { saySpot } from './spot-words.ts';
import { DRAFT, type Talk } from './talk.ts';
import { lookOf } from './types.ts';

interface Props {
  type: FileTypeId | null;
  talk: Talk;
  aim: Aim;
  clips: readonly string[];
  /** Somebody has just said who they are to write here. */
  starts: boolean;
}

export function NewComment({
  starts,
  type,
  talk: { text, write, spot, hold, add, sending, failed },
  aim,
  clips,
}: Props) {
  const box = useRef<HTMLTextAreaElement>(null);
  const isHeld = aim.chosen === DRAFT;
  useEffect(() => {
    if (isHeld || starts) goTo(box);
  }, [isHeld, starts]);
  const send = async () => {
    const words = text.trim();
    if (words === '' || add === undefined || !(await add(words, spot))) return;
    write('');
    hold();
  };
  const letGo = () => {
    hold();
    goTo(box); // since the button goes
  };
  return (
    <div className="grid gap-2">
      <TextBox
        ref={box}
        label={spot ? 'Comment on this spot' : 'Comment on the whole file'}
        value={text}
        onChange={write}
        onSend={() => void send()}
        sending={sending}
        {...(failed !== undefined && { failed })}
      />
      <div className="flex items-center gap-2">
        {type !== null && (
          <Suspense>
            <PointAt type={type} held={saySpot(spot, clips)} letGo={letGo} aim={aim} />
          </Suspense>
        )}
        <span className="ml-auto flex-none">
          <Button look="main" label="Add comment" onClick={() => void send()}>
            Add
          </Button>
        </span>
      </div>
    </div>
  );
}

function goTo({ current }: RefObject<HTMLElement | null>) {
  current?.focus({ preventScroll: true });
  current?.scrollIntoView({ block: 'nearest' });
}

interface PointProps extends Pick<Props, 'aim'> {
  type: FileTypeId;
  /** The spot it has, in words. */
  held: string | undefined;
  letGo: () => void;
}

/** Once there is a spot it says which, joined with an X that lets go of it. */
function PointAt({ type, held, letGo, aim: { pointing, turn } }: PointProps) {
  if (use(lookOf(type))?.hint === undefined) return null;
  const label = pointing ? 'Stop pointing (Esc)' : held === undefined ? 'Point at a spot' : 'Point at another spot';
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
