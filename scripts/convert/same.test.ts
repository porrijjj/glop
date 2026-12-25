/** Converts the made-up projects of the answer sheet and asks the new files what the old version answered. */
import { afterEach, expect, test } from 'vitest';
import { remove } from '#backend/files/sample.ts';
import { after } from './after.ts';
import { inMemory } from './compared.ts';
import { readOld } from './old.ts';
import { convert } from './project.ts';
import { areasOf, before, open } from './sample.ts';

let root = '';
afterEach(() => {
  remove(root);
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
