/** Reactions in the examples. You are Iris in them, and what you choose is gone with the tab. */
import { useState } from 'react';
import { type BarProps, type DrawPicker, EmojiPicker, nameOf, useShown } from '#page/for-pieces.ts';
import { names } from './records.ts';

/** Each emoji with whoever chose it. */
export type Reacted = Readonly<Record<string, readonly string[]>>;

const YOU = 'iris';

const one = (emoji: string, name: string, tags: readonly string[] = [], tones: readonly string[] = []) => ({
  emoji,
  name,
  tags,
  tones,
});
const GROUPS = [
  {
    name: 'Smileys',
    emoji: [one('😀', 'grinning face'), one('🤔', 'thinking face', ['hmm']), one('🥳', 'partying face', ['party'])],
  },
  {
    name: 'People',
    emoji: [
      one('👍', 'thumbs up', ['yes'], ['👍🏻', '👍🏼', '👍🏽', '👍🏾', '👍🏿']),
      one('🙌', 'raising hands', ['hooray'], ['🙌🏻', '🙌🏼', '🙌🏽', '🙌🏾', '🙌🏿']),
      one('👀', 'eyes', ['look']),
    ],
  },
  { name: 'Symbols', emoji: [one('✅', 'check mark button', ['done']), one('❤️', 'red heart', ['love'])] },
];

function Picker({ onPick }: { onPick: (emoji: string) => void }) {
  const [tone, setTone] = useState<number | null>(null);
  return (
    <EmojiPicker groups={GROUPS} failed={false} often={['👀', '✅']} tone={tone} onTone={setTone} onPick={onPick} />
  );
}
export const drawPicker: DrawPicker = (onPick) => <Picker onPick={onPick} />;

export function useReacted(start: Reacted = {}): NonNullable<BarProps['reactions']> {
  const shown = useShown()(names);
  const [all, setAll] = useState(start);
  return {
    all: Object.entries(all).map(([emoji, by]) => ({
      emoji,
      by: by.map((user) => nameOf(shown, user)),
      on: by.includes(YOU),
    })),
    quick: ['👍', '👀', '✅'],
    onPress: (emoji) => {
      const by = all[emoji] ?? [];
      const now = by.includes(YOU) ? by.filter((user) => user !== YOU) : [...by, YOU];
      setAll(Object.fromEntries(Object.entries({ ...all, [emoji]: now }).filter(([, users]) => users.length > 0)));
    },
    picker: drawPicker,
  };
}
