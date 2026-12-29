/** The emoji under a comment or a reply, each with how many chose it. One that you chose is blue, and a click takes yours back. */
import { SMALL } from './button-looks.ts';
import { Emoji, EmojiButton, type DrawPicker } from './emoji.tsx';
import { listOf, saying, type Somebody } from './names.tsx';
import { Press, type Does } from './press.tsx';

interface Reaction {
  emoji: string;
  /** Whoever chose it. */
  by: readonly Somebody[];
  /** Whether you did. */
  on: boolean;
}

export interface ReactionsProps {
  all: readonly Reaction[];
  /** Adds yours, or takes it back when it is there. */
  onPress: Does<[string]>;
  picker: DrawPicker;
  /** Why the last one could not be saved. */
  failed?: string | undefined;
}

export const Reactions = ({ all, onPress, picker }: ReactionsProps) =>
  all.length > 0 && (
    <fieldset aria-label="Reactions" className="mt-2 flex flex-wrap items-center gap-1">
      {all.map(({ emoji, by, on }) => (
        <Press
          key={emoji}
          aria-pressed={on}
          aria-label={saying(emoji, ', chosen by ', by)}
          onClick={() => onPress(emoji)}
          {...listOf(by)}
          className={`inline-flex cursor-pointer items-center gap-1 px-2 font-2 ${on ? SMALL.on : SMALL.off}`}
        >
          <Emoji>{emoji}</Emoji>
          {by.length}
        </Press>
      ))}
      <EmojiButton look="small" icon="react" label="Add reaction" picker={picker} onPick={onPress} />
    </fieldset>
  );
