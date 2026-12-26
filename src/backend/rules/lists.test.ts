import { expect, test } from 'vitest';
import { byCharacter } from './lists.ts';

test('texts are in the order revisions were always made with, also with emojis', () => {
  expect(['b', '🍋', '！', 'ab', 'a'].toSorted(byCharacter)).toEqual(['a', 'ab', 'b', '！', '🍋']);
});
