import { expect, onTestFinished, test } from 'vitest';
import type { Now } from '#backend/cache/now.ts';
import { INSTALLED } from '#backend/cache/sample-extension.ts';
import { RandomProject } from '#backend/cache/sample.ts';
import type { Change } from '#backend/files/change.ts';
import { put, remove, taskNamed } from '#backend/files/sample.ts';
import { change } from '#backend/files/save.ts';
import { Here } from './here.ts';
import { THREAD } from './looking-program.ts';

const names = ({ db }: Now) => db.all<[string]>("select name from items where kind <> 'activity'").flat();
const add = (name: string) => (all: Change) => all.record('tasks', taskNamed(name), { what: 'created', to: 'to-do' });

/** A project whose files a thread looks at, which `program` can start in its own way. */
function opened(threadIn: (root: string) => string = () => THREAD) {
  const { root } = new RandomProject(1);
  const here = new Here([{ id: 'bakery', folder: root }], INSTALLED, root, {
    isThorough: true,
    thread: threadIn(root),
  });
  onTestFinished(() => {
    here.close();
    remove(root);
  });
  return { root, here };
}

/** Puts one in a project that does this. */
function program(folder: string, does: string): string {
  put(folder, 'thread.mjs', does);
  return `${folder}/thread.mjs`;
}

/** Asks for the version as a page does, until this name is there. */
const until = (here: Here, name: string) =>
  expect
    .poll(async () => {
      await here.version('bakery');
      return here.ask('bakery', names);
    })
    .toContain(name);

test('what others change shows while a page is open, and what somebody changes here at once', async () => {
  const { root, here } = opened();
  await here.look('bakery');
  await here.version('bakery');
  change(root, add('Rye'));
  await until(here, 'Rye');
  await here.change('bakery', (_, all) => {
    add('Oats')(all);
    return () => {};
  });
  expect(await here.ask('bakery', names)).toContain('Oats');
});

test('another thread takes over from one that ended, and one that never works is said to be wrong', async () => {
  const { root, here } = opened((folder) => {
    const flag = JSON.stringify(`${folder}/once`);
    return program(
      folder,
      `import fs from 'node:fs';
      if (fs.existsSync(${flag})) await import(${JSON.stringify(`file:///${THREAD.replaceAll('\\', '/')}`)});
      else { fs.writeFileSync(${flag}, ''); process.exit(1); }`,
    );
  });
  await here.look('bakery');
  change(root, add('Rye'));
  await until(here, 'Rye');
  const { here: other } = opened((folder) => program(folder, 'process.exit(1);'));
  await expect(other.look('bakery')).rejects.toThrow('ended');
  await expect(other.version('bakery')).rejects.toThrow('ended');
});

test('a cache that is damaged while a thread looks at the project is made again', async () => {
  const { root, here } = opened();
  await here.look('bakery');
  const before = await here.ask('bakery', names);
  put(root, '.glopper/cache.db-wal', '');
  put(root, '.glopper/cache.db', 'not a database '.repeat(9999));
  expect(await here.ask('bakery', names)).toEqual(before);
  change(root, add('Rye'));
  await here.look('bakery');
  expect(await here.ask('bakery', names)).toContain('Rye');
});
