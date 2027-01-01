import { useState } from 'react';
import { Emoji, EmojiButton } from '#page/for-pieces.ts';
import { Open, type Part } from '#extensions/look-dev/page/part.tsx';
import { drawPicker } from '#extensions/look-dev/page/sample/reactions.tsx';

function Pick() {
  const [emoji, setEmoji] = useState('👀');
  return (
    <EmojiButton look="usual" label={`Change ${emoji}`} picker={drawPicker} onPick={setEmoji}>
      <Emoji>{emoji}</Emoji>
    </EmojiButton>
  );
}

export default {
  name: 'Emoji picker',
  about: 'Finds an emoji for a reaction or comment.',
  examples: [
    { name: 'From a button', shows: <Pick /> },
    {
      name: 'Open',
      size: 'half',
      shows: (
        <Open>
          <Pick />
        </Open>
      ),
    },
  ],
  rules: [
    'Frequently used emoji come first.',
    'Shows only emoji your computer can display.',
    'The hand button sets the skin tone.',
  ],
} satisfies Part;
