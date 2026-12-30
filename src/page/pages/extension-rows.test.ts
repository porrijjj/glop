// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import type { Failure } from '#page/data/failure.ts';
import { leftOf, type Deed } from './extension-row.tsx';
import { deedOf, standingOf } from './extension-rows.tsx';

const nothing = () => {};
const repo = 'https://github.com/bakers/pies';
const deeds: Deed[] = [
  { does: 'update', name: 'Update to 2.0.0', onChoose: nothing },
  { ...deedOf.add, onChoose: nothing },
];
const why = 'Pies 2.0.0 needs Glopper 900.0.0 or newer';
const row = (...failures: Failure[]) => {
  const { wrong, first } = leftOf({ failures, problems: ['Pies has no guide'], deeds });
  return [...wrong, first?.name];
};

const never: Failure = { of: 'update', why, isFinal: true };

test('a row says one thing that is wrong, and keeps no button for what can never work', () => {
  expect(row()).toEqual(['Pies has no guide', 'Update to 2.0.0']);
  expect(row({ of: 'update', why, isFinal: false })).toEqual([why, 'Update to 2.0.0']);
  expect(row(never)).toEqual([why, 'Add to project']);
  expect(row({ of: 'uninstall', why: 'The disk is full', isFinal: false }, never)).toEqual([
    'The disk is full',
    'Add to project',
  ]);
});

test('one in a library can be installed unless another one with its ID is in the way', () => {
  const known = {
    id: 'pies',
    name: 'Pies',
    isLinked: false,
    isUsed: true,
    isOther: false,
    isMissing: false,
    isUsable: true,
  };
  const standing = (more: object) =>
    standingOf({ id: 'pies', repo }, [{ ...known, isHere: true, others: [], problems: [], taken: 'No', ...more }]);
  expect(standingOf({ id: 'pies', repo }, [])).toEqual({ isInstalled: false, taken: undefined });
  expect(standing({ repo: repo.replace('b', 'B') })).toEqual({ isInstalled: true, taken: undefined });
  expect(standing({ from: 'C:/pies' })).toEqual({ isInstalled: true, taken: undefined }); // it says no repo
  expect(standing({ repo: 'https://github.com/strangers/pies' })).toEqual({ isInstalled: false, taken: 'No' });
  expect(standing({ isHere: false, from: 'https://example.com/pies.zip' })).toEqual({
    isInstalled: false,
    taken: 'No',
  });
  expect(standing({ isHere: false })).toEqual({ isInstalled: false, taken: undefined }); // nobody knows its address
});
