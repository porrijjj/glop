import { expect, test } from 'vitest';
import { linksIn } from './written.ts';

test('links are found in any text, also in a long one full of signs that could make something bold', () => {
  const link = 'glopper://bakery/b2ftttcx97';
  const text = `*a **[b](${link})** c* and ~~${link}~~, _${link}_ or \`${link}\`. ${'*a_'.repeat(10_000)} [rack](rack.md)`;
  expect(linksIn(text)).toEqual([link, link, link, 'rack.md']);
});
