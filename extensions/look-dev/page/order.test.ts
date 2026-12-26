import { expect, test } from 'vitest';
import { BASICS, RECORDS } from './order.ts';

const namesOf = (files: object) =>
  Object.keys(files)
    .map((file) => file.replaceAll(/^.*\/|\.tsx$/gu, ''))
    .toSorted();

test('every piece of the page has an example, so none is forgotten', () => {
  const pieces = namesOf(import.meta.glob('../../../src/page/pieces/*.tsx'));
  expect(namesOf(import.meta.glob('./examples/*.tsx'))).toEqual(pieces);
  expect([...BASICS, ...RECORDS].toSorted()).toEqual(pieces);
});
