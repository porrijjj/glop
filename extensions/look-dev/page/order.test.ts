import { expect, test } from 'vitest';
import { COMPONENTS, PARTS, PATTERNS } from './order.ts';

const nameOf = (file: string) => file.replaceAll(/^.*\/|\.\w+$/gu, '');
const namesOf = (files: object) => Object.keys(files).map(nameOf).toSorted();

test('every piece of the page has its one place, so none is forgotten', () => {
  const pieces = namesOf(import.meta.glob('../../../src/page/pieces/*.tsx'));
  expect([...PARTS.values()].flat().toSorted()).toEqual(pieces);
});

test('every component and pattern is there, and none is left over', () => {
  const components = Object.values(COMPONENTS).flatMap((group) => Object.keys(group));
  expect(namesOf(import.meta.glob('./components/*.tsx'))).toEqual(components.toSorted());
  expect(namesOf(import.meta.glob('./patterns/*.tsx'))).toEqual(Object.keys(PATTERNS).toSorted());
});
