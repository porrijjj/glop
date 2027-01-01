/** The packed app when the Glopper behind it ends again and again. */
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, test } from 'vitest';
import { servedOn, tell } from '#ways/for-app.ts';
import { command, crash, endAll, start } from './testing/driven.ts';

const home = mkdtempSync(join(tmpdir(), 'glopper-'));
const [project, other] = [join(home, 'Bakery'), join(home, 'Pier')];
afterEach(endAll);

/** Whether a Glopper answers. */
const isThere = async () => {
  const serving = await servedOn(home);
  return serving !== undefined && (await tell(serving, 'find')) !== undefined;
};

test('it goes to another project also when Glopper crashed twice and somebody else started it again', async () => {
  for (const folder of [project, other]) mkdirSync(folder);
  await command(home, home, 'you', 'Ann');
  await command(home, project, 'init', 'Bakery');
  await command(home, other, 'init', 'Pier');
  await command(home, other, 'add', 'task', 'Mend the nets', '--requested-by', 'Ann', '--by', 'Ann');
  const { run, end } = await start(home, project);
  const page = (code: string) => run(`inPage(${JSON.stringify(code)})`);
  try {
    await expect.poll(() => page('document.title')).toContain('Bakery');
    await crash(home);
    await expect.poll(isThere).toBe(true); // the app has started it
    await crash(home);
    await command(home, other, 'open', '--address');
    await expect
      .poll(async () => {
        await page(`location.search.includes('Pier') || (location.href = '/?project=Pier')`);
        return page('document.body.innerText');
      })
      .toContain('Mend the nets');
  } finally {
    await end();
  }
});
