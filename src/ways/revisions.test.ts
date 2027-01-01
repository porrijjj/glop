/** What `glopper show` says about the files that a step had before. */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, expect, test } from 'vitest';
import { bakery, INSTALLED, putUsers } from '#backend/calls/sample.ts';
import { command } from './command.ts';
import { TERMINAL } from './command/sample.ts';

const { root, end } = bakery();
putUsers(root, 'Ben');
afterAll(end);

const BASE = ['lantern lantern-0', '--part', 'base', '--stage', 'bake'];

async function as(by: string, ...argv: string[]): Promise<string> {
  const around = { ...TERMINAL, home: root, folder: join(root, 'art'), env: { GLOPPER_BY: by } };
  return (await command(argv, around, INSTALLED)).text;
}

/** Ann makes new files and says what she found. */
async function make(says: string, outcome: string): Promise<string[]> {
  writeFileSync(join(root, 'art/lantern-0/base.txt'), says);
  await as('Ann', 'attach', ...BASE, 'lantern-0/base.txt');
  const [, print = ''] = /Revision (\w{8})/u.exec(await as('Ann', 'show', ...BASE)) ?? [];
  const revision = ['--revision', print];
  const about = ['--file', 'base.txt', ...revision, '--evidence', 'lantern-0/seen.txt'];
  await as('Ann', 'result', ...BASE, 'taste', outcome, `Taste of ${says}`, ...about);
  return revision;
}

const send = (says: string) => as('Ann', 'move', ...BASE, 'in-review', `Note on ${says}`, '--assignee', 'Ben');

test('a revision shows all that was found about its own files, and nothing about others', async () => {
  writeFileSync(join(root, 'art/lantern-0/seen.txt'), 'Seen');
  const first = await make('one', 'fail');
  await send('one');
  const evidence = ['--evidence', 'lantern-0/seen.txt'];
  await as('Ben', 'move', ...BASE, 'needs-changes', 'Too dark', ...first, ...evidence);

  const second = await make('two', 'pass');
  const before = await as('Ann', 'show', ...BASE, ...first);
  expect(before).toMatch(/Note on one[^]*Too dark\n +Evidence: .*\n +Taste, fail .*Taste of one\n +Evidence: .*$/u);
  expect(before).not.toContain('two');
  expect(await as('Ann', 'show', ...BASE)).toMatch(/Taste of two[^]*Too dark[^]*Taste of one/u);

  await send('two');
  const last = /Last review\n.*Too dark\n +Evidence: .*\n +Taste, fail .*\n +Evidence: .*\n/u;
  expect(await as('Ann', 'show', ...BASE)).toMatch(last);

  // Nobody reviewed the second one before the third came
  await make('three', 'pass');
  await send('three');
  const hidden = await as('Ben', 'show', ...BASE, ...second);
  expect(hidden).toMatch(/: the maker's note, 1 result\. .* --revision \w{8} --all$/u);
  expect(hidden).not.toMatch(/o[nf] t/u);
  expect(await as('Ben', 'show', ...BASE, ...second, '--all')).toMatch(/Note on two[^]*Taste of two\n +Evidence: .*$/u);

  await make('one', 'pass');
  await send('one');
  expect(await as('Ann', 'show', ...BASE)).toMatch(/\n {4}\w{8} \(current files\): Needs changes by Ben/u);
});

test('a result that a hidden one replaced stays hidden too', async () => {
  const revision = await make('four', 'fail');
  await as('Ann', 'result', ...BASE, 'taste', 'pass', 'Better now', '--file', 'base.txt', ...revision);
  await send('four');
  const hidden = await as('Ben', 'show', ...BASE, ...revision);
  expect(hidden).toMatch(/: the maker's note, 1 result\./u);
  expect(hidden).not.toMatch(/Taste of four|Better now/u);
  expect(await as('Ben', 'show', ...BASE, ...revision, '--all')).toMatch(/Note on four[^]*Better now$/u);

  // Now that is about files that it no longer has
  writeFileSync(join(root, 'art/lantern-0/base.txt'), 'five');
  expect(await as('Ben', 'show', ...BASE)).not.toMatch(/Taste of four|Better now/u);
});
