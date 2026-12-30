// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { listedIn } from './settings.ts';

const repo = 'https://github.com/bakers/pies';
const pies = { id: 'pies', name: 'Pies', by: 'Bakers', about: 'Bake pies.', repo };
const libraries = [{ id: 'bakers/library', repo: 'https://github.com/bakers/library', extensions: [pies] }];
const find = (known: { repo?: string; from?: string }) =>
  listedIn(libraries, { id: 'pies', isHere: false, ...known })?.library;

test('an extension that a project gets from elsewhere is not the one with the same ID in a library', () => {
  expect(find({})).toBe('bakers/library');
  expect(find({ repo: 'https://github.com/Bakers/pies' })).toBe('bakers/library');
  expect(find({ repo: 'https://github.com/strangers/pies' })).toBeUndefined();
  expect(find({ from: 'https://example.com/pies.zip' })).toBeUndefined();
});
