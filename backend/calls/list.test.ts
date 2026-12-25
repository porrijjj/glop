import { afterAll, beforeAll, expect, test } from 'vitest';
import { AREA } from '#backend/cache/sample-area.ts';
import { RandomProject } from '#backend/cache/sample.ts';
import * as formats from '#backend/files/formats.ts';
import { put, remove, taskNamed } from '#backend/files/sample.ts';
import { Asking } from './ask-all.ts';
import { Here } from './here.ts';
import { does } from './list.ts';

const made = new RandomProject(1);
const { root } = made;
const here = new Here([{ id: 'bakery', folder: root }], [AREA], root);
beforeAll(() => {
  put(root, '.env', 'KEY=1');
  put(root, '.git/config', 'url = 1');
});
afterAll(() => {
  here.close();
  remove(root);
});

test('every answer is as its definition says, whatever happens to the project', async () => {
  const asking = new Asking(here, 'bakery');
  for (let round = 0; round < 40; round += 1) {
    for (let change = 0; change < 3; change += 1) made.change();
    await here.look('bakery');
    const { records, wrong } = await asking.everything();
    expect(records).toBeGreaterThan(2);
    expect(wrong).toEqual([]);
  }
  expect(asking.read).toStrictEqual(asking.answers);
}, 30_000);

test.each(['.env', '.git/config', 'glop/project.json', 'art'])(
  'nobody gets a file that no record lists: %s',
  async (path) => {
    await expect(new Asking(here, 'bakery').file({ path })).rejects.toThrow(`No record lists ${path}`);
  },
);

test.each(['art/../.env', '/etc/passwd', 'C:/a.txt'])('nobody gets a file outside the project: %s', async (path) => {
  await expect(new Asking(here, 'bakery').file({ path })).rejects.toThrow('use a path inside the project');
});

const isListed = (path: string) => formats.task.safeParse({ ...taskNamed('Eggs'), files: [{ path }] }).success;
test('nobody can list a file of Git', () => {
  const all = [
    '.git/config',
    'art/.GIT/config',
    '.git./config',
    'GIT~1/config',
    'art/.git',
    '.gitignore',
    'art/git/a.txt',
  ];
  expect(all.filter(isListed)).toEqual(['.gitignore', 'art/git/a.txt']);
});

test('a filter, a group or a sort that is gone is as if nobody had chosen it', async () => {
  const chosen = { filters: { gone: ['a'] }, group: 'gone', sort: 'gone', down: false };
  const { uses, starts } = await new Asking(here, 'bakery').find({ tab: 'tasks/board', ...chosen });
  expect(uses).toEqual(starts);
});

test('whoever watches hears of a change', async () => {
  const all = does.watch(here, {})[Symbol.asyncIterator]();
  const first = await all.next();
  made.change();
  put(root, 'glop/project.json', JSON.stringify({ format: 1, glop: '0.0.0', name: 'Other', extensions: [] }));
  const now = await here.look('bakery');
  const second = await all.next();
  await all.return?.();
  expect(second.value).toEqual({ project: 'bakery', version: now });
  expect(first.value).not.toEqual(second.value);
});
