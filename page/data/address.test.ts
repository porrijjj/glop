import { expect, test } from 'vitest';
import { readPlace, toAddress } from './address.ts';

test('an address keeps what is open, whatever is in the names', () => {
  const place = { page: 'my page', tab: 'a/b?c', over: ['tasks/a&b?step=shape', 'team/ana'] };
  expect(readPlace(toAddress(place))).toEqual(place);
});

test('a damaged address opens nothing', () => {
  expect(readPlace('#/%E0%A4%A')).toEqual({});
});
