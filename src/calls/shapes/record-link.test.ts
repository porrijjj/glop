import { expect, test } from 'vitest';
import { hostFor, linkIn, linkTo } from './record-link.ts';

test('a record link gives back what it was made of, whatever the project and the record are called', () => {
  const record = 'b2ftttcx97';
  const comment = 'n3hb2khnvg';
  const link = linkTo({ project: 'Saltport', record, comment }, 'Leave counts off the cards');
  expect(link).toBe(`glopper://saltport/leave-counts-off-the-cards-${record}/${comment}`);
  expect(linkIn(link.replace('saltport', 'SaltPort'))).toEqual({ project: 'saltport', record, comment });
  expect(linkTo({ project: 'My Café (2)', record }, '看板')).toBe(`glopper://my-cafe-2/${record}`);
  const brought = linkTo({ project: '塩港', record: 'flags.tools/measure' }, 'Measure');
  expect(brought).toMatch(/^glopper:\/\/xn--[a-z0-9-]+\/flags\.tools%2Fmeasure$/u);
  expect(linkIn(brought)).toEqual({ project: hostFor('塩港'), record: 'flags.tools/measure' });
  const others = ['glopper://a', 'glopper://a/b/c', 'glopper://a/%', `see ${link}`, 'glopper:a/b'];
  expect(others.filter((one) => linkIn(one))).toEqual([]);
});
