/** An update in the packed app whose installer Windows doesn't start, such as because of a virus scanner. */
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, test } from 'vitest';
import { endAll, start, updates } from './testing/driven.ts';
import { feed, FROM } from './testing/feed.ts';

const home = mkdtempSync(join(tmpdir(), 'glopper-'));
afterEach(endAll);

test('Glopper stays open and says so each time somebody tries, and nothing is left of it', async () => {
  const [version, github] = ['900.0.0', await feed(Buffer.from('Rye'), '900.0.0')]; // no program
  writeFileSync(updates, FROM);
  const { run, end } = await start(home);
  const page = (code: string) => run(`inPage(${JSON.stringify(code)})`);
  try {
    await run(github.instead);
    await expect.poll(() => page('typeof glopper')).toBe('object');
    await page('window.told = []; glopper.onUpdate((one) => told.push(one)); glopper.lookForUpdate()');
    const why: unknown = expect.stringContaining('download it from');
    const ends = [
      { version, is: 'ready', isGoingOn: true },
      { version, is: 'ready', stopped: { version, why } },
    ];
    for (const time of ['first', 'second']) {
      await page('told.length = 0; glopper.restartToUpdate()');
      await expect.poll(() => page('told'), { message: time }).toEqual(ends);
    }
  } finally {
    rmSync(updates);
    github.end();
    await end();
  }
  expect(existsSync(join(home, '.glopper/app/update.json'))).toBe(false);
});
