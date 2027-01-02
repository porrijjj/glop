/** What opens a side bar beside a file. */
import { lower } from '#calls/shapes/lower.ts';
import { Button } from '#page/pieces/button.tsx';
import type { IconName } from '#page/pieces/icons.ts';
import { useRefocus } from '#page/pieces/refocus.ts';
import type { Kept } from './kept.ts';
import { isOpen, type Talk } from './talk.ts';

/** It says how many are open. */
export function CommentsButton({ talk: { comments }, kept }: { talk: Talk } & Pick<SideButtonProps, 'kept'>) {
  const count = comments.filter(isOpen).length;
  return (
    <SideButton
      opens="comments"
      name="Comments"
      says={count === 0 ? 'Comments' : `Comments, ${count} open`}
      icon="comment"
      kept={kept}
      {...(count > 0 && { count })}
    />
  );
}

interface SideButtonProps {
  opens: string;
  /** What it opens is called. */
  name: string;
  /** What it says while that is closed. */
  says: string;
  icon: IconName;
  kept: Pick<Kept, 'side' | 'turnTo'>;
  /** How many there are, which `says` says too. */
  count?: number;
}

/** Opens a side bar, and closes it again. */
export function SideButton({ opens, name, says, icon, kept: { side, turnTo }, count }: SideButtonProps) {
  const isOn = side === opens;
  const label = isOn ? `Close ${lower(name)}` : says;
  const around = useRefocus<HTMLSpanElement>(isOn);
  return (
    <span ref={around} className="flex">
      <Button look="plain" icon={icon} label={label} on={isOn} onClick={() => turnTo(isOn ? undefined : opens)}>
        {count !== undefined && (
          <>
            <span aria-hidden>{count}</span>
            <span className="sr-only">{label}</span>
          </>
        )}
      </Button>
    </span>
  );
}
