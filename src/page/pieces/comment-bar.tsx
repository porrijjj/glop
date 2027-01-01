/** What can be done with a comment or a reply, over its corner while you point at it or the keyboard is in it. */
import { useEffect, useRef, type KeyboardEvent, type Ref } from 'react';
import { Button } from './button.tsx';
import { CopyLink } from './copy-link.tsx';
import { Emoji, EmojiButton } from './emoji.tsx';
import { More } from './entry.tsx';
import type { ReactionsProps } from './reactions.tsx';

export interface BarProps {
  kind: 'comment' | 'reply';
  /** Left out where nobody can react. */
  reactions?: ReactionsProps & {
    /** Those that need only one click. */
    quick: readonly string[];
  };
  onReply?: (() => void) | undefined;
  /** Resolves a comment, or reopens it. */
  settle?: { resolved: boolean; onPress: () => void };
  /** Its record link. Left out where nobody wrote anything. */
  link?: string;
  /** Only for whoever wrote it. */
  own?: { onEdit: () => void; onDelete: () => void };
  /** Around the menu with those two. */
  ref?: Ref<HTMLSpanElement>;
}

/** Whether there is anything to do. */
export const hasBar = ({ reactions, onReply, settle, link, own }: BarProps): boolean =>
  (reactions ?? onReply ?? settle ?? link ?? own) !== undefined;

export function CommentBar({ kind, reactions, onReply, settle, link, own, ref }: BarProps) {
  const bar = useRef<HTMLDivElement>(null);
  // The keyboard comes to all of it only once, and the arrows go on from there
  useEffect(() => {
    if (bar.current) stopAt(bar.current, document.activeElement);
  });
  return (
    <div className="comment-bar-place">
      <div
        ref={bar}
        role="toolbar"
        tabIndex={-1}
        aria-label={`Actions for this ${kind}`}
        onKeyDown={walk}
        className="comment-bar flex items-center gap-1 rounded-3 border border-line bg-raised p-1 shadow-2"
      >
        {reactions && <Reacting {...reactions} />}
        {reactions && (onReply ?? settle ?? link ?? own) !== undefined && (
          <span className="my-1 self-stretch border-l border-line" />
        )}
        {onReply && <Button look="bare" icon="comment" label="Reply" onClick={onReply} />}
        {settle && (
          <Button
            look="bare"
            icon={settle.resolved ? 'reset' : 'passed'}
            label={settle.resolved ? 'Reopen' : 'Resolve'}
            onClick={settle.onPress}
          />
        )}
        {link !== undefined && <CopyLink link={link} place="bar" />}
        {own && (
          <span ref={ref} className="contents">
            <More
              look="bare"
              name={`More for this ${kind}`}
              deeds={[{ name: 'Edit', onChoose: own.onEdit }]}
              last={[
                { name: 'Delete', onChoose: own.onDelete, asks: { title: `Delete this ${kind}?`, isDangerous: true } },
              ]}
            />
          </span>
        )}
      </div>
    </div>
  );
}

const Reacting = ({ quick, all, onPress, picker }: NonNullable<BarProps['reactions']>) => (
  <>
    {quick.map((emoji) => (
      <Button
        key={emoji}
        look="bare"
        label={`React with ${emoji}`}
        on={all.some((one) => one.emoji === emoji && one.on)}
        onClick={() => onPress(emoji)}
      >
        <Emoji>{emoji}</Emoji>
      </Button>
    ))}
    <EmojiButton look="bare" icon="react" label="Add reaction" atEnd picker={picker} onPick={onPress} />
  </>
);

const buttonsIn = (bar: Element) => [
  ...bar.querySelectorAll<HTMLElement>(':scope > button, :scope > :is(span, output) > button'),
];

function stopAt(bar: Element, on: Element | null) {
  const all = buttonsIn(bar);
  const stop = all.find((one) => one === on) ?? all[0];
  for (const one of all) one.tabIndex = one === stop ? 0 : -1;
}

function walk(event: KeyboardEvent<HTMLElement>) {
  const { key, target, currentTarget: bar } = event;
  const all = buttonsIn(bar);
  const at = all.findIndex((one) => one === target);
  if (at === -1) return; // it is in something that one of them opened
  const to = {
    ArrowRight: all[(at + 1) % all.length],
    ArrowLeft: all.at(at - 1),
    Home: all[0],
    End: all.at(-1),
  }[key];
  if (!to) return;
  event.preventDefault();
  stopAt(bar, to);
  to.focus();
}
