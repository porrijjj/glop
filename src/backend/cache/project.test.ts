import { readFileSync, truncateSync, writeFileSync } from 'node:fs';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import * as formats from '#backend/files/formats.ts';
import { textOf } from '#backend/files/places.ts';
import { fill, put, remove, taskNamed } from '#backend/files/sample.ts';
import type { Now } from './now.ts';
import type { Project } from './project.ts';
import { look, opened } from './sample-open.ts';
import { RandomProject } from './sample.ts';

let root: string;
let open: Project;
beforeEach(async () => {
  ({ root } = new RandomProject(1));
  open = opened(root);
  await look(open);
});
afterEach(() => {
  open.close();
  remove(root);
});

const namesIn = ({ db }: Now) => db.all<[string]>("select name from items where kind <> 'activity'").flat();
const problems = ({ db }: Now) => db.all<[string]>("select row from items where name like 'Lantern%'").join();
const cache = () => `${root}/.glopper/cache.db`;

test('a record with a name in any script is there', async () => {
  fill(root, (all) => all.record(taskNamed('東京'), { what: 'created', to: 'to-do' }));
  await look(open);
  expect(open.ask(namesIn)).toContain('東京');
});

test('a file that another program keeps closed is a problem of its asset, until it is open again', async () => {
  const read = vi.spyOn(open.storage, 'read').mockResolvedValue({ code: 'EBUSY' });
  put(root, 'art/lantern-0/base.txt', 'other');
  await look(open);
  expect(open.ask(problems)).toContain('Could not open art/lantern-0/base.txt (EBUSY)');
  read.mockRestore();
  await look(open);
  expect(open.ask(problems)).not.toContain('Could not open');
});

test('everything that somebody changes in a record gives a new version', async () => {
  const place = fill(root, (all) => all.record(taskNamed('Whisk'), { what: 'created', to: 'to-do' })).place;
  const before = await look(open);
  fill(root, (all) => {
    all.edit(formats.ownByHand, textOf(place), (text) => ({ ...text, files: [{ link: 'https://a.example/b' }] }));
  });
  const after = await look(open);
  expect(after).not.toBe(before);
  expect(await look(open)).toBe(after);
});

const cut = (share: number) => () => {
  truncateSync(cache(), Math.floor(readFileSync(cache()).length * share));
};
test.each([
  ['text in its place', () => writeFileSync(cache(), 'not a database '.repeat(99))],
  ['nothing in it', cut(0)],
  ['its end gone', cut(0.5)],
])('a damaged cache is made again: %s', async (_, damage) => {
  const names = open.ask(namesIn);
  open.close();
  damage();
  open = opened(root);
  await look(open);
  expect(open.ask(namesIn)).toEqual(names);
});
