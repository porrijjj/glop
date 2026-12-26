import { expect, test } from 'vitest';
import { withFold, type Key } from './with-fold.ts';

test('what is said about everything forgets all before it, and what is under one stays as it was', () => {
  const [boat, pier] = ['boat' as Key, 'pier' as Key];
  const closed = [{ key: boat, open: false, all: true }];
  expect(withFold([{ key: boat, open: true }], { key: boat, open: false }, 'under')).toEqual(closed);
  const both = [...closed, { key: boat, open: true }];
  expect(withFold(closed, { key: boat, open: true }, 'this')).toEqual(both);
  expect(withFold(both, { key: pier, open: false }, 'all')).toEqual([{ key: '', open: false, all: true }]);
  expect(withFold(both, { key: pier, open: true }, 'all')).toBeUndefined();
  expect(withFold(both, { key: pier, open: true }, 'all', false)).toEqual([{ key: '', open: true, all: true }]);
  expect(withFold(both, { key: pier, open: false }, 'all', false)).toBeUndefined();
});
