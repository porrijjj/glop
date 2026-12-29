/** The emoji on a comment or a reply, and all there are to choose from. */
import type { Reaction } from '#calls/shapes/activity.ts';
import type { CommentId, RecordId } from '#calls/shapes/ids.ts';
import { useReacting } from '#page/data/comments.ts';
import { useEmoji, useEveryEmoji } from '#page/data/emoji.ts';
import { useProject } from '#page/data/project.ts';
import type { BarProps } from '#page/pieces/comment-bar.tsx';
import { EmojiPicker } from '#page/pieces/emoji-picker.tsx';
import type { DrawPicker } from '#page/pieces/emoji.tsx';
import { nameOf, type Shown } from './facts.tsx';

function Picker({ onPick }: { onPick: (emoji: string) => void }) {
  const { groups, failed } = useEveryEmoji();
  const { atHand, change } = useEmoji();
  return (
    <EmojiPicker
      groups={groups}
      failed={failed}
      often={atHand?.often ?? []}
      tone={atHand?.tone ?? null}
      onTone={(tone) => void change({ tone })}
      onPick={onPick}
    />
  );
}

export const drawPicker: DrawPicker = (onPick) => <Picker onPick={onPick} />;

function InText({ onPick }: { onPick: (emoji: string) => void }) {
  const { change } = useEmoji();
  return (
    <Picker
      onPick={(emoji) => {
        void change({ used: emoji });
        onPick(emoji);
      }}
    />
  );
}

/** For what somebody writes, where one that they choose is used at once. */
export const drawInText: DrawPicker = (onPick) => <InText onPick={onPick} />;

/** What the pieces for it get. */
export function useReactions(
  shown: Shown,
  record: RecordId,
  id: CommentId,
  reactions: readonly Reaction[] = [],
): NonNullable<BarProps['reactions']> {
  const { you } = useProject();
  const { atHand, change } = useEmoji();
  const { press, failed } = useReacting(record, id);
  const isYours = ({ by }: Reaction) => by.some((user) => String(user) === you.id);
  return {
    all: reactions.map((one) => ({
      emoji: one.emoji,
      by: one.by.map((user) => nameOf(shown, String(user))),
      on: isYours(one),
    })),
    quick: atHand?.quick ?? [],
    onPress: (emoji) => {
      const isThere = reactions.some((one) => one.emoji === emoji && isYours(one));
      if (!isThere) void change({ used: emoji });
      return press(emoji, isThere);
    },
    picker: drawPicker,
    failed,
  };
}
