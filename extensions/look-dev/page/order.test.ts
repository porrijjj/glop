import { expect, test } from 'vitest';
import { BASICS, MEDIA, RECORDS, VIEWS } from './order.ts';

const namesOf = (files: object) =>
  Object.keys(files)
    .map((file) => file.replaceAll(/^.*\/|\.tsx$/gu, ''))
    .toSorted();

const inOrder = (tab: object) => Object.keys(tab).toSorted();

test('every piece of the page has its one place, so none is forgotten', () => {
  const pieces = namesOf(import.meta.glob('../../../src/page/pieces/*.tsx'));
  expect([BASICS, MEDIA, RECORDS, VIEWS].flatMap((tab) => Object.values(tab).flat()).toSorted()).toEqual(pieces);
});

test('every section is there, and none is left over', () => {
  expect(namesOf(import.meta.glob('./basics/*.tsx'))).toEqual(inOrder(BASICS));
  expect(namesOf(import.meta.glob('./media/*.tsx'))).toEqual(inOrder(MEDIA));
  expect(namesOf(import.meta.glob('./records/*.tsx'))).toEqual(inOrder(RECORDS));
  expect(namesOf(import.meta.glob('./views/*.tsx'))).toEqual(inOrder(VIEWS));
});
