/** What `glopper show` and `glopper wait` leave out for whoever has to review a step, until they have looked at its files. */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, expect, test } from 'vitest';
import { bakery, INSTALLED, putUsers } from '#backend/calls/sample.ts';
import { command } from './command.ts';
import { TERMINAL } from './command/sample.ts';

const { root, end } = bakery();
putUsers(root, 'Ben');
afterAll(end);

const CAKE = 'lantern lantern-0';
const BASE = [CAKE, '--part', 'base', '--stage', 'bake'];

const around = (by: string) => ({ ...TERMINAL, home: root, folder: join(root, 'art'), env: { GLOPPER_BY: by } });
const as = async (by: string, ...argv: string[]) => (await command(argv, around(by), INSTALLED)).text;

/** Everything that says something about a new file, which Ann made and Ben has to review. */
async function sendIn(says: string): Promise<string[]> {
  writeFileSync(join(root, 'art/lantern-0/base.txt'), says);
  await as('Ann', 'attach', ...BASE, 'lantern-0/base.txt');
  await as('Ann', 'move', ...BASE, 'in-review', `Note on ${says}`, '--assignee', 'Ben');
  const [, revision = ''] = /revision (\w{8})/iu.exec(await as('Ben', 'show', ...BASE)) ?? [];
  const own = ['--file', 'base.txt', '--revision', revision];
  await as('Ann', 'result', ...BASE, 'taste', 'fail', `Taste of ${says}`, ...own);
  await as('Ann', 'comment', CAKE, `Comment on ${says}`);
  return ['--revision', revision];
}

test('a reviewer sees what others said since the last review only when they ask for it', async () => {
  await command(['wait'], { ...around('Ben'), untilClosing: () => AbortSignal.abort() }, INSTALLED);
  const revision = await sendIn('one');
  const waited = await as('Ben', 'wait');
  expect(waited).toMatch(/bake: in review \(Ann\)[^]*Hidden until you have looked at the files: the maker's note,/u);
  expect(waited).not.toMatch(/o[nf] one/u);
  const first = await as('Ben', 'show', ...BASE);
  expect(first).not.toMatch(/o[nf] one|Taste failed/u);
  expect(first).toMatch(
    /: the maker's note, 1 result, 1 comment\. .* glopper show \w+ --stage bake --part base --all$/u,
  );
  expect(await as('Ben', 'show', CAKE)).not.toMatch(/o[nf] one|Taste failed/u);
  const whole = /Note on one[^]*Taste failed[^]*Taste of one[^]*Comment on one/u;
  expect(await as('Ben', 'show', ...BASE, '--all')).toMatch(whole);
  expect(await as('Ann', 'show', ...BASE)).toMatch(whole);
  await as('Ann', 'comment', CAKE, 'Is the edge fine, @Ben?');
  expect(await as('Ben', 'show', ...BASE)).toMatch(/Is the edge fine[^]*1 result, 1 comment\./u);

  await as('Ben', 'move', ...BASE, 'needs-changes', 'Too dark', ...revision);
  const again = await sendIn('two');
  const second = await as('Ben', 'show', ...BASE);
  expect(second).toMatch(/Too dark[^]*Taste of one[^]*the maker's note, 1 result, 1 comment\./u);
  const newest = await as('Ben', 'show', ...BASE, ...again);
  expect(newest).toMatch(/base\.txt[^]*the maker's note, 1 result\. .* --revision \w{8} --all$/u);
  expect(second + newest).not.toMatch(/o[nf] two/u);
  expect(await as('Ben', 'show', ...BASE, ...again, '--all')).toMatch(/Note on two[^]*Taste of two$/u);
  // What was said about it before the last review was never hidden from Ben
  expect(await as('Ben', 'show', ...BASE, ...revision)).toMatch(/Note on one[^]*Too dark[^]*Taste of one/u);
});
