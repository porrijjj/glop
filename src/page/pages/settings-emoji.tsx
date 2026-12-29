/** The emoji that need only one click on a comment, for this computer. */
import { useEmoji, USUAL } from '#page/data/emoji.ts';
import { Button } from '#page/pieces/button.tsx';
import { Emoji, EmojiButton } from '#page/pieces/emoji.tsx';
import { drawPicker } from '#page/views/reactions.tsx';
import { Failed } from './updates.tsx';

export function QuickEmoji() {
  const { atHand, change, failed } = useEmoji();
  const quick = atHand?.quick ?? [];
  /** One that is in another place already trades with this one, so none is there twice. */
  const put = (at: number, emoji: string) => {
    const from = quick.indexOf(emoji);
    return change({ quick: quick.map((one, i) => (i === at ? emoji : i === from ? (quick[at] ?? one) : one)) });
  };
  const isUsual = quick.every((emoji, i) => emoji === USUAL[i]);
  return (
    <div className="grid justify-items-start gap-3">
      <p className="text-2 text-soft">Shown when you hover over a comment. Click one to change it.</p>
      <div className="flex flex-wrap items-center gap-2">
        {quick.map((emoji, i) => (
          <EmojiButton
            key={USUAL[i]}
            look="usual"
            label={`Change ${emoji}`}
            picker={drawPicker}
            onPick={(next) => put(i, next)}
          >
            <Emoji>{emoji}</Emoji>
          </EmojiButton>
        ))}
        {!isUsual && (
          <Button look="plain" icon="reset" onClick={() => change({ quick: [...USUAL] })}>
            Reset
          </Button>
        )}
      </div>
      <Failed why={failed} />
    </div>
  );
}
