/** Converts the made-up projects of the answer sheet and asks the new files what the old version answered. */
import { afterEach, expect, test } from 'vitest';
import type { Files } from '#backend/files/look.ts';
import { remove } from '#backend/files/sample.ts';
import { after } from './after.ts';
import { readOld } from './old.ts';
import { convert } from './project.ts';
import { areasOf, before, open } from './sample.ts';

let root = '';
afterEach(() => {
  remove(root);
});

/** The new files without writing them, which would take most of the time. */
const inMemory = (files: ReadonlyMap<string, string>): Files => ({
  places: new Map(Array.from(files.keys(), (place) => [place, { size: 0, changed: 0 }])),
  text: (place) => files.get(place) ?? '',
});

test.each(['first', 'later'])('the new files say the same as the old ones: %s', (name) => {
  root = open(name);
  const { files, problems: refused } = convert(readOld(root), areasOf(name));
  const { said, problems } = after(inMemory(files), areasOf(name));
  expect([...refused, ...problems]).toEqual([]);
  const old = before(name);
  expect(new Set(said.keys())).toEqual(new Set(old.keys()));
  expect(Object.fromEntries(said)).toMatchObject(Object.fromEntries(old));
});
