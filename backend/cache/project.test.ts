import { readFileSync, truncateSync, writeFileSync } from 'node:fs';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import * as formats from '#backend/files/formats.ts';
import { textOf } from '#backend/files/places.ts';
import { fill, lookAt, put, remove, taskNamed } from '#backend/files/sample.ts';
import type * as Content from './content.ts';
import type { Now } from './now.ts';
import { Project } from './project.ts';
import { INSTALLED } from './sample-extension.ts';
import { RandomProject } from './sample.ts';

const { closed } = vi.hoisted(() => ({ closed: new Set<string>() }));
vi.mock('./content.ts', async (original) => {
  const all = await original<typeof Content>();
  const contentOf = (file: string) => {
    if ([...closed].some((end) => file.endsWith(end))) throw Object.assign(new Error('busy'), { code: 'EBUSY' });
    return all.contentOf(file);
  };
  return { ...all, contentOf };
});

let root: string;
let open: Project;
beforeEach(() => {
  ({ root } = new RandomProject(1));
  open = new Project('bakery', root, INSTALLED);
  open.look();
});
afterEach(() => {
  open.close();
  closed.clear();
  remove(root);
});

const namesIn = ({ db }: Now) => db.all<[string]>("select name from items where kind <> 'activity'").flat();
const problems = ({ db }: Now) => db.all<[string]>("select row from items where name like 'Lantern%'").join();
const cache = () => `${root}/.glop/cache.db`;

test('a record with a name in any script is there', () => {
  fill(root, (all) => all.record('tasks', taskNamed('東京'), { what: 'created', to: 'to-do' }));
  open.look();
  expect(open.ask(namesIn)).toContain('東京');
});

test('a file that another program keeps closed is a problem of its asset, until it is open again', () => {
  closed.add('base.txt');
  put(root, 'art/lantern-0/base.txt', 'other');
  open.look();
  expect(open.ask(problems)).toContain("base.txt can't be opened (EBUSY)");
  closed.clear();
  open.look();
  expect(open.ask(problems)).not.toContain("can't be opened");
});

test('everything that somebody changes in a record gives a new version', () => {
  const place = fill(root, (all) => all.record('tasks', taskNamed('Whisk'), { what: 'created', to: 'to-do' })).place;
  const before = open.look();
  fill(root, (all) => {
    all.edit(formats.task, textOf('tasks', place), (text) => ({ ...text, files: [{ link: 'https://a.example/b' }] }));
  });
  const after = open.look();
  expect(after).not.toBe(before);
  expect(open.look()).toBe(after);
});

test('what somebody saw of the files never takes out what was added since', () => {
  const seen = { files: lookAt(root).files.places, since: open.version() };
  fill(root, (all) => all.record('tasks', taskNamed('Whisk'), { what: 'created', to: 'to-do' }));
  open.look();
  expect(open.look(seen)).toBeUndefined();
  expect(open.ask(namesIn)).toContain('Whisk');
});

const cut = (share: number) => () => {
  truncateSync(cache(), Math.floor(readFileSync(cache()).length * share));
};
test.each([
  ['text in its place', () => writeFileSync(cache(), 'not a database '.repeat(99))],
  ['nothing in it', cut(0)],
  ['its end gone', cut(0.5)],
])('a damaged cache is made again: %s', (_, damage) => {
  const names = open.ask(namesIn);
  open.close();
  damage();
  open = new Project('bakery', root, INSTALLED);
  open.look();
  expect(open.ask(namesIn)).toEqual(names);
});
