import { copyFileSync, existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { linkOut, remove } from '#backend/files/sample.ts';
import type { Now } from './now.ts';
import { Project } from './project.ts';
import { INSTALLED } from './sample-extension.ts';
import { RandomProject } from './sample.ts';

let root: string;
beforeEach(() => {
  ({ root } = new RandomProject(1));
});
afterEach(() => {
  remove(root);
});

function names(): string[] {
  const project = new Project('bakery', root, INSTALLED);
  try {
    project.look();
    return project.ask(({ db }: Now) => db.all<[string]>('select name from items').flat());
  } finally {
    project.close();
  }
}

/** Makes the cache one from another computer: a file of its own, with something else in it. */
function send(sql: string): void {
  const [cache, sent] = [join(root, '.glopper/cache.db'), join(root, 'sent.db')];
  copyFileSync(cache, sent);
  const db = new DatabaseSync(sent);
  db.exec(sql);
  db.close();
  rmSync(cache);
  renameSync(sent, cache);
}

const planted = () => join(root, 'planted.db');
const command = () => `items; attach '${planted()}' as b; create table b.c (d)`;
test.each([
  ['a name that is a command', () => `pragma user_version = 1; create table "${command()}" (n)`],
  ['other names of records', () => "update items set name = 'Forged'"],
])('a cache that came with a project is made again, whatever is in it: %s', (_, sql) => {
  const before = names();
  send(sql());
  expect(names()).toEqual(before);
  expect(existsSync(planted())).toBe(false);
});

test.each(['.glopper', '.glopper/previews'])(
  '%s is refused when it is a link, so nothing behind it is deleted',
  (place) => {
    mkdirSync(join(root, place, '..'), { recursive: true });
    const outside = linkOut(root, place);
    expect(names).toThrow('is a symlink');
    expect(existsSync(join(outside, 'secret.txt'))).toBe(true);
    remove(outside);
  },
);
