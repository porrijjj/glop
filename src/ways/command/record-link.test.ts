import { mkdirSync, rmSync } from 'node:fs';
import { afterAll, expect, test } from 'vitest';
import { know } from '#backend/calls/at-home.ts';
import { bakery, INSTALLED } from '#backend/calls/sample.ts';
import { hostFor } from '#calls/shapes/record-link.ts';
import { command } from '#ways/command.ts';

const { root, end } = bakery();
/** A folder that is in no project. */
const elsewhere = `${root}-elsewhere`;
mkdirSync(elsewhere);
afterAll(() => {
  end();
  rmSync(elsewhere, { recursive: true, force: true });
});

const run = async (...argv: string[]) => {
  const terminal = {
    folder: elsewhere,
    home: root,
    env: { GLOPPER_BY: 'Ann' },
    input: () => '',
    tell: () => {},
    get: () => Promise.reject(new Error('Nothing here needs the internet')),
    run: () => Promise.reject(new Error('Nothing here starts a program')),
    watch: () => Promise.reject(new Error('Nothing here starts a program')),
    programs: { page: '', start: () => Promise.resolve(), browse: () => Promise.resolve(false) },
    guides: '',
    own: [],
  };
  return (await command(argv, terminal, INSTALLED)).text;
};

test('a record link leads from any folder to the one comment it names, and nowhere else', async () => {
  const host = hostFor((await know(root, root)).id);
  const [id] = (await run('add', 'task', 'Slice loaf', '--requested-by', 'Ann', '--project', root)).split(' ');
  const task = `glopper://${host}/an-old-name-${id}`;
  const [first] = (await run('comment', task, 'How thick?')).split(' ');
  const [comment, reply] = [`${task}/${first}`, `${task}/bcdfghjkmn`];
  await run('reply', comment, 'A finger.', '--id', 'bcdfghjkmn');
  await run('reply', comment, 'Or two.');
  const shown = await run('show', reply);
  expect(shown).toMatch(/Slice loaf[^]*How thick\?[^]*A finger\.[^]*another project/u);
  expect(shown).not.toContain('Or two');
  await run('delete-comment', reply);
  expect(await run('show', reply)).toBe('Comment bcdfghjkmn was deleted');
  expect(await run('move', comment, 'done')).toContain(`use ${task}`);
  expect(await run('show', task.replace(host, 'pier'))).toContain('Project pier not found');
});
